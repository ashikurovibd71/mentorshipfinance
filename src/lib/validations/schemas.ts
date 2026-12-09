import { z } from "zod";

const moneyStringSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      const cleaned = val.replace(/,/g, "");
      return /^\d+(\.\d{1,2})?$/.test(cleaned) && Number(cleaned) > 0;
    },
    { message: "Enter a valid positive amount (up to 2 decimal places)" }
  );

const nonNegativeMoneySchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      const cleaned = val.replace(/,/g, "");
      return /^\d+(\.\d{1,2})?$/.test(cleaned);
    },
    { message: "Enter a valid non-negative amount (up to 2 decimal places)" }
  );

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format");

export const paymentMethodSchema = z.enum([
  "cash",
  "bank_transfer",
  "cheque",
  "mobile_banking",
  "card",
  "other",
]);

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const transactionLineItemSchema = z.object({
  categoryId: z.string().uuid("Select a valid category").optional().or(z.literal("")).nullable(),
  categoryCode: z.string().trim().max(30).optional().nullable(),
  particulars: z.string().trim().min(1, "Particulars is required").max(200),
  amount: moneyStringSchema,
});

export const transactionSchema = z
  .object({
    type: z.enum(["income", "expense"]),
    title: z.string().trim().max(200).optional().default(""),
    description: z.string().trim().max(2000).optional().nullable(),
    amount: z.string().trim().optional().default("0.00"),
    transactionDate: dateStringSchema,
    paymentMethod: paymentMethodSchema,
    accountId: z.string().uuid("Select a valid account"),
    categoryId: z.string().uuid("Select a valid category").optional().nullable(),
    partyName: z.string().trim().max(160).optional().nullable(),
    referenceNumber: z.string().trim().max(60).optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    lineItems: z.array(transactionLineItemSchema).min(1).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    const hasLines = Array.isArray(data.lineItems) && data.lineItems.length > 0;
    if (!hasLines) {
      if (!data.title || data.title.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["title"],
          message: "Title is required",
        });
      }
      const amtCheck = moneyStringSchema.safeParse(data.amount);
      if (!amtCheck.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["amount"],
          message: amtCheck.error.issues[0]?.message || "Valid positive amount required",
        });
      }
    }
  });

