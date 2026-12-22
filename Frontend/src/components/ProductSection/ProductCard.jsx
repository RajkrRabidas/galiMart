import StoreProductCard from "../ShopSection/StoreProductCard";

const ProductCard = ({ product, shopId }) => (
  <StoreProductCard product={product} shopId={shopId || product.shopId?._id || product.shopId} />
);

export default ProductCard;
