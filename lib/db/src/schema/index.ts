import { createInsertSchema } from "drizzle-zod";
import { date, index, integer, numeric, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { z } from "zod/v4";
export * from "./under-scope.ts";

export const companiesTable = pgTable("companies", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  logoUrl: text("logo_url"),
  minimumCartons: integer("minimum_cartons").notNull().default(10),
  isActive: integer("is_active").notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  detail: text("detail").notNull(),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  deliveryFee: numeric("delivery_fee", { precision: 10, scale: 2 }).notNull().default("11"),
  category: text("category").notNull(),
  catalog: text("catalog").notNull().default("regular"),
  visual: text("visual").notNull(),
  badge: text("badge"),
  imageUrl: text("image_url"),
  companyId: integer("company_id").references(() => companiesTable.id, { onDelete: "set null" }),
  minimumQuantity: integer("minimum_quantity").notNull().default(1),
  isActive: integer("is_active").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const discountCodesTable = pgTable("discount_codes", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  percentage: numeric("percentage", { precision: 5, scale: 2 }).notNull(),
  maxDiscount: numeric("max_discount", { precision: 10, scale: 2 }),
  startsAt: timestamp("starts_at"),
  expiresAt: timestamp("expires_at"),
  isActive: integer("is_active").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const advertisementsTable = pgTable("advertisements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  imageUrl: text("image_url").notNull(),
  linkUrl: text("link_url"),
  isActive: integer("is_active").notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const appSettingsTable = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const serviceRequestsTable = pgTable("service_requests", {
  id: serial("id").primaryKey(),
  contactName: text("contact_name"),
  preferredContact: text("preferred_contact"),
  contactValue: text("contact_value"),
  companyName: text("company_name"),
  tradeName: text("trade_name"),
  unifiedNationalNumber: text("unified_national_number"),
  commercialRegisterNumber: text("commercial_register_number"),
  entityType: text("entity_type"),
  businessActivity: text("business_activity"),
  city: text("city"),
  nationalAddress: text("national_address"),
  employeeCount: integer("employee_count"),
  email: text("email"),
  phone: text("phone"),
  requestedService: text("requested_service").notNull(),
  serviceDetails: text("service_details").notNull().default(""),
  website: text("website").notNull().default(""),
  status: text("status").notNull().default("new"),
  notificationStatus: text("notification_status").notNull().default("pending"),
  notificationError: text("notification_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("service_requests_created_at_idx").on(table.createdAt),
  index("service_requests_status_idx").on(table.status),
]);

export const analyticsEventsTable = pgTable("analytics_events", {
  id: serial("id").primaryKey(),
  event: text("event").notNull(),
  visitorId: text("visitor_id").notNull(),
  sessionId: text("session_id").notNull(),
  path: text("path").notNull(),
  referrer: text("referrer"),
  source: text("source").notNull().default("مباشر"),
  device: text("device").notNull().default("سطح المكتب"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("analytics_events_created_at_idx").on(table.createdAt),
  index("analytics_events_visitor_id_idx").on(table.visitorId),
  index("analytics_events_event_idx").on(table.event),
]);

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerCity: text("customer_city").notNull().default(""),
  customerAddress: text("customer_address").notNull().default(""),
  deliveryLatitude: numeric("delivery_latitude", { precision: 10, scale: 7 }),
  deliveryLongitude: numeric("delivery_longitude", { precision: 10, scale: 7 }),
  fulfillmentMethod: text("fulfillment_method").notNull().default("delivery"),
  deliveryDate: date("delivery_date", { mode: "string" }),
  deliveryPeriod: text("delivery_period"),
  checkoutKey: text("checkout_key").unique(),
  referralCode: text("referral_code"),
  referrerEmail: text("referrer_email"),
  subtotal: numeric("subtotal", { precision: 10, scale: 2 }),
  discountCode: text("discount_code"),
  discountPercentage: numeric("discount_percentage", { precision: 5, scale: 2 }),
  discountAmount: numeric("discount_amount", { precision: 10, scale: 2 }).notNull().default("0"),
  totalCartons: integer("total_cartons").notNull().default(0),
  deliveryFee: numeric("delivery_fee", { precision: 10, scale: 2 }).notNull().default("0"),
  paymentMethod: text("payment_method").notNull().default("online"),
  walletAmountMinor: integer("wallet_amount_minor").notNull().default(0),
  cashOnDeliveryFee: numeric("cash_on_delivery_fee", { precision: 10, scale: 2 }).notNull().default("0"),
  total: numeric("total", { precision: 10, scale: 2 }).notNull(),
  status: text("status").notNull().default("جديد"),
  paymentId: text("payment_id"),
  paymentInvoiceId: text("payment_invoice_id").unique(),
  paymentInvoiceUrl: text("payment_invoice_url"),
  paymentExpectedMinor: integer("payment_expected_minor").notNull().default(0),
  paymentAttemptStatus: text("payment_attempt_status").notNull().default("none"),
  paymentAttemptToken: text("payment_attempt_token"),
  paymentAttemptStartedAt: timestamp("payment_attempt_started_at", { withTimezone: true }),
  paymentAttemptExpiresAt: timestamp("payment_attempt_expires_at", { withTimezone: true }),
  paymentStatus: text("payment_status").notNull().default("غير مدفوع"),
  invoiceEmailSendingAt: timestamp("invoice_email_sending_at"),
  invoiceEmailSentAt: timestamp("invoice_email_sent_at"),
  invoiceEmailAttempts: integer("invoice_email_attempts").notNull().default(0),
  invoiceEmailLastError: text("invoice_email_last_error"),
  invoiceEmailLastAttemptAt: timestamp("invoice_email_last_attempt_at", { withTimezone: true }),
  invoiceEmailNextAttemptAt: timestamp("invoice_email_next_attempt_at", { withTimezone: true }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const walletsTable = pgTable("wallets", {
  id: serial("id").primaryKey(),
  customerEmail: text("customer_email").notNull().unique(),
  balanceMinor: integer("balance_minor").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const walletTransactionsTable = pgTable("wallet_transactions", {
  id: serial("id").primaryKey(),
  walletId: integer("wallet_id").notNull().references(() => walletsTable.id),
  kind: text("kind").notNull(),
  amountMinor: integer("amount_minor").notNull(),
  balanceAfterMinor: integer("balance_after_minor").notNull(),
  reference: text("reference").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const walletTopupsTable = pgTable("wallet_topups", {
  id: serial("id").primaryKey(),
  customerEmail: text("customer_email").notNull(),
  amountMinor: integer("amount_minor").notNull(),
  status: text("status").notNull().default("pending"),
  paymentId: text("payment_id").unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const referralRewardsTable = pgTable("referral_rewards", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().unique(),
  referrerEmail: text("referrer_email").notNull(),
  referredEmail: text("referred_email").notNull().unique(),
  amountMinor: integer("amount_minor").notNull().default(1000),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const customerFirstOrdersTable = pgTable("customer_first_orders", {
  id: serial("id").primaryKey(),
  customerEmail: text("customer_email").notNull().unique(),
  orderId: integer("order_id").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const customerProfilesTable = pgTable("customer_profiles", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  phone: text("phone").notNull().default(""),
  marketingConsent: integer("marketing_consent").notNull().default(0),
  city: text("city").notNull().default(""),
  address: text("address").notNull().default(""),
  deliveryLatitude: numeric("delivery_latitude", { precision: 10, scale: 7 }),
  deliveryLongitude: numeric("delivery_longitude", { precision: 10, scale: 7 }),
  referralCode: text("referral_code").unique(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const customerOtpsTable = pgTable("customer_otps", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  codeHash: text("code_hash").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const orderItemsTable = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull(),
  productId: integer("product_id").notNull(),
  quantity: integer("quantity").notNull(),
  unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
});

export const insertProductSchema = createInsertSchema(productsTable).omit({ id: true, createdAt: true });
export const insertCompanySchema = createInsertSchema(companiesTable).omit({ id: true, createdAt: true });
export const insertDiscountCodeSchema = createInsertSchema(discountCodesTable).omit({ id: true, createdAt: true });
export const insertAdvertisementSchema = createInsertSchema(advertisementsTable).omit({ id: true, createdAt: true });
export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true });
export type Company = typeof companiesTable.$inferSelect;
export type Product = typeof productsTable.$inferSelect;
export type DiscountCode = typeof discountCodesTable.$inferSelect;
export type Advertisement = typeof advertisementsTable.$inferSelect;
export type Order = typeof ordersTable.$inferSelect;
export type OrderItem = typeof orderItemsTable.$inferSelect;
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type InsertDiscountCode = z.infer<typeof insertDiscountCodeSchema>;