export const accountSchema = z.object({
  name: z.string().trim().min(2, "Account name is required").max(120),
  accountType: z.enum(["bank", "cash"]),
  bankName: z.string().trim().max(120).optional().nullable(),
  accountNumber: z.string().trim().max(80).optional().nullable(),
  branch: z.string().trim().max(120).optional().nullable(),
  openingBalance: nonNegativeMoneySchema.default("0.00"),
  isDefault: z.boolean().optional().default(false),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const accountMovementSchema = z.object({
  actionType: z.enum(["deposit", "withdrawal"]),
  accountId: z.string().uuid("Select an account"),
  amount: moneyStringSchema,
  transactionDate: dateStringSchema,
  paymentMethod: paymentMethodSchema.default("cash"),
  title: z.string().trim().min(2, "Description/title is required").max(200),
  description: z.string().trim().max(1000).optional().nullable(),
  referenceNumber: z.string().trim().max(60).optional().nullable(),
});

export const transferSchema = z
  .object({
    fromAccountId: z.string().uuid("Select source account"),
    toAccountId: z.string().uuid("Select destination account"),
    amount: moneyStringSchema,
    transactionDate: dateStringSchema,
    paymentMethod: paymentMethodSchema.default("bank_transfer"),
    title: z.string().trim().min(2, "Transfer note is required").max(200),
    description: z.string().trim().max(1000).optional().nullable(),
    referenceNumber: z.string().trim().max(60).optional().nullable(),
  })
  .refine((data) => data.fromAccountId !== data.toAccountId, {
    message: "Source and destination accounts must be different",
    path: ["toAccountId"],
  });

export const employeeSchema = z.object({
  employeeCode: z.string().trim().max(40).optional(),
  name: z.string().trim().min(2, "Full name is required").max(150),
  roleType: z.enum(["teacher", "staff"]),
  designation: z.string().trim().min(2, "Designation is required").max(120),
  department: z.string().trim().max(120).optional().nullable(),
  email: z.string().trim().email("Enter a valid email").optional().or(z.literal("")).nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  address: z.string().trim().max(1000).optional().nullable(),
  monthlySalary: nonNegativeMoneySchema.default("0.00"),
  joiningDate: dateStringSchema.optional().or(z.literal("")).nullable(),
  status: z.enum(["active", "inactive"]).default("active"),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const employeePaymentSchema = z.object({
  employeeId: z.string().uuid("Select a teacher or employee"),
  paymentMonth: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Payment month must be in YYYY-MM format"),
  paymentDate: dateStringSchema,
  amount: moneyStringSchema,
  paymentMethod: paymentMethodSchema,
  purpose: z.string().trim().min(2, "Payment purpose is required").max(180),
  description: z.string().trim().max(2000).optional().nullable(),
  accountId: z.string().uuid("Select payment source account"),
  voucherNumber: z.string().trim().max(60).optional().nullable(),
  sendEmail: z.boolean().optional().default(true),
});

export const purchaseSchema = z.object({
  itemName: z.string().trim().min(2, "Item name is required").max(180),
  purchaseType: z.enum(["regular", "asset"]),
  quantity: moneyStringSchema,
  unitPrice: moneyStringSchema,
  purchaseDate: dateStringSchema,
  vendorName: z.string().trim().min(2, "Vendor or shop name is required").max(160),
  paymentMethod: paymentMethodSchema,
  accountId: z.string().uuid("Select payment source account"),
  categoryId: z.string().uuid("Select a category").optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  referenceNumber: z.string().trim().max(60).optional().nullable(),
  assetLocation: z.string().trim().max(150).optional().nullable(),
  assetSerialNumber: z.string().trim().max(120).optional().nullable(),
});

export const assetSchema = z.object({
  assetCode: z.string().trim().max(60).optional(),
  name: z.string().trim().min(2, "Asset name is required").max(180),
  category: z.string().trim().min(2, "Category is required").max(100),
  purchaseDate: dateStringSchema,
  purchaseValue: moneyStringSchema,
  currentValue: nonNegativeMoneySchema,
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  location: z.string().trim().max(150).optional().nullable(),
  condition: z.enum(["new", "good", "fair", "damaged"]).default("good"),
  status: z.enum(["active", "maintenance", "disposed"]).default("active"),
  serialNumber: z.string().trim().max(120).optional().nullable(),
  description: z.string().trim().max(2000).optional().nullable(),
  assignedToEmployeeId: z
    .string()
    .uuid("Select a valid team member")
    .optional()
    .or(z.literal(""))
    .nullable(),
  assignedToName: z.string().trim().max(150).optional().or(z.literal("")).nullable(),
  assignedAt: dateStringSchema.optional().or(z.literal("")).nullable(),
});

export const assetAuditSchema = z
  .object({
    action: z.enum(["assign", "return", "verify"]),
    employeeId: z
      .string()
      .uuid("Select a valid team member")
      .optional()
      .or(z.literal(""))
      .nullable(),
    holderName: z.string().trim().max(150).optional().or(z.literal("")).nullable(),
    auditDate: dateStringSchema,
    condition: z.enum(["new", "good", "fair", "damaged"]).default("good"),
    location: z.string().trim().max(150).optional().or(z.literal("")).nullable(),
    notes: z.string().trim().max(2000).optional().or(z.literal("")).nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.action === "assign") {
      const hasEmp = Boolean(data.employeeId?.trim());
      const hasName = Boolean(data.holderName?.trim());
      if (!hasEmp && !hasName) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["holderName"],
          message: "Select an employee or enter the person's name",
        });
      }
    }
  });

export const categorySchema = z.object({
  code: z.string().trim().max(30).optional().nullable(),
  name: z.string().trim().min(2, "Category name is required").max(100),
  type: z.enum(["income", "expense", "purchase"]),
  description: z.string().trim().max(255).optional().nullable(),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Valid hex color required").default("#950d4d"),
});

export const settingsSchema = z.object({
  companyName: z.string().trim().min(2).max(160),
  tagline: z.string().trim().max(240),
  currencySymbol: z.string().trim().min(1).max(10),
  currencyCode: z.string().trim().min(2).max(10),
  address: z.string().trim().max(1000).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email().optional().or(z.literal("")).nullable(),
  preventNegativeBalance: z.boolean(),
  fiscalYearStartMonth: z.coerce.number().int().min(1).max(12),
  smtpEnabled: z.boolean().optional(),
  smtpHost: z.string().trim().min(2).max(160).optional().nullable(),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional(),
  smtpUser: z
    .string()
    .trim()
    .email("Enter a valid SMTP email address")
    .optional()
    .or(z.literal(""))
    .nullable(),
  smtpPass: z.string().trim().max(255).optional().nullable(),
  smtpFromName: z.string().trim().max(160).optional().nullable(),
  backupEnabled: z.boolean().optional(),
  backupEmail: z
    .string()
    .trim()
    .email("Enter a valid backup email address")
    .optional()
    .or(z.literal(""))
    .nullable(),
  activeCourierProvider: z
    .enum(["steadfast", "pathao", "redx", "paperfly"])
    .optional(),
  autoDispatchOnScan: z.boolean().optional(),
  courierConfigs: z
    .object({
      steadfast: z
        .object({
          sandbox: z.boolean().optional(),
          apiKey: z.string().trim().max(255).optional(),
          secretKey: z.string().trim().max(255).optional(),
          deliveryType: z.union([z.literal(0), z.literal(1)]).optional(),
        })
        .optional(),
      pathao: z
        .object({
          sandbox: z.boolean().optional(),
          clientId: z.string().trim().max(255).optional(),
          clientSecret: z.string().trim().max(255).optional(),
          username: z.string().trim().max(255).optional(),
          password: z.string().trim().max(255).optional(),
          storeId: z.string().trim().max(60).optional(),
          deliveryType: z.coerce.number().int().optional(),
          itemType: z.coerce.number().int().optional(),
        })
        .optional(),
      redx: z
        .object({
          sandbox: z.boolean().optional(),
          accessToken: z.string().trim().max(1000).optional(),
          pickupStoreId: z.string().trim().max(60).optional(),
          defaultAreaId: z.string().trim().max(60).optional(),
          defaultAreaName: z.string().trim().max(120).optional(),
        })
        .optional(),
      paperfly: z
        .object({
          sandbox: z.boolean().optional(),
          username: z.string().trim().max(255).optional(),
          password: z.string().trim().max(255).optional(),
          paperflyKey: z.string().trim().max(255).optional(),
          storeName: z.string().trim().max(160).optional(),
          deliveryOption: z.enum(["regular", "express"]).optional(),
          productSizeWeight: z.string().trim().max(60).optional(),
        })
        .optional(),
    })
    .optional()
    .nullable(),
});

