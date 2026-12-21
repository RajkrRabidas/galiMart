const z = require("zod");
const ROLES = require("../constants/roles");

const normalizePhone = (value) => {
  if (value === null || value === undefined) return value;

  const digits = String(value).replace(/\D/g, "");
  if (!digits) return value;

  const withoutCountryCode = digits.startsWith("91") ? digits.slice(2) : digits;
  return withoutCountryCode.startsWith("0") ? withoutCountryCode.slice(1) : withoutCountryCode;
};

const phoneSchema = z.preprocess(
  (value) => normalizePhone(value),
  z.string().trim().min(10, "Phone number must be at least 10 characters long"),
);

const registerSchema = z.object({
  phone: phoneSchema,
  role: z.enum(Object.values(ROLES)).optional(),
});

const loginSchema = z.object({
  phone: phoneSchema,
});

const completeProfileSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  email: z.string().email("Invalid email address").optional().or(z.literal("")),
  formattedAddress: z.string().min(1, "Address is required").optional(),
  address: z.string().min(1, "Address is required").optional(),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
  pinCode: z.string().optional(),
  location: z
    .object({
      type: z.string().default("Point"),
      coordinates: z.array(z.number()).length(2),
    })
    .optional(),
}).superRefine((data, ctx) => {
  const addressValue = data.formattedAddress || data.address;

  if (!addressValue) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["formattedAddress"],
      message: "Address is required",
    });
  }

  if (data.latitude === undefined || data.longitude === undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["latitude"],
      message: "Latitude and longitude are required",
    });
  }
});

const profileSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required").max(100),
  email: z.string().trim().email("Invalid email address").optional().or(z.literal("")),
}).strict();

const addressPhoneSchema = z.preprocess(
  (value) => typeof value === "string" ? value.trim().replace(/[()\s-]/g, "") : value,
  z.string().regex(/^(?:\+91)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number")
    .transform((value) => value.slice(-10)),
);

const addressSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required").max(100),
  phoneNumber: addressPhoneSchema,
  pinCode: z.string().trim().regex(/^\d{6}$/, "PIN code must be exactly 6 digits"),
  city: z.string().trim().min(1, "City is required").max(100),
  state: z.string().trim().min(1, "State is required").max(100),
  locality: z.string().trim().min(1, "Locality / Area / Street is required").max(200),
  buildingName: z.string().trim().min(1, "Flat / Building name is required").max(200),
  landmark: z.string().trim().max(200).optional().default(""),
  addressType: z.enum(["Home", "Work", "Other"], {
    errorMap: () => ({ message: "Choose Home, Work, or Other" }),
  }),
}).strict();

const aadhaarNumberSchema = z.preprocess(
  (value) => {
    if (typeof value === "number") return value.toString();
    return value;
  },
  z.string().trim().regex(/^[0-9]{12}$/, "Aadhaar number must be 12 digits"),
);

const createShopSchema = z.object({
  name: z.string().trim().min(1, "Shop name is required"),
  description: z.string().trim().optional(),
  phone: z.coerce.number().int().positive("Phone number is required"),
  latitude: z.coerce.number(),
  longitude: z.coerce.number(),
  formattedAddress: z.string().trim().optional(),
  aadharNumber: aadhaarNumberSchema,
  shopType: z.enum(["groceries", "restaurants", "fashion", "medicine", "electronics", "services"], {
    errorMap: () => ({ message: "Invalid shop type" })
  }),
});

const updateShopSchema = z.object({
  name: z.string().trim().min(1, "Shop name is required").optional(),
  description: z.string().trim().optional(),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
  formattedAddress: z.string().trim().optional(),
});

const updateShopStatusSchema = z.object({
  status: z.boolean(),
});

module.exports = {
  registerSchema,
  loginSchema,
  completeProfileSchema,
  profileSchema,
  addressSchema,
  createShopSchema,
  updateShopSchema,
  updateShopStatusSchema,
};