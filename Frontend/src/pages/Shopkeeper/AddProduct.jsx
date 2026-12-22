import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, Check, Plus, Trash2, Upload } from "lucide-react";
import toast from "react-hot-toast";
import { useShops } from "../../context/ShopContext";
import BottomNavbar from "../../components/Shopkeeper/BottomNavbar";
import { addMenuItem } from "../../api/menuApi";
import { submitMedicineCompliance } from "../../api/shopApi";
import { SHOP_CATEGORIES } from "../../constants/shopCategories";

const field = (name, label, type = "text", required = true, options) => ({
  name, label, type, required, options,
});

const fieldsByType = {
  groceries: [
    field("subcategory", "Subcategory"),
    field("productType", "Product type"),
    field("weight", "Weight"),
    field("unit", "Unit", "select", true, ["g", "kg", "ml", "L", "piece", "pack"]),
    field("mrp", "MRP", "number"),
    field("discount", "Discount (%)", "number"),
    field("stockQuantity", "Stock quantity", "number"),
    field("brand", "Brand"),
    field("expiryDate", "Expiry date (if applicable)", "date", false),
    field("organic", "Organic", "boolean"),
    field("storageInstructions", "Storage instructions", "textarea"),
  ],
  restaurants: [
    field("isVeg", "Food type", "select", true, ["Vegetarian", "Non-vegetarian"]),
    field("preparationTime", "Preparation time (minutes)", "number"),
    field("portionSize", "Portion size"),
    field("spiceLevel", "Spice level"),
    field("ingredients", "Ingredients (comma-separated)", "list"),
    field("allergens", "Allergen information (enter None if not applicable)", "textarea"),
    field("customizations", "Customizations (comma-separated; enter None if unavailable)", "list"),
    field("addOns", "Add-ons (comma-separated; enter None if unavailable)", "list"),
    field("isAvailable", "Menu item available", "boolean"),
  ],
  fashion: [
    field("subcategory", "Subcategory"),
    field("brand", "Brand"),
    field("material", "Material"),
    field("gender", "Gender", "select", true, ["Men", "Women", "Unisex", "Kids"]),
    field("availableSizes", "Available sizes (comma-separated)", "list"),
    field("availableColours", "Available colours (comma-separated)", "list"),
    field("mrp", "MRP", "number"),
    field("discount", "Discount (%)", "number"),
  ],
  medicine: [
    field("manufacturer", "Manufacturer"),
    field("composition", "Composition"),
    field("dosageForm", "Dosage form"),
    field("strength", "Strength"),
    field("packSize", "Pack size"),
    field("mrp", "MRP", "number"),
    field("batchNumber", "Batch number"),
    field("drugSchedule", "Medicine schedule", "select", true, ["OTC", "Schedule H", "Schedule H1"]),
    field("expiryDate", "Expiry date", "date"),
    field("prescriptionRequired", "Prescription required", "boolean"),
  ],
  electronics: [
    field("brand", "Brand"),
    field("modelNumber", "Model number"),
    field("technicalSpecifications", "Technical specifications (JSON)", "json"),
    field("colour", "Colour"),
    field("warranty", "Warranty"),
    field("mrp", "MRP", "number"),
    field("discount", "Discount (%)", "number"),
    field("stockQuantity", "Stock quantity", "number"),
    field("includedAccessories", "Included accessories (comma-separated)", "list"),
  ],
  services: [
    field("pricingType", "Pricing type", "select", true, ["fixed", "hourly", "quote"]),
    field("duration", "Duration"),
    field("serviceArea", "Service area"),
    field("serviceRadius", "Service radius (km)", "number"),
    field("homeVisitAvailable", "Home visit available", "boolean"),
    field("availableDays", "Available days (comma-separated)", "list"),
    field("availableTimeSlots", "Available time slots (comma-separated)", "list"),
    field("bookingRequirements", "Booking requirements", "textarea"),
    field("visitCharges", "Visit charges", "number"),
  ],
};

