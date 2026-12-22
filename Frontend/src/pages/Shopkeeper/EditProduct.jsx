import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { useShops } from "../../context/ShopContext";
import BottomNavbar from "../../components/Shopkeeper/BottomNavbar";
import { getMyListings, toggleMenuStatus, updateListing } from "../../api/menuApi";

const definitions = {
  groceries: [["subcategory", "Subcategory"], ["productType", "Product type"], ["weight", "Weight"], ["unit", "Unit"], ["mrp", "MRP", "number"], ["discount", "Discount (%)", "number"], ["stockQuantity", "Stock quantity", "number"], ["brand", "Brand"], ["expiryDate", "Expiry date", "date"], ["organic", "Organic", "boolean"], ["storageInstructions", "Storage instructions", "textarea"]],
  restaurants: [["isVeg", "Vegetarian", "boolean"], ["preparationTime", "Preparation time (minutes)", "number"], ["portionSize", "Portion size"], ["spiceLevel", "Spice level"], ["ingredients", "Ingredients", "list"], ["allergens", "Allergens"], ["customizations", "Customizations", "list"], ["addOns", "Add-ons", "list"], ["isAvailable", "Available", "boolean"]],
  fashion: [["subcategory", "Subcategory"], ["brand", "Brand"], ["material", "Fabric"], ["gender", "Gender"], ["availableSizes", "Available sizes", "list"], ["availableColours", "Available colours", "list"], ["mrp", "MRP", "number"], ["discount", "Discount (%)", "number"]],
  medicine: [["manufacturer", "Manufacturer"], ["composition", "Composition"], ["dosageForm", "Dosage form"], ["strength", "Strength"], ["packSize", "Pack size"], ["mrp", "MRP", "number"], ["batchNumber", "Batch number"], ["drugSchedule", "Medicine schedule"], ["expiryDate", "Expiry date", "date"], ["prescriptionRequired", "Prescription required", "boolean"]],
  electronics: [["brand", "Brand"], ["modelNumber", "Model number"], ["technicalSpecifications", "Technical specifications (JSON)", "json"], ["colour", "Colour"], ["warranty", "Warranty"], ["mrp", "MRP", "number"], ["discount", "Discount (%)", "number"], ["stockQuantity", "Stock quantity", "number"], ["includedAccessories", "Box contents", "list"]],
  services: [["pricingType", "Pricing type"], ["duration", "Duration"], ["serviceArea", "Coverage area"], ["serviceRadius", "Service radius (km)", "number"], ["homeVisitAvailable", "Home visit available", "boolean"], ["availableDays", "Available days", "list"], ["availableTimeSlots", "Availability slots", "list"], ["bookingRequirements", "Booking requirements", "textarea"], ["visitCharges", "Visit charges", "number"]],
};

