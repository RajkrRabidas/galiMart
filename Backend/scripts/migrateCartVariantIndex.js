require("dotenv").config();
const mongoose = require("mongoose");

const migrateCartVariantIndex = async () => {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");

  await mongoose.connect(process.env.MONGO_URI);
  const collection = mongoose.connection.collection("carts");
  const indexes = await collection.indexes();

  for (const index of indexes) {
    const keys = Object.keys(index.key || {});
    const isLegacyUniqueIndex = index.unique === true &&
      keys.join(",") === "userId,shopId,itemId";
    if (isLegacyUniqueIndex) await collection.dropIndex(index.name);
  }

  await collection.createIndex(
    { userId: 1, shopId: 1, itemId: 1, variantId: 1 },
    { unique: true, name: "user_shop_item_variant_unique" },
  );
  console.log("Cart variant index migration completed");
};

migrateCartVariantIndex()
  .catch((error) => {
    console.error("Cart variant index migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