const defaultData = {
  groceries: { organic: "false" },
  restaurants: { isVeg: "true", isAvailable: "true" },
  fashion: {},
  medicine: { prescriptionRequired: "false" },
  electronics: {},
  services: { pricingType: "fixed", homeVisitAvailable: "false" },
};

const splitList = (value) => value.split(",").map((item) => item.trim()).filter(Boolean);

const AddProduct = () => {
  const navigate = useNavigate();
  const { getMyShop } = useShops();
  const [shop, setShop] = useState(null);
  const [shopLoading, setShopLoading] = useState(true);
  const [shopError, setShopError] = useState("");
  const [product, setProduct] = useState({ name: "", category: "", description: "", price: "" });
  const [data, setData] = useState({});
  const [variants, setVariants] = useState([{ size: "", colour: "", sku: "", stock: "" }]);
  const [images, setImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [license, setLicense] = useState({
    licenseType: "", licenseNumber: "", licenseState: "", licenseExpiry: "", pharmacistRegistrationNumber: "",
  });
  const [licenseDocument, setLicenseDocument] = useState(null);
  const [licenseLoading, setLicenseLoading] = useState(false);

  useEffect(() => {
    let active = true;
    getMyShop()
      .then((result) => {
        if (active) {
          setShop(result);
          if (result?.shopType) setData(defaultData[result.shopType] || {});
          else setShopError("Your shop type could not be determined.");
        }
      })
      .catch((error) => {
        if (active) setShopError(error.response?.data?.message || "Unable to load your shop details.");
      })
      .finally(() => {
        if (active) setShopLoading(false);
      });
    return () => { active = false; };
  }, [getMyShop]);

  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const shopType = shop?.shopType;
  const categories = useMemo(() => SHOP_CATEGORIES[shopType]?.categories || [], [shopType]);
  const verified = shop?.isVerified === true && shop?.status === "approved";
  const medicineApproved = shop?.medicineCompliance?.status === "verified" &&
    new Date(shop?.medicineCompliance?.licenseExpiry) > new Date();
  const isMedicine = shopType === "medicine";

  const updateProduct = (event) => {
    setProduct((current) => ({ ...current, [event.target.name]: event.target.value }));
    if (event.target.name === "price" && shopType === "fashion") {
      setVariants((current) => current.map((variant, index) => index === 0 ? { ...variant, price: event.target.value } : variant));
    }
    setErrors((current) => ({ ...current, [event.target.name]: "" }));
  };

  const updateVariant = (index, key, value) => {
    setVariants((current) => current.map((variant, variantIndex) =>
      variantIndex === index ? { ...variant, [key]: value } : variant,
    ));
    if (index === 0 && key === "price") {
      setProduct((current) => ({ ...current, price: value }));
    }
    setErrors((current) => ({ ...current, variants: "" }));
  };

  const updateData = (event) => {
    setData((current) => ({ ...current, [event.target.name]: event.target.value }));
    setErrors((current) => ({ ...current, [event.target.name]: "" }));
  };

  const selectImages = (event) => {
    const selected = Array.from(event.target.files || []);
    if (selected.some((file) => !["image/png", "image/jpeg", "image/webp"].includes(file.type))) {
      toast.error("Choose PNG, JPG or WEBP images.");
      event.target.value = "";
      return;
    }
    if (selected.some((file) => file.size > 5 * 1024 * 1024)) {
      toast.error("Each image must be smaller than 5 MB.");
      event.target.value = "";
      return;
    }
    if (selected.length > 8) {
      toast.error("You can upload up to 8 images.");
      event.target.value = "";
      return;
    }
    setImages(selected);
    setPreviews(selected.map((file) => URL.createObjectURL(file)));
    setErrors((current) => ({ ...current, images: "" }));
  };

  const categoryData = () => {
    const values = {};
    for (const definition of fieldsByType[shopType] || []) {
      const value = data[definition.name] ?? "";
      if (definition.type === "list") values[definition.name] = splitList(String(value));
      else if (definition.type === "number") values[definition.name] = value === "" ? "" : Number(value);
      else if (definition.type === "boolean") values[definition.name] = value === "true";
      else if (definition.type === "json") {
        try { values[definition.name] = JSON.parse(value || "{}"); } catch { values[definition.name] = null; }
      } else values[definition.name] = value;
    }
    if (shopType === "fashion") {
      values.variants = variants.map((variant) => ({
        ...variant,
        stock: Number(variant.stock),
        price: Number(variant.price),
        mrp: Number(variant.mrp),
        available: variant.available === "true",
      }));
    }
    return values;
  };

  const validate = () => {
    const next = {};
    if (!product.name.trim()) next.name = "Name is required.";
    if (!product.description.trim()) next.description = "Description is required.";
    if (!product.category) next.category = "Category is required.";
    if (!images.length) next.images = "Upload at least one image.";
    if (!verified) next.shop = "Your shop must be verified before creating or publishing listings.";
    if (isMedicine && !medicineApproved) next.shop = "Admin approval of your current pharmacy licence is required.";

    for (const definition of fieldsByType[shopType] || []) {
      const value = data[definition.name] ?? "";
      if (definition.required && !String(value).trim()) next[definition.name] = `${definition.label} is required.`;
      if (definition.type === "number" && value !== "" && (!Number.isFinite(Number(value)) || Number(value) < 0)) {
        next[definition.name] = "Enter a valid non-negative number.";
      }
      if (definition.type === "list" && definition.required && splitList(String(value)).length === 0) {
        next[definition.name] = "Enter at least one value.";
      }
    }

    const categoryValues = categoryData();
    const priceIsRequired = shopType !== "services" || categoryValues.pricingType !== "quote";
    if (priceIsRequired && (!Number.isFinite(Number(product.price)) || Number(product.price) <= 0)) {
      next.price = "Enter a price greater than zero.";
    }
    if (shopType === "services" && !product.price && categoryValues.pricingType !== "quote") {
      next.price = "Enter a valid service price.";
    }
    if (["groceries", "fashion", "medicine", "electronics"].includes(shopType)) {
      if (Number(categoryValues.mrp) <= 0 || Number(product.price) > Number(categoryValues.mrp)) {
        next.mrp = "MRP must be greater than or equal to the selling price.";
      }
      if (Number(categoryValues.discount) < 0 || Number(categoryValues.discount) > 100) {
        next.discount = "Discount must be between 0 and 100.";
      }
      if (shopType !== "medicine" && Number(categoryValues.mrp) > 0) {
        const actualDiscount = ((Number(categoryValues.mrp) - Number(product.price)) / Number(categoryValues.mrp)) * 100;
        if (Math.abs(actualDiscount - Number(categoryValues.discount)) > 1) {
          next.discount = "Discount must match the MRP and selling price.";
        }
      }
    }
    if (shopType === "fashion" && variants.some((variant) => !variant.size || !variant.colour || !variant.sku || variant.stock === "" || !variant.price || !variant.mrp || Number(variant.stock) < 0 || Number(variant.price) > Number(variant.mrp))) {
      next.variants = "Every variant needs size, colour, unique SKU, valid price, MRP and stock.";
    }
    if (shopType === "medicine" && categoryValues.expiryDate && new Date(categoryValues.expiryDate) <= new Date()) {
      next.expiryDate = "Medicine expiry date must be in the future.";
    }
    if (shopType === "medicine" && categoryValues.drugSchedule !== "OTC" && categoryValues.prescriptionRequired !== true) {
      next.prescriptionRequired = "Schedule H and Schedule H1 medicines must require a prescription.";
    }
    if (shopType === "electronics" && (!categoryValues.technicalSpecifications || !Object.keys(categoryValues.technicalSpecifications).length)) {
      next.technicalSpecifications = "Enter technical specifications as valid JSON.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event, status) => {
    event.preventDefault();
    if (!validate()) {
      toast.error("Please review the highlighted fields.");
      return;
    }
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("name", product.name.trim());
      formData.append("description", product.description.trim());
      formData.append("category", product.category);
      formData.append("price", product.price || "0");
      formData.append("status", status);
      formData.append("categoryData", JSON.stringify(categoryData()));
      images.forEach((image) => formData.append("images", image));
      const result = await addMenuItem(formData);
      toast.success(result.message);
      navigate("/seller/products");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to save the listing.");
    } finally {
      setLoading(false);
    }
  };

  const handleComplianceSubmit = async (event) => {
    event.preventDefault();
    if (!licenseDocument) {
      toast.error("Upload your current pharmacy drug licence document.");
      return;
    }
    setLicenseLoading(true);
    try {
      const formData = new FormData();
      Object.entries(license).forEach(([key, value]) => formData.append(key, value));
      formData.append("licenseDocument", licenseDocument);
      await submitMedicineCompliance(formData);
      setShop((current) => ({
        ...current,
        medicineCompliance: { ...license, licenseDocument: "submitted", status: "pending" },
      }));
      toast.success("Licence information submitted for admin review.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to submit pharmacy licence.");
    } finally {
      setLicenseLoading(false);
    }
  };

  const renderField = (definition) => {
    const value = data[definition.name] ?? "";
    const baseClass = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100";
    let input;
    if (definition.type === "textarea" || definition.type === "json") {
      input = <textarea rows={definition.type === "json" ? 4 : 3} name={definition.name} value={value} onChange={updateData} placeholder={definition.type === "json" ? '{"key":"value"}' : ""} className={baseClass} />;
    } else if (definition.type === "select") {
      input = <select name={definition.name} value={value} onChange={updateData} className={baseClass}>
        <option value="">Select {definition.label.toLowerCase()}</option>
        {definition.options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>;
    } else if (definition.type === "boolean") {
      const options = definition.name === "isVeg" ? [["true", "Vegetarian"], ["false", "Non-vegetarian"]] : [["true", "Yes"], ["false", "No"]];
      input = <select name={definition.name} value={value} onChange={updateData} className={baseClass}>
        <option value="">Select</option>{options.map(([option, label]) => <option key={option} value={option}>{label}</option>)}
      </select>;
    } else {
      input = <input type={definition.type === "number" ? "number" : definition.type === "date" ? "date" : "text"} min={definition.type === "number" ? "0" : undefined} step={["stockQuantity", "preparationTime"].includes(definition.name) ? "1" : definition.type === "number" ? "any" : undefined} name={definition.name} value={value} onChange={updateData} className={baseClass} />;
    }
    return <label key={definition.name} className="block space-y-1.5">
      <span className="text-sm font-semibold text-slate-700">{definition.label}{definition.required && <span className="text-rose-600"> *</span>}</span>
      {input}
      {errors[definition.name] && <span className="text-xs text-rose-600">{errors[definition.name]}</span>}
    </label>;
  };

  if (shopLoading) return <div className="grid min-h-screen place-items-center text-emerald-700">Loading your shop details...</div>;
  if (shopError || !shop) return <div className="mx-auto max-w-xl p-8 text-center"><p className="font-semibold text-rose-700">{shopError || "Create a shop before adding a listing."}</p><button className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-white" onClick={() => navigate("/seller")}>Back to seller dashboard</button></div>;
  if (!SHOP_CATEGORIES[shopType]) return <div className="p-8 text-center text-rose-700">This shop has an unsupported shop type.</div>;

  return <div className="min-h-screen bg-slate-50 pb-28">
    <header className="sticky top-0 z-10 border-b bg-white">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4">
        <button type="button" onClick={() => navigate("/seller/products")} aria-label="Go back" className="rounded-lg p-2 hover:bg-slate-100"><ArrowLeft size={20} /></button>
        <div><h1 className="text-xl font-bold text-slate-900">Add {shopType === "services" ? "Service" : shopType === "restaurants" ? "Menu Item" : "Product"}</h1><p className="text-sm text-slate-500">{shop.name} · {SHOP_CATEGORIES[shopType].name}</p></div>
      </div>
    </header>

    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
      {!verified && <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><AlertCircle className="mt-0.5 shrink-0" size={20} /><p>Your shop is not verified. Listings cannot be published until an admin approves your shop.</p></div>}
      {isMedicine && <section className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="font-bold text-slate-900">Pharmacy licence and pharmacist verification</h2>
        <p className="mt-1 text-sm text-slate-600">Submit your current retail drug licence and registered pharmacist details. Medicine listings stay blocked until an administrator reviews and approves them. Requirements can vary by state, licence scope, and medicine schedule; approval is not a substitute for legal or regulatory advice.</p>
        <p className="mt-3 text-sm font-semibold text-amber-800">Review status: {shop.medicineCompliance?.status || "not submitted"}{shop.medicineCompliance?.rejectionReason ? ` — ${shop.medicineCompliance.rejectionReason}` : ""}</p>
        <form onSubmit={handleComplianceSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-semibold">Retail drug licence type<select required value={license.licenseType} onChange={(event) => setLicense({ ...license, licenseType: event.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal"><option value="">Select licence type</option><option>Form 20</option><option>Form 21</option><option>Form 20 and Form 21</option></select></label>
          <label className="space-y-1.5 text-sm font-semibold">Licence number<input required value={license.licenseNumber} onChange={(event) => setLicense({ ...license, licenseNumber: event.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal" /></label>
          <label className="space-y-1.5 text-sm font-semibold">Issuing state / union territory<input required value={license.licenseState} onChange={(event) => setLicense({ ...license, licenseState: event.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal" /></label>
          <label className="space-y-1.5 text-sm font-semibold">Licence expiry date<input required type="date" value={license.licenseExpiry} onChange={(event) => setLicense({ ...license, licenseExpiry: event.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal" /></label>
          <label className="space-y-1.5 text-sm font-semibold">Registered pharmacist number<input required value={license.pharmacistRegistrationNumber} onChange={(event) => setLicense({ ...license, pharmacistRegistrationNumber: event.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal" /></label>
          <label className="space-y-1.5 text-sm font-semibold sm:col-span-2">Drug licence document<input required type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(event) => setLicenseDocument(event.target.files?.[0] || null)} className="block w-full text-sm font-normal" /></label>
          <button disabled={licenseLoading} className="rounded-xl bg-amber-600 px-4 py-2.5 font-semibold text-white disabled:opacity-60 sm:col-span-2">{licenseLoading ? "Submitting..." : "Submit for pharmacy review"}</button>
        </form>
      </section>}

      <form onSubmit={(event) => handleSubmit(event, "published")} className="space-y-6">
        <section className="rounded-2xl border bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-bold text-slate-900">Listing images</h2>
          <p className="mb-4 text-sm text-slate-500">PNG, JPG or WEBP; up to 8 images, 5 MB each.</p>
          <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-5 text-center hover:border-emerald-500">
            <Upload className="mb-2 text-emerald-600" /><span className="font-semibold">Choose listing images</span><input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={selectImages} className="sr-only" />
          </label>
          {errors.images && <p className="mt-2 text-sm text-rose-600">{errors.images}</p>}
          {previews.length > 0 && <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{previews.map((url, index) => <div key={url} className="relative"><img src={url} alt={`Listing preview ${index + 1}`} className="h-32 w-full rounded-lg object-cover" /><button type="button" onClick={() => { setImages((current) => current.filter((_, i) => i !== index)); setPreviews((current) => current.filter((_, i) => i !== index)); }} aria-label={`Remove image ${index + 1}`} className="absolute right-2 top-2 rounded-full bg-white p-1 text-rose-600 shadow"><Trash2 size={16} /></button></div>)}</div>}
        </section>

        <section className="rounded-2xl border bg-white p-5 shadow-sm sm:p-6">
          <h2 className="mb-4 text-lg font-bold text-slate-900">Listing information</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm font-semibold">Name<input required name="name" value={product.name} onChange={updateProduct} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal" placeholder={shopType === "restaurants" ? "Menu item name" : shopType === "services" ? "Service name" : "Product name"} />{errors.name && <span className="block text-xs text-rose-600">{errors.name}</span>}</label>
            <label className="space-y-1.5 text-sm font-semibold">{shopType === "restaurants" ? "Food category" : shopType === "services" ? "Service category" : `${SHOP_CATEGORIES[shopType].name} category`}<select required name="category" value={product.category} onChange={updateProduct} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal"><option value="">Select category</option>{categories.map((category) => <option key={category}>{category}</option>)}</select>{errors.category && <span className="block text-xs text-rose-600">{errors.category}</span>}</label>
            <label className="space-y-1.5 text-sm font-semibold sm:col-span-2">Description<textarea required name="description" rows={3} value={product.description} onChange={updateProduct} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal" />{errors.description && <span className="block text-xs text-rose-600">{errors.description}</span>}</label>
            <label className="space-y-1.5 text-sm font-semibold">{shopType === "restaurants" ? "Price (₹)" : shopType === "services" ? "Service price (₹)" : shopType === "fashion" ? "Starting variant price (₹)" : "Selling price (₹)"}<input name="price" type="number" min="0" step="0.01" value={product.price} onChange={updateProduct} disabled={(shopType === "services" && data.pricingType === "quote") || shopType === "fashion"} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal disabled:bg-slate-100" />{shopType === "fashion" && <span className="block text-xs font-normal text-slate-500">Set the first variant price below; this starting price is updated automatically.</span>}{errors.price && <span className="block text-xs text-rose-600">{errors.price}</span>}</label>
            {(fieldsByType[shopType] || []).map(renderField)}
          </div>
          {shopType === "fashion" && <div className="mt-6 border-t pt-5">
            <div className="mb-3 flex items-center justify-between"><h3 className="font-bold">Size-colour variants</h3><button type="button" onClick={() => setVariants((current) => [...current, { size: "", colour: "", sku: "", price: "", mrp: "", stock: "", available: "true" }])} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700"><Plus size={16} />Add variant</button></div>
            <div className="space-y-3">{variants.map((variant, index) => <div key={index} className="grid gap-2 sm:grid-cols-3">
              {["size", "colour", "sku", "price", "mrp", "stock"].map((key) => <input key={key} aria-label={`Variant ${index + 1} ${key}`} placeholder={key.toUpperCase()} type={["price", "mrp", "stock"].includes(key) ? "number" : "text"} min={["price", "mrp", "stock"].includes(key) ? "0" : undefined} step={key === "stock" ? "1" : "0.01"} value={variant[key] ?? ""} onChange={(event) => updateVariant(index, key, event.target.value)} className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm" />)}
              <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={variant.available === "true"} onChange={(event) => setVariants((current) => current.map((item, i) => i === index ? { ...item, available: event.target.checked ? "true" : "false" } : item))} />Available</label>
              {variants.length > 1 && <button type="button" onClick={() => setVariants((current) => current.filter((_, i) => i !== index))} className="text-left text-sm text-rose-600 sm:col-span-3">Remove variant</button>}
            </div>)}</div>{errors.variants && <p className="mt-2 text-sm text-rose-600">{errors.variants}</p>}
          </div>}
          {errors.mrp && <p className="mt-3 text-sm text-rose-600">{errors.mrp}</p>}
          {errors.discount && <p className="mt-3 text-sm text-rose-600">{errors.discount}</p>}
          {errors.technicalSpecifications && <p className="mt-3 text-sm text-rose-600">{errors.technicalSpecifications}</p>}
        </section>

        {errors.shop && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{errors.shop}</p>}
        <div className="sticky bottom-16 flex flex-col-reverse gap-3 border-t bg-slate-50/95 p-3 backdrop-blur sm:static sm:flex-row sm:justify-end sm:border-0 sm:bg-transparent">
          <button type="button" onClick={() => navigate("/seller/products")} disabled={loading} className="rounded-xl border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-700">Cancel</button>
          <button type="button" disabled={loading || !verified || (isMedicine && !medicineApproved)} onClick={(event) => handleSubmit(event, "draft")} className="rounded-xl border border-emerald-600 bg-white px-5 py-3 font-semibold text-emerald-700 disabled:opacity-60">{loading ? "Saving..." : "Save draft"}</button>
          <button type="submit" disabled={loading || !verified || (isMedicine && !medicineApproved)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-400">{loading ? "Publishing..." : <><Check size={18} />Publish listing</>}</button>
        </div>
      </form>
    </main>
    <BottomNavbar />
  </div>;
};

export default AddProduct;