const EditProduct = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { getMyShop } = useShops();
  const [shop, setShop] = useState(null);
  const [listing, setListing] = useState(null);
  const [values, setValues] = useState({});
  const [variants, setVariants] = useState([]);
  const [retainedImages, setRetainedImages] = useState([]);
  const [newImages, setNewImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [status, setStatus] = useState("published");
  const type = shop?.shopType;

  useEffect(() => {
    let active = true;
    Promise.all([getMyShop(), getMyListings()])
      .then(([myShop, listings]) => {
        if (!active) return;
        const found = listings.find((item) => String(item._id) === String(id));
        if (!found) {
          toast.error("Listing not found in your shop.");
          navigate("/seller/products");
          return;
        }
        setShop(myShop);
        setListing(found);
        setName(found.name || "");
        setDescription(found.description || "");
        setCategory(found.category || "");
        setPrice(String(found.price ?? ""));
        setStatus(found.status || "published");
        setRetainedImages(found.images?.length ? found.images : found.image ? [found.image] : []);
        const initial = { ...(found.categoryData || {}) };
        for (const [key, , kind] of definitions[myShop?.shopType] || []) {
          if (kind === "list") initial[key] = (initial[key] || []).join(", ");
          if (kind === "boolean") initial[key] = String(initial[key] ?? false);
          if (kind === "json") initial[key] = JSON.stringify(initial[key] || {}, null, 2);
          if (kind === "date") initial[key] = String(initial[key] || "").slice(0, 10);
        }
        setValues(initial);
        setVariants((found.categoryData?.variants || []).map((variant) => ({
          size: variant.size || "", colour: variant.colour || "", sku: variant.sku || "",
          price: String(variant.price ?? found.price ?? ""), mrp: String(variant.mrp ?? found.categoryData?.mrp ?? ""),
          stock: String(variant.stock ?? ""), available: String(variant.available !== false),
        })));
      })
      .catch((error) => toast.error(error.response?.data?.message || "Unable to load listing."))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [getMyShop, id, navigate]);

  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const updateValue = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  };
  const updateBasePrice = (event) => {
    setPrice(event.target.value);
    if (type === "fashion") {
      setVariants((current) => current.map((variant, index) => index === 0 ? { ...variant, price: event.target.value } : variant));
    }
  };
  const updateVariant = (index, key, value) => {
    setVariants((current) => current.map((variant, variantIndex) =>
      variantIndex === index ? { ...variant, [key]: value } : variant,
    ));
    if (type === "fashion" && index === 0 && key === "price") setPrice(value);
  };
  const allImages = useMemo(() => [...retainedImages, ...previews], [retainedImages, previews]);

  const pickImages = (event) => {
    const files = Array.from(event.target.files || []);
    if (files.some((file) => !["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      toast.error("Images must be PNG, JPG or WEBP files under 5 MB.");
      event.target.value = "";
      return;
    }
    if (allImages.length + files.length > 8) {
      toast.error("A maximum of 8 listing images is allowed.");
      event.target.value = "";
      return;
    }
    setNewImages((current) => [...current, ...files]);
    setPreviews((current) => [...current, ...files.map((file) => URL.createObjectURL(file))]);
  };

  const dataForSave = () => {
    const result = {};
    for (const [key, , kind] of definitions[type] || []) {
      const value = values[key] ?? "";
      if (kind === "list") result[key] = String(value).split(",").map((entry) => entry.trim()).filter(Boolean);
      else if (kind === "number") result[key] = value === "" ? "" : Number(value);
      else if (kind === "boolean") result[key] = value === "true";
      else if (kind === "json") {
        try { result[key] = JSON.parse(value || "{}"); } catch { throw new Error("Technical specifications must be valid JSON."); }
      } else result[key] = value;
    }
    if (type === "fashion") {
      result.variants = variants.map((variant) => ({
        ...variant,
        stock: Number(variant.stock),
        price: Number(variant.price),
        mrp: Number(variant.mrp),
        available: variant.available === "true",
      }));
    }
    return result;
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!name.trim() || !description.trim() || !category || !allImages.length) {
      toast.error("Name, description, category, and at least one image are required.");
      return;
    }
    setSaving(true);
    try {
      const categoryData = dataForSave();
      const formData = new FormData();
      formData.append("name", name.trim());
      formData.append("description", description.trim());
      formData.append("category", category);
      formData.append("price", price || "0");
      formData.append("status", status);
      formData.append("categoryData", JSON.stringify(categoryData));
      formData.append("retainedImages", JSON.stringify(retainedImages));
      newImages.forEach((image) => formData.append("images", image));
      const response = await updateListing(id, formData);
      toast.success(response.message);
      navigate("/seller/products");
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Unable to update listing.");
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async () => {
    try {
      await toggleMenuStatus(id);
      toast.success("Listing availability updated.");
      navigate("/seller/products");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to update availability.");
    }
  };

  if (loading) return <div className="grid min-h-screen place-items-center">Loading listing…</div>;
  if (!listing || !shop) return <div className="p-8 text-center">Listing not found.</div>;

  return <div className="min-h-screen bg-slate-50 pb-28">
    <header className="border-b bg-white"><div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-4"><button type="button" onClick={() => navigate("/seller/products")} aria-label="Back"><ArrowLeft /></button><div><h1 className="text-xl font-black">Edit listing</h1><p className="text-sm text-slate-500">{shop.name} · {shop.shopType}</p></div></div></header>
    <form onSubmit={handleSave} className="mx-auto mt-6 max-w-4xl space-y-5 px-4">
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-4 font-bold">Images</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{allImages.map((image, index) => <div key={`${image}-${index}`} className="relative"><img src={image} alt={`Listing image ${index + 1}`} className="aspect-square w-full rounded-xl object-cover" /><button type="button" onClick={() => index < retainedImages.length ? setRetainedImages((current) => current.filter((_, i) => i !== index)) : (setNewImages((current) => current.filter((_, i) => i !== index - retainedImages.length)), setPreviews((current) => current.filter((_, i) => i !== index - retainedImages.length)))} aria-label="Remove image" className="absolute right-2 top-2 rounded-full bg-white p-2 text-rose-600"><Trash2 size={16} /></button></div>)}</div>
        <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-700 px-4 py-2 text-sm font-bold text-emerald-800"><Plus size={16} />Add images<input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={pickImages} className="sr-only" /></label>
      </section>
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="mb-4 font-bold">Listing details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-semibold">Name<input required value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded-xl border p-3 font-normal" /></label>
          <label className="space-y-1 text-sm font-semibold">Category<input required value={category} onChange={(event) => setCategory(event.target.value)} className="w-full rounded-xl border p-3 font-normal" /></label>
          <label className="space-y-1 text-sm font-semibold sm:col-span-2">Description<textarea required rows={3} value={description} onChange={(event) => setDescription(event.target.value)} className="w-full rounded-xl border p-3 font-normal" /></label>
          <label className="space-y-1 text-sm font-semibold">{type === "fashion" ? "Starting variant price" : "Price"}<input type="number" min="0" step="0.01" value={price} onChange={updateBasePrice} className="w-full rounded-xl border p-3 font-normal" /></label>
          <label className="space-y-1 text-sm font-semibold">Listing state<select value={status} onChange={(event) => setStatus(event.target.value)} className="w-full rounded-xl border bg-white p-3 font-normal"><option value="published">Published</option><option value="draft">Draft</option></select></label>
          {definitions[type]?.map(([key, label, kind]) => <label key={key} className="space-y-1 text-sm font-semibold">{label}{kind === "textarea" || kind === "json" ? <textarea name={key} value={values[key] ?? ""} onChange={updateValue} rows={3} className="w-full rounded-xl border p-3 font-normal" /> : kind === "boolean" ? <select name={key} value={values[key] ?? "false"} onChange={updateValue} className="w-full rounded-xl border bg-white p-3 font-normal"><option value="true">Yes</option><option value="false">No</option></select> : <input name={key} type={kind === "number" ? "number" : kind === "date" ? "date" : "text"} min={kind === "number" ? "0" : undefined} value={values[key] ?? ""} onChange={updateValue} className="w-full rounded-xl border p-3 font-normal" placeholder={kind === "list" ? "Comma-separated values" : ""} />}</label>)}
        </div>
        {type === "fashion" && <div className="mt-5 space-y-3 border-t pt-4"><div className="flex items-center justify-between"><h3 className="font-bold">Variants</h3><button type="button" onClick={() => setVariants((current) => [...current, { size: "", colour: "", sku: "", price: "", mrp: "", stock: "", available: "true" }])} className="text-sm font-bold text-emerald-800"><Plus size={16} className="inline" /> Add variant</button></div>{variants.map((variant, index) => <div key={index} className="grid gap-2 sm:grid-cols-3">{["size", "colour", "sku", "price", "mrp", "stock"].map((key) => <input key={key} aria-label={`Variant ${index + 1} ${key}`} placeholder={key.toUpperCase()} value={variant[key]} type={["price", "mrp", "stock"].includes(key) ? "number" : "text"} onChange={(event) => updateVariant(index, key, event.target.value)} className="rounded-xl border p-3 text-sm" />)}<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={variant.available === "true"} onChange={(event) => updateVariant(index, "available", String(event.target.checked))} />Available</label></div>)}</div>}
      </section>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><button type="button" onClick={deactivate} className="rounded-xl border border-rose-300 bg-white px-5 py-3 font-bold text-rose-700">Deactivate / Activate</button><button type="button" onClick={() => navigate("/seller/products")} className="rounded-xl border px-5 py-3 font-bold">Cancel</button><button type="submit" disabled={saving} className="rounded-xl bg-emerald-700 px-5 py-3 font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save listing"}</button></div>
    </form>
    <BottomNavbar />
  </div>;
};

export default EditProduct;
