import { Minus, Plus, Trash2 } from "lucide-react";
import { useCart } from "../../context/CartContext";

const CartItem = ({ item }) => {
    const {
  increaseQuantity,
  decreaseQuantity,
  removeFromCart,
  loading,
} = useCart();

  // Handle both old local state structure and new backend structure
  const itemData = item.itemId || item;
  const itemId = item?.itemId?._id || item?.itemId?.id || item?.itemId || item?._id || item?.id;
  const variantId = item.variantId || null;
  const price = item.variantSnapshot?.price ?? itemData?.price;
  const quantity = item.quantity || 1;

  return (
    <div className="bg-white rounded-3xl shadow-lg p-5 flex gap-5">

      <img
        src={itemData?.image}
        alt={itemData?.name}
        className="w-28 h-28 rounded-2xl object-cover"
      />

      <div className="flex-1">

        <h2 className="font-bold text-lg">
          {itemData?.name}
        </h2>

        <p className="text-gray-500">
          {itemData?.category || itemData?.brand}
        </p>

        {item.variantSnapshot && <p className="text-sm text-gray-500">{[item.variantSnapshot.size, item.variantSnapshot.colour].filter(Boolean).join(" · ")}</p>}
        {item.isAvailable === false && <p className="mt-1 text-sm font-semibold text-rose-700">This item or variant is no longer available.</p>}

        <p className="text-emerald-600 font-bold mt-2">
          ₹{price}
        </p>

        <div className="flex items-center gap-3 mt-4">

          <button 
            onClick={() => decreaseQuantity(itemId, variantId)}
            disabled={loading}
            className="bg-gray-200 w-8 h-8 rounded-full flex justify-center items-center hover:bg-gray-300 disabled:opacity-50 cursor-pointer"
          >

            <Minus size={16}/>

          </button>

          <span className="font-semibold">{quantity}</span>

          <button 
            onClick={() => increaseQuantity(itemId, variantId)}
            disabled={loading}
            className="bg-emerald-500 text-white w-8 h-8 rounded-full flex justify-center items-center hover:bg-emerald-600 disabled:opacity-50 cursor-pointer"
          >

            <Plus size={16}/>

          </button>

        </div>

      </div>

      <Trash2
        onClick={() => removeFromCart(itemId, variantId)}
        className="text-red-500 cursor-pointer hover:text-red-700 transition"
      />

    </div>
  );
};

export default CartItem;