const { getChannel } = require("../config/rabbitmq");
const orderModel = require("../models/order");
const cartModel = require("../models/cart.model");
const Rider = require("../models/rider.model");
const Shop = require("../models/shop.model");
const { emitRealtimeEvent } = require("../services/realtime.service");

const isValidCoordinates = (latitude, longitude) =>
  Number.isFinite(latitude) &&
  Number.isFinite(longitude) &&
  latitude >= -90 &&
  latitude <= 90 &&
  longitude >= -180 &&
  longitude <= 180;

const startPaymentConsumer = async () => {
  try {
    const channel = getChannel();

    if (!channel) {
      console.warn("⚠️ RabbitMQ channel not initialized; payment consumer skipped");
      return;
    }

    await channel.consume(process.env.PAYMENT_QUEUE, async (msg) => {
      if (!msg) return;

      try {
        const event = JSON.parse(msg.content.toString());

        if (event.type !== "payment.success") {
          channel.ack(msg);
          return;
        }

        const { orderId, paymentId } = event.data;

        const order = await orderModel.findOneAndUpdate(
          {
            _id: orderId,
            paymentStatus: { $ne: "paid" },
            status: { $ne: "cancelled" },
          },
          {
            $set: {
              paymentStatus: "paid",
              status: "placed",
              ...(paymentId ? { paymentId } : {}),
            },
            $unset: {
              expiresAt: 1,
            },
          },
          {
            returnDocument: 'after',
          },
        );

        if (!order) {
          channel.ack(msg);
          return;
        }

        console.log("✔ order placed successfully", order._id);

        await cartModel.deleteMany({ userId: order.userId });

        emitRealtimeEvent({
          event: "order:new",
          room: `shop:${order.shopId}`,
          payload: {
            orderId: order._id,
          },
        });

        channel.ack(msg);
      } catch (error) {
        console.error("❌ Payment consumer error:", error.message);
        if (msg) channel.nack(msg);
      }
    });
    console.log("✅ Payment consumer started successfully");
  } catch (error) {
    console.warn("⚠️ Failed to start payment consumer:", error.message);
  }
};

const startOrderConsumer = async () => {
  try {
    const channel = getChannel();

    if (!channel) {
      console.warn("⚠️ RabbitMQ channel not initialized; order consumer skipped");
      return;
    }

    console.log("Starting to consume from", process.env.RIDER_READY_QUEUE);

    await channel.consume(process.env.RIDER_READY_QUEUE, async (msg) => {
      if (!msg) return;

      try {
        const event = JSON.parse(msg.content.toString());

        console.log("event type:", event.type);

        // Support both event names used by older and newer producers.
        if (![
          "order.ready_for_rider",
          "order_ready_for_rider",
        ].includes(event.type)) {
          console.log("Ignoring event type:", event.type);
          channel.ack(msg);
          return;
        }

        const { orderId, shopId, shopName } = event.data;
        const order = await orderModel.findById(orderId);
        const shop = await Shop.findById(order?.shopId || shopId).select("name autoLocation");
        const latitude =
          location?.latitude === undefined ||
          location?.latitude === null ||
          String(location.latitude).trim() === ""
            ? Number.NaN
            : Number(location.latitude);
        const longitude =
          location?.longitude === undefined ||
          location?.longitude === null ||
          String(location.longitude).trim() === ""
            ? Number.NaN
            : Number(location.longitude);
        const hasValidLocation = isValidCoordinates(latitude, longitude);

        console.log(
          "Searching for rider nearby for order:",
          orderId,
        );

        let riders = [];
        if (hasValidLocation) {
          riders = await Rider.find({
            isAvailable: true,
            isVerified: true,
            location: {
              $near: {
                $geometry: {
                  type: "Point",
                  coordinates: [longitude, latitude],
                },
                $maxDistance: 2000,
              },
            },
          });
        } else {
          console.warn(
            `Order ${orderId} has no valid delivery coordinates; using online riders fallback`,
          );
        }

        if (riders.length === 0) {
          riders = await Rider.find({
            isAvailable: true,
            isVerified: true,
          }).sort({ lastActiveAt: -1 }).limit(20);
          console.log(
            `${hasValidLocation ? "No nearby riders" : "No delivery coordinates"}; found ${riders.length} online riders as fallback`,
          );
        }

        console.log(`found ${riders.length} riders for order ${orderId}`);

        if (riders.length === 0) {
          console.log("No available riders found for order:", orderId);
          channel.ack(msg);
          return;
        }

        for (const rider of riders) {
          console.log(`Notifying rider ${rider._id} about order ${orderId}`);
          try {
            emitRealtimeEvent({
              event: "order:ready_for_rider",
              room: `rider:${rider._id}`,
              payload: {
                orderId: order?._id || orderId,
                shopId: order?.shopId || shopId,
                shopName: shop?.name || order?.shopName || shopName,
                pickupAddress: shop?.autoLocation?.formattedAddress || null,
              },
            });
          } catch (err) {
            console.error(
              `Error notifying rider ${rider._id} about order ${orderId}:`,
              err,
            );
          }
        }

        channel.ack(msg);
        console.log("message acknowledged for order:", orderId);
      } catch (error) {
        console.error("❌ OrderReadyForRider consumer error:", error.message);
        if (msg) channel.nack(msg);
      }
    });
    console.log("✅ Order consumer started successfully");
  } catch (error) {
    console.warn("⚠️ Failed to start order consumer:", error.message);
  }
};

module.exports = { startPaymentConsumer, startOrderConsumer };