export const bookImageUploadSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.enum(["image/png", "image/jpeg", "image/webp"]),
  fileSize: z.number().int().positive().max(5 * 1024 * 1024),
  contentBase64: z.string().min(1),
});

export const bookSchema = z.object({
  labelCode: z
    .string()
    .trim()
    .max(80)
    .optional()
    .or(z.literal(""))
    .transform((v) => (v ? v.toUpperCase() : "")),
  title: z.string().trim().min(2, "Book title is required").max(200),
  author: z.string().trim().max(150).optional().or(z.literal("")).nullable(),
  subject: z.string().trim().max(120).optional().or(z.literal("")).nullable(),
  weightKg: z
    .string()
    .trim()
    .default("0.50")
    .refine(
      (val) => /^\d+(\.\d{1,2})?$/.test(val) && Number(val) > 0,
      { message: "Weight (kg) must be a positive number" }
    ),
  unitPrice: nonNegativeMoneySchema.default("0.00"),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .or(z.literal(""))
    .nullable(),
  imageUpload: bookImageUploadSchema.optional().nullable(),
  removeImage: z.boolean().optional(),
  notes: z.string().trim().max(2000).optional().or(z.literal("")).nullable(),
  isActive: z.boolean().optional().default(true),
});

export const scanBarcodeSchema = z.object({
  barcode: z.string().trim().min(1, "Scan or enter a book barcode").max(140),
  autoDispatch: z.boolean().optional(),
});

export const studentSchema = z.object({
  studentCode: z.string().trim().max(60).optional().or(z.literal("")).nullable(),
  name: z.string().trim().min(2, "Student name is required").max(150),
  phone: z
    .string()
    .trim()
    .min(10, "Valid 11-digit mobile number is required")
    .max(30),
  altPhone: z.string().trim().max(30).optional().or(z.literal("")).nullable(),
  email: z
    .string()
    .trim()
    .email("Enter a valid student email address")
    .optional()
    .or(z.literal(""))
    .nullable(),
  address: z.string().trim().min(4, "Delivery address is required").max(500),
  district: z.string().trim().max(100).optional().or(z.literal("")).nullable(),
  thana: z.string().trim().max(100).optional().or(z.literal("")).nullable(),
  cityId: z.coerce.number().int().positive().optional().nullable(),
  zoneId: z.coerce.number().int().positive().optional().nullable(),
  areaId: z.coerce.number().int().positive().optional().nullable(),
  bookLabel: z
    .string()
    .trim()
    .min(2, "Book label is required")
    .max(80)
    .transform((v) => v.toUpperCase()),
  codAmount: nonNegativeMoneySchema.default("0.00"),
  dispatchStatus: z
    .enum(["pending", "booked", "delivered", "failed", "cancelled"])
    .optional()
    .default("pending"),
  notes: z.string().trim().max(2000).optional().or(z.literal("")).nullable(),
});

export const bulkStudentsSchema = z.object({
  students: z.array(studentSchema).min(1).max(500),
});

export const publicStudentRegisterSchema = z.object({
  token: z.string().min(10, "Registration link token is missing or invalid"),
  bookId: z.string().uuid("Please select a valid book"),
  name: z.string().trim().min(2, "Full name is required").max(150),
  phone: z
    .string()
    .trim()
    .min(10, "Valid 11-digit mobile number is required")
    .max(30),
  altPhone: z.string().trim().max(30).optional().or(z.literal("")).nullable(),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .optional()
    .or(z.literal(""))
    .nullable(),
  address: z.string().trim().min(4, "Delivery address is required").max(500),
  district: z.string().trim().max(100).optional().or(z.literal("")).nullable(),
  thana: z.string().trim().max(100).optional().or(z.literal("")).nullable(),
  notes: z.string().trim().max(2000).optional().or(z.literal("")).nullable(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["admin", "accountant", "viewer"]).default("accountant"),
});

export const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5MB
