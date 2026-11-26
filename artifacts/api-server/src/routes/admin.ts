import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import crypto from "node:crypto";
import { and, desc, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { advertisementsTable, analyticsEventsTable, appSettingsTable, companiesTable, customerFirstOrdersTable, customerOtpsTable, customerProfilesTable, discountCodesTable, orderItemsTable, ordersTable, productsTable, referralRewardsTable, walletsTable, walletTransactionsTable, walletTopupsTable } from "@workspace/db/schema";
import { paidOrderCancellationError, remainingPaymentMinor } from "../payment-lifecycle.ts";
import { bindPaymentInvoice, cancelUnpaidOrderAndRefund, claimPaymentAttempt, confirmPaymentInvoice, createOrderWithWalletDebit, expirePaymentAttempt, rejectPaymentAttempt, type PaymentTransaction } from "../payment-operations.ts";
import { calculateOrderPricing, orderPricingStorageValues, type PaymentMethod } from "../order-pricing.js";
import { deliverInvoiceOnce, nextInvoiceRetryAt } from "../invoice-delivery.js";
import { invoiceTaxRows } from "../invoice-template.js";
import { createInvoicePdf } from "../invoice-pdf.js";
import { GetStoreProductParams, GetAdminOrderDetailsParams, GetAdminCustomerDetailsParams } from "@workspace/api-zod";

const router: IRouter = Router();
const ADMIN_COOKIE = "ghayth_admin";
const CUSTOMER_COOKIE = "ghayth_customer";
const sessionSecret = process.env.SESSION_SECRET ?? "development-session-secret";
const sessionLifetimeSeconds = 60 * 60 * 12;

function analyticsDevice(userAgent: string) {
  if (/tablet|ipad/i.test(userAgent)) return "جهاز لوحي";
  if (/mobile|android|iphone/i.test(userAgent)) return "جوال";
  return "سطح المكتب";
}

router.post("/analytics/events", async (req, res) => {
  const userAgent = req.get("user-agent") ?? "";
  if (/bot|crawler|spider|headless|preview/i.test(userAgent)) {
    res.status(204).end();
    return;
  }
  const event = req.body?.event === "page_view" ? "page_view" : "";
  const visitorId = typeof req.body?.visitorId === "string" ? req.body.visitorId.trim() : "";
  const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId.trim() : "";
  const path = typeof req.body?.path === "string" ? req.body.path.trim().slice(0, 300) : "";
  if (!event || !/^[a-zA-Z0-9-]{16,80}$/.test(visitorId) || !/^[a-zA-Z0-9-]{16,80}$/.test(sessionId) || !path.startsWith("/") || path.startsWith("/admin")) {
    res.status(400).json({ error: "بيانات الزيارة غير صالحة" });
    return;
  }
  const referrer = typeof req.body?.referrer === "string" ? req.body.referrer.trim().slice(0, 500) : "";
  const requestedSource = typeof req.body?.source === "string" ? req.body.source.trim().slice(0, 120) : "";
  let source = requestedSource || "مباشر";
  if (!requestedSource && referrer) {
    try {
      source = new URL(referrer).hostname.replace(/^www\./, "") || "مباشر";
    } catch {
      source = "مباشر";
    }
  }
  await db.insert(analyticsEventsTable).values({
    event,
    visitorId,
    sessionId,
    path,
    referrer: referrer || null,
    source,
    device: analyticsDevice(userAgent),
  });
  res.status(204).end();
});
const DEFAULT_WHATSAPP_NUMBER = "0559187638";

async function getWhatsappNumber() {
  const [setting] = await db.select().from(appSettingsTable).where(eq(appSettingsTable.key, "whatsapp_number")).limit(1);
  return setting?.value ?? DEFAULT_WHATSAPP_NUMBER;
}

async function getInstagramUrl() {
  const [setting] = await db.select().from(appSettingsTable).where(eq(appSettingsTable.key, "instagram_url")).limit(1);
  return setting?.value ?? "";
}

type ProductPayload = {
  name?: string;
  detail?: string;
  price?: number;
  deliveryFee?: number;
  category?: string;
  catalog?: "regular" | "wholesale";
  visual?: "bottle" | "jar" | "gift";
  badge?: string | null;
  imageUrl?: string | null;
  companyId?: number | null;
  minimumQuantity?: number;
  isActive?: number;
};

type CompanyPayload = {
  name?: string;
  logoUrl?: string | null;
  isActive?: number;
  sortOrder?: number;
};

type AdvertisementPayload = {
  title?: string;
  description?: string;
  imageUrl?: string;
  linkUrl?: string | null;
  isActive?: number;
  sortOrder?: number;
};

function parseAdvertisementPayload(value: unknown, partial = false): AdvertisementPayload | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  const result: AdvertisementPayload = {};
  for (const key of ["title", "imageUrl"] as const) {
    if (input[key] !== undefined && typeof input[key] === "string" && input[key].trim()) result[key] = input[key].trim();
    else if (!partial) return null;
  }
  if (input.description !== undefined) result.description = typeof input.description === "string" ? input.description.trim() : "";
  if (input.linkUrl !== undefined) result.linkUrl = typeof input.linkUrl === "string" ? input.linkUrl.trim() || null : null;
  if (input.isActive !== undefined) {
    const active = Number(input.isActive);
    if (active !== 0 && active !== 1) return null;
    result.isActive = active;
  }
  if (input.sortOrder !== undefined) {
    const order = Number(input.sortOrder);
    if (!Number.isInteger(order) || order < 0) return null;
    result.sortOrder = order;
  }
  return Object.keys(result).length ? result : null;
}

function serializeAdvertisement(advertisement: typeof advertisementsTable.$inferSelect) {
  return { ...advertisement, isActive: Boolean(advertisement.isActive) };
}

type DiscountCodePayload = {
  code?: string;
  percentage?: number;
  maxDiscount?: number | null;
  startsAt?: Date | null;
  expiresAt?: Date | null;
  isActive?: number;
};

function normalizeDiscountCode(value: unknown) {
  return typeof value === "string" ? value.trim().toUpperCase().replace(/\s+/g, "") : "";
}

function parseOptionalDate(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function parseDiscountCodePayload(value: unknown, partial = false): DiscountCodePayload | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  const result: DiscountCodePayload = {};
  if (input.code !== undefined) {
    const code = normalizeDiscountCode(input.code);
    if (code.length < 2 || code.length > 40) return null;
    result.code = code;
  } else if (!partial) return null;
  if (input.percentage !== undefined) {
    const percentage = Number(input.percentage);
    if (!Number.isFinite(percentage) || percentage <= 0 || percentage > 100) return null;
    result.percentage = percentage;
  } else if (!partial) return null;
  if (input.maxDiscount !== undefined) {
    if (input.maxDiscount === null || input.maxDiscount === "") {
      result.maxDiscount = null;
    } else {
      const maxDiscount = Number(input.maxDiscount);
      if (!Number.isFinite(maxDiscount) || maxDiscount <= 0) return null;
      result.maxDiscount = maxDiscount;
    }
  }
  for (const key of ["startsAt", "expiresAt"] as const) {
    if (input[key] !== undefined) {
      const date = parseOptionalDate(input[key]);
      if (date === undefined) return null;
      result[key] = date;
    }
  }
  if (input.isActive !== undefined) {
    const isActive = Number(input.isActive);
    if (isActive !== 0 && isActive !== 1) return null;
    result.isActive = isActive;
  }
  return Object.keys(result).length > 0 ? result : null;
}

function serializeDiscountCode(discount: typeof discountCodesTable.$inferSelect) {
  return {
    ...discount,
    percentage: Number(discount.percentage),
    maxDiscount: discount.maxDiscount === null ? null : Number(discount.maxDiscount),
    isActive: Boolean(discount.isActive),
  };
}

function serializeOrder(order: typeof ordersTable.$inferSelect) {
  const {
    invoiceEmailAttempts: _invoiceEmailAttempts,
    invoiceEmailLastError: _invoiceEmailLastError,
    invoiceEmailLastAttemptAt: _invoiceEmailLastAttemptAt,
    invoiceEmailNextAttemptAt: _invoiceEmailNextAttemptAt,
    ...publicOrder
  } = order;
  return {
    ...publicOrder,
    subtotal: Number(order.subtotal ?? order.total),
    discountPercentage: order.discountPercentage === null ? null : Number(order.discountPercentage),
    discountAmount: Number(order.discountAmount ?? 0),
    totalCartons: Number(order.totalCartons ?? 0),
    deliveryFee: Number(order.deliveryFee ?? 0),
    deliveryLatitude: order.deliveryLatitude === null ? null : Number(order.deliveryLatitude),
    deliveryLongitude: order.deliveryLongitude === null ? null : Number(order.deliveryLongitude),
    cashOnDeliveryFee: Number(order.cashOnDeliveryFee ?? 0),
    walletAmount: Number(order.walletAmountMinor ?? 0) / 100,
    total: Number(order.total),
  };
}

async function orderDetails(order: typeof ordersTable.$inferSelect) {
  const [items, customers] = await Promise.all([
    db.select({
      productId: orderItemsTable.productId,
      quantity: orderItemsTable.quantity,
      unitPrice: orderItemsTable.unitPrice,
      productName: productsTable.name,
    }).from(orderItemsTable)
      .innerJoin(productsTable, eq(orderItemsTable.productId, productsTable.id))
      .where(eq(orderItemsTable.orderId, order.id)),
    db.select({ id: customerProfilesTable.id }).from(customerProfilesTable)
      .where(eq(customerProfilesTable.email, order.customerEmail)).limit(1),
  ]);
  return {
    ...serializeOrder(order),
    customerId: customers[0]?.id ?? null,
    items,
    invoiceDelivery: {
      status: order.invoiceEmailSentAt ? "أُرسلت" : order.invoiceEmailSendingAt ? "جارٍ الإرسال" : order.invoiceEmailLastError ? "تعذر الإرسال" : "بانتظار الإرسال",
      sentAt: order.invoiceEmailSentAt,
      attempts: order.invoiceEmailAttempts,
      lastError: order.invoiceEmailLastError,
      lastAttemptAt: order.invoiceEmailLastAttemptAt,
      nextAttemptAt: order.invoiceEmailNextAttemptAt,
    },
  };
}

async function getOrderNotificationEmail() {
  const [setting] = await db.select({ value: appSettingsTable.value })
    .from(appSettingsTable).where(eq(appSettingsTable.key, "order_notification_email")).limit(1);
  return setting?.value ?? "";
}

async function getOrCreateWallet(email: string) {
  const [wallet] = await db.insert(walletsTable).values({ customerEmail: email }).onConflictDoUpdate({
    target: walletsTable.customerEmail,
    set: { updatedAt: new Date() },
  }).returning();
  return wallet;
}

async function creditWalletTopup(topupId: number, invoiceId: string) {
  return db.transaction(async (tx) => {
    const [topup] = await tx.select().from(walletTopupsTable).where(eq(walletTopupsTable.id, topupId)).limit(1);
    if (!topup || topup.paymentId !== invoiceId) throw new Error("عملية الشحن غير موجودة");
    if (topup.status === "paid") return true;
    const [claimed] = await tx.update(walletTopupsTable).set({ status: "crediting" }).where(and(
      eq(walletTopupsTable.id, topup.id),
      eq(walletTopupsTable.status, "pending"),
    )).returning();
    if (!claimed) return false;
    const [wallet] = await tx.insert(walletsTable).values({ customerEmail: topup.customerEmail }).onConflictDoUpdate({
      target: walletsTable.customerEmail,
      set: { updatedAt: new Date() },
    }).returning();
    const [credited] = await tx.update(walletsTable).set({
      balanceMinor: sql`${walletsTable.balanceMinor} + ${topup.amountMinor}`,
      updatedAt: new Date(),
    }).where(eq(walletsTable.id, wallet.id)).returning();
    await tx.insert(walletTransactionsTable).values({
      walletId: wallet.id,
      kind: "topup",
      amountMinor: topup.amountMinor,
      balanceAfterMinor: credited.balanceMinor,
      reference: `topup:${topup.id}`,
    }).onConflictDoNothing({ target: walletTransactionsTable.reference });
    await tx.update(walletTopupsTable).set({ status: "paid" }).where(eq(walletTopupsTable.id, topup.id));
    return true;
  });
}

async function ensureReferralCode(email: string) {
  const [current] = await db.select().from(customerProfilesTable).where(eq(customerProfilesTable.email, email)).limit(1);
  if (current?.referralCode) return current.referralCode;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const referralCode = `GH${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    try {
      const [created] = await db.insert(customerProfilesTable).values({ email, referralCode }).onConflictDoNothing({
        target: customerProfilesTable.email,
      }).returning();
      if (created?.referralCode) return created.referralCode;
      const [updated] = await db.update(customerProfilesTable).set({ referralCode, updatedAt: new Date() }).where(and(
        eq(customerProfilesTable.email, email),
        isNull(customerProfilesTable.referralCode),
      )).returning();
      if (updated?.referralCode) return updated.referralCode;
      const [existing] = await db.select().from(customerProfilesTable).where(eq(customerProfilesTable.email, email)).limit(1);
      if (existing?.referralCode) return existing.referralCode;
    } catch (cause) {
      if (attempt === 4) throw cause;
    }
  }
  throw new Error("تعذر إنشاء كود الإحالة");
}

type DbTransaction = PaymentTransaction;

async function awardReferralForOrderTx(tx: DbTransaction, orderId: number) {
    const [order] = await tx.select().from(ordersTable).where(eq(ordersTable.id, orderId)).limit(1);
    if (!order?.referrerEmail || !order.referralCode) return false;
    const eligible = order.paymentStatus === "مدفوع" || (order.paymentMethod === "cash_on_delivery" && order.status === "مكتمل");
    if (!eligible || order.referrerEmail === order.customerEmail) return false;
    const [reward] = await tx.insert(referralRewardsTable).values({
      orderId: order.id,
      referrerEmail: order.referrerEmail,
      referredEmail: order.customerEmail,
      amountMinor: 1000,
    }).onConflictDoNothing().returning();
    if (!reward) return false;
    const [wallet] = await tx.insert(walletsTable).values({ customerEmail: order.referrerEmail }).onConflictDoUpdate({
      target: walletsTable.customerEmail,
      set: { updatedAt: new Date() },
    }).returning();
    const [credited] = await tx.update(walletsTable).set({
      balanceMinor: sql`${walletsTable.balanceMinor} + 1000`,
      updatedAt: new Date(),
    }).where(eq(walletsTable.id, wallet.id)).returning();
    await tx.insert(walletTransactionsTable).values({
      walletId: wallet.id,
      kind: "referral",
      amountMinor: 1000,
      balanceAfterMinor: credited.balanceMinor,
      reference: `referral:order:${order.id}`,
    });
    return true;
}

async function awardReferralForOrder(orderId: number) {
  return db.transaction(async (tx) => {
    return awardReferralForOrderTx(tx, orderId);
  });
}

async function expireCreatingOrderAndRefund(order: typeof ordersTable.$inferSelect) {
  if (!order.paymentAttemptToken || !order.paymentAttemptExpiresAt) return null;
  return expirePaymentAttempt(order.id, order.paymentAttemptToken);
}

async function rejectCreatingOrderAndRefund(orderId: number, attemptToken: string) {
  return rejectPaymentAttempt(orderId, attemptToken);
}

async function confirmPaidInvoiceOrder(order: typeof ordersTable.$inferSelect, invoiceId: string, paymentId: string) {
  const confirmed = await confirmPaymentInvoice(order.id, invoiceId, paymentId, (tx) => awardReferralForOrderTx(tx, order.id));
  if (confirmed) await deliverOrderInvoiceEmail(order.id);
  return confirmed;
}

async function reconcileExpiredPaymentAttempts(customerEmail: string) {
  if (!process.env.MOYASAR_SECRET_KEY) return;
  const expiredOrders = await db.select().from(ordersTable).where(and(
    eq(ordersTable.customerEmail, customerEmail),
    eq(ordersTable.paymentStatus, "غير مدفوع"),
    sql`${ordersTable.paymentAttemptStatus} in ('creating', 'pending')`,
    sql`${ordersTable.paymentAttemptExpiresAt} is not null and ${ordersTable.paymentAttemptExpiresAt} < now() - interval '1 minute'`,
  ));
  const authorization = `Basic ${Buffer.from(`${process.env.MOYASAR_SECRET_KEY}:`).toString("base64")}`;
  for (const order of expiredOrders) {
    if (order.paymentAttemptStatus === "creating" || !order.paymentInvoiceId) {
      await expireCreatingOrderAndRefund(order);
      continue;
    }
    const response = await fetch(`https://api.moyasar.com/v1/invoices/${encodeURIComponent(order.paymentInvoiceId)}`, {
      headers: { Authorization: authorization },
    }).catch(() => null);
    if (!response?.ok) continue;
    let invoice = await response.json() as { status?: string; amount?: number; currency?: string; payments?: Array<{ id?: string; status?: string }> };
    if (invoice.status === "paid" && invoice.amount === order.paymentExpectedMinor && invoice.currency === "SAR") {
      const paymentId = invoice.payments?.find((payment) => payment.status === "paid")?.id ?? order.paymentInvoiceId;
      await confirmPaidInvoiceOrder(order, order.paymentInvoiceId, paymentId);
      continue;
    }
    if (invoice.status === "initiated") {
      const cancellation = await fetch(`https://api.moyasar.com/v1/invoices/${encodeURIComponent(order.paymentInvoiceId)}/cancel`, {
        method: "PUT",
        headers: { Authorization: authorization },
      }).catch(() => null);
      if (!cancellation?.ok) continue;
      invoice = await cancellation.json() as typeof invoice;
    }
    if (["expired", "canceled", "failed", "voided"].includes(invoice.status ?? "")) {
      await cancelUnpaidOrderAndRefund(order.id);
    }
  }
}

function parseProductPayload(value: unknown, partial = false): ProductPayload | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  const result: ProductPayload = {};
  const textFields = ["name", "detail", "category"] as const;
  for (const key of textFields) {
    if (input[key] !== undefined) {
      if (typeof input[key] !== "string" || input[key].trim().length < 2) return null;
      result[key] = input[key].trim();
    } else if (!partial) return null;
  }
  if (input.catalog !== undefined) {
    if (input.catalog !== "regular" && input.catalog !== "wholesale") return null;
    result.catalog = input.catalog;
  } else if (!partial) {
    result.catalog = "regular";
  }
  if (input.price !== undefined) {
    const price = Number(input.price);
    if (!Number.isFinite(price) || price < 0) return null;
    result.price = price;
  } else if (!partial) return null;
  if (input.deliveryFee !== undefined) {
    const deliveryFee = Number(input.deliveryFee);
    if (!Number.isFinite(deliveryFee) || deliveryFee < 0 || deliveryFee > 100000) return null;
    result.deliveryFee = deliveryFee;
  } else if (!partial) {
    result.deliveryFee = 0;
  }
  if (input.visual !== undefined) {
    if (input.visual !== "bottle" && input.visual !== "jar" && input.visual !== "gift") return null;
    result.visual = input.visual;
  } else if (!partial) return null;
  for (const key of ["badge", "imageUrl"] as const) {
    if (input[key] !== undefined) result[key] = typeof input[key] === "string" ? input[key].trim() || null : null;
  }
  if (input.companyId !== undefined) {
    if (input.companyId === null || input.companyId === "") {
      result.companyId = null;
    } else {
      const companyId = Number(input.companyId);
      if (!Number.isInteger(companyId) || companyId < 1) return null;
      result.companyId = companyId;
    }
  }
  if (input.minimumQuantity !== undefined) {
    const minimumQuantity = Number(input.minimumQuantity);
    if (!Number.isInteger(minimumQuantity) || minimumQuantity < 1 || minimumQuantity > 1000) return null;
    result.minimumQuantity = minimumQuantity;
  } else if (!partial) {
    result.minimumQuantity = 1;
  }
  if (input.isActive !== undefined) {
    const isActive = Number(input.isActive);
    if (isActive !== 0 && isActive !== 1) return null;
    result.isActive = isActive;
  }
  return Object.keys(result).length > 0 ? result : null;
}

function parseCompanyPayload(value: unknown, partial = false): CompanyPayload | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  const result: CompanyPayload = {};
  if (input.name !== undefined) {
    if (typeof input.name !== "string" || input.name.trim().length < 2) return null;
    result.name = input.name.trim();
  } else if (!partial) {
    return null;
  }
  if (input.logoUrl !== undefined) {
    result.logoUrl = typeof input.logoUrl === "string" ? input.logoUrl.trim() || null : null;
  }
  if (input.isActive !== undefined) {
    const isActive = Number(input.isActive);
    if (isActive !== 0 && isActive !== 1) return null;
    result.isActive = isActive;
  }
  if (input.sortOrder !== undefined) {
    const sortOrder = Number(input.sortOrder);
    if (!Number.isInteger(sortOrder) || sortOrder < 0) return null;
    result.sortOrder = sortOrder;
  }
  return Object.keys(result).length > 0 ? result : null;
}

function parseStatus(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const status = (value as Record<string, unknown>).status;
  return ["بانتظار الدفع", "جديد", "قيد التجهيز", "تم الشحن", "مكتمل", "ملغي"].includes(String(status)) ? String(status) : null;
}

function sign(value: string) {
  return crypto.createHmac("sha256", sessionSecret).update(value).digest("hex");
}

function issueSession(res: Response) {
  const value = `admin-${Date.now() + sessionLifetimeSeconds * 1000}`;
  const token = `${value}.${sign(value)}`;
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${ADMIN_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${sessionLifetimeSeconds}${secure}`);
}

function hasSession(req: Request) {
  const header = req.headers.cookie ?? "";
  const match = header.match(new RegExp(`(?:^|;\\s*)${ADMIN_COOKIE}=([^;]+)`));
  if (!match) return false;
  const [value, signature] = match[1].split(".");
  if (!value || !signature) return false;
  const expiresAt = Number(value.replace("admin-", ""));
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  const expected = sign(value);
  return signature.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!hasSession(req)) {
    res.status(401).json({ error: "غير مصرح" });
    return;
  }
  next();
}

function customerSessionEmail(req: Request) {
  const header = req.headers.cookie ?? "";
  const match = header.match(new RegExp(`(?:^|;\\s*)${CUSTOMER_COOKIE}=([^;]+)`));
  if (!match) return null;
  const [value, signature] = match[1].split(".");
  const expected = value ? sign(value) : "";
  if (!value || !signature || signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const session = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as { email?: string; expiresAt?: number };
    return typeof session.email === "string" && typeof session.expiresAt === "number" && session.expiresAt > Date.now() ? session.email : null;
  } catch {
    return null;
  }
}

function requireCustomer(req: Request, res: Response, next: NextFunction) {
  if (!customerSessionEmail(req)) {
    res.status(401).json({ error: "يجب تسجيل الدخول أولاً" });
    return;
  }
  next();
}

function issueCustomerSession(res: Response, email: string) {
  const value = Buffer.from(JSON.stringify({ email, expiresAt: Date.now() + sessionLifetimeSeconds * 1000 })).toString("base64url");
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${CUSTOMER_COOKIE}=${value}.${sign(value)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${sessionLifetimeSeconds}${secure}`);
}

async function sendOtpEmail(email: string, code: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("Resend API key missing");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.RESEND_FROM_EMAIL ?? "no-reply@ghaith01.com",
      to: [email],
      subject: "رمز الدخول إلى غيث",
      html: `<div dir="rtl"><h2>رمز الدخول إلى غيث</h2><p>رمز التحقق الخاص بك هو:</p><strong style="font-size:28px;letter-spacing:6px">${code}</strong><p>ينتهي الرمز خلال 10 دقائق.</p></div>`,
    }),
  });
  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Resend rejected the email (${response.status}): ${errorBody.slice(0, 800)}`);
  }
}

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function emailPrice(value: number | string | null | undefined) {
  return `${Number(value ?? 0).toLocaleString("ar-SA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ر.س`;
}

async function sendOrderInvoiceEmail(orderId: number, ignoreRetrySchedule = false) {
  return deliverInvoiceOnce(orderId, {
    async claim(id, startedAt, staleBefore) {
      const [order] = await db.update(ordersTable)
        .set({
          invoiceEmailSendingAt: startedAt,
          invoiceEmailAttempts: sql`${ordersTable.invoiceEmailAttempts} + 1`,
          invoiceEmailLastAttemptAt: startedAt,
          invoiceEmailNextAttemptAt: null,
        })
        .where(and(
          eq(ordersTable.id, id),
          sql`${ordersTable.invoiceEmailSentAt} is null`,
          or(
            sql`${ordersTable.invoiceEmailSendingAt} is null`,
            lt(ordersTable.invoiceEmailSendingAt, staleBefore),
          ),
          ignoreRetrySchedule
            ? sql`true`
            : sql`(${ordersTable.invoiceEmailNextAttemptAt} is null or ${ordersTable.invoiceEmailNextAttemptAt} <= now())`,
        ))
        .returning();
      return order ?? null;
    },
    async markSent(id, _order, startedAt) {
      await db.update(ordersTable)
        .set({
          invoiceEmailSentAt: new Date(),
          invoiceEmailSendingAt: null,
          invoiceEmailLastError: null,
          invoiceEmailNextAttemptAt: null,
        })
        .where(and(eq(ordersTable.id, id), eq(ordersTable.invoiceEmailSendingAt, startedAt)));
    },
    async release(id, order, startedAt, safeError) {
      await db.update(ordersTable)
        .set({
          invoiceEmailSendingAt: null,
          invoiceEmailLastError: safeError,
          invoiceEmailNextAttemptAt: nextInvoiceRetryAt(order.invoiceEmailAttempts, startedAt),
        })
        .where(and(eq(ordersTable.id, id), eq(ordersTable.invoiceEmailSendingAt, startedAt)));
    },
  }, async (order, idempotencyKey) => {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) throw new Error("Resend API key missing");
    const items = await db.select({
      productName: productsTable.name,
      quantity: orderItemsTable.quantity,
      unitPrice: orderItemsTable.unitPrice,
    }).from(orderItemsTable)
      .innerJoin(productsTable, eq(orderItemsTable.productId, productsTable.id))
      .where(eq(orderItemsTable.orderId, order.id));
    const itemRows = items.map((item) => `
      <tr>
        <td style="padding:12px;border-bottom:1px solid #e7e1d7">${escapeHtml(item.productName)}</td>
        <td style="padding:12px;border-bottom:1px solid #e7e1d7;text-align:center">${item.quantity}</td>
        <td style="padding:12px;border-bottom:1px solid #e7e1d7;white-space:nowrap">${emailPrice(Number(item.unitPrice) * item.quantity)}</td>
      </tr>`).join("");
    const paymentMethod = order.paymentMethod === "wallet"
      ? order.walletAmountMinor < Math.round(Number(order.total) * 100) ? "رصيد المحفظة + دفع إلكتروني" : "رصيد المحفظة"
      : order.paymentMethod === "cash_on_delivery" ? "الدفع عند الاستلام" : "دفع إلكتروني";
    const discountRow = order.discountCode && Number(order.discountAmount) > 0
      ? `<tr><td style="padding:6px">خصم كود ${escapeHtml(order.discountCode)}</td><td style="padding:6px;text-align:left;color:#167343">-${emailPrice(order.discountAmount)}</td></tr>`
      : "";
    const codRow = Number(order.cashOnDeliveryFee) > 0
      ? `<tr><td style="padding:6px">رسوم الدفع عند الاستلام</td><td style="padding:6px;text-align:left">${emailPrice(order.cashOnDeliveryFee)}</td></tr>`
      : "";
    const taxRows = invoiceTaxRows(Number(order.total), emailPrice);
    const notificationEmail = await getOrderNotificationEmail();
    const pdf = await createInvoicePdf({
      id: order.id,
      createdAt: order.createdAt,
      customerName: order.customerName,
      items: items.map((item) => ({
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
      })),
      subtotal: Number(order.subtotal ?? order.total),
      discountAmount: Number(order.discountAmount ?? 0),
      discountCode: order.discountCode,
      deliveryFee: Number(order.deliveryFee ?? 0),
      cashOnDeliveryFee: Number(order.cashOnDeliveryFee ?? 0),
      total: Number(order.total),
      paymentMethod,
      paymentStatus: order.paymentStatus,
    });
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL ?? "no-reply@ghaith01.com",
        to: [order.customerEmail],
        ...(notificationEmail && notificationEmail !== order.customerEmail ? { bcc: [notificationEmail] } : {}),
        subject: `فاتورة طلب غيث رقم #${order.id}`,
        attachments: [{ filename: `ghayth-invoice-${order.id}.pdf`, content: pdf.toString("base64") }],
        html: `<div dir="rtl" style="margin:0;background:#f7f5f0;padding:28px;font-family:Arial,sans-serif;color:#10233a">
          <div style="max-width:680px;margin:auto;background:#fff;border-radius:22px;overflow:hidden;border:1px solid #e7e1d7">
            <div style="background:#10233a;color:#fff;padding:28px">
              <div style="color:#d4ad62;font-size:13px;font-weight:700">GHAYTH · غيث</div>
              <h1 style="margin:10px 0 4px;font-size:26px">فاتورة مبيعات</h1>
              <div style="color:#c8d0d9;font-size:13px">طلب رقم #${order.id} · ${new Date(order.createdAt).toLocaleDateString("ar-SA-u-ca-gregory")}</div>
            </div>
            <div style="padding:26px">
              <p style="margin:0 0 6px">مرحبًا ${escapeHtml(order.customerName)}،</p>
              <p style="margin:0 0 24px;color:#667180;line-height:1.8">شكرًا لطلبك من غيث. فاتورتك مرفقة بصيغة PDF، وتجد تفاصيلها أدناه أيضًا.</p>
              <table style="width:100%;border-collapse:collapse;font-size:13px">
                <thead><tr style="background:#f3f0ea"><th style="padding:12px;text-align:right">المنتج</th><th style="padding:12px">الكمية</th><th style="padding:12px;text-align:right">الإجمالي</th></tr></thead>
                <tbody>${itemRows}</tbody>
              </table>
              <table style="width:100%;margin-top:18px;font-size:13px">
                <tr><td style="padding:6px">المجموع الفرعي</td><td style="padding:6px;text-align:left">${emailPrice(order.subtotal ?? order.total)}</td></tr>
                ${discountRow}
                <tr><td style="padding:6px">رسوم التوصيل</td><td style="padding:6px;text-align:left">${Number(order.deliveryFee) > 0 ? emailPrice(order.deliveryFee) : "مجانًا"}</td></tr>
                ${codRow}
                ${taxRows}
              </table>
              <div style="margin-top:22px;padding:16px;background:#f7f5f0;border-radius:14px;font-size:13px;line-height:1.9">
                <div><strong>طريقة الدفع:</strong> ${paymentMethod}</div>
                <div><strong>حالة الدفع:</strong> ${escapeHtml(order.paymentStatus)}</div>
                <div><strong>الرقم الضريبي:</strong> 314746852900003</div>
              </div>
              <p style="margin:22px 0 0;text-align:center;color:#7a8491;font-size:12px">هذه فاتورة إلكترونية صادرة من منصة غيث لتوصيل المياه.</p>
            </div>
          </div>
        </div>`,
      }),
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Resend rejected invoice email (${response.status}): ${body.slice(0, 800)}`);
    }
  });
}

async function deliverOrderInvoiceEmail(orderId: number) {
  try {
    await sendOrderInvoiceEmail(orderId);
  } catch (error) {
    console.error("Invoice email delivery failed", { orderId, error: error instanceof Error ? error.message : error });
  }
}

async function seedProducts() {
  const existing = await db.select({ id: productsTable.id }).from(productsTable).limit(1);
  if (existing.length > 0) {
    await Promise.all([
      db.update(productsTable).set({ name: "كرتون مياه 330 مل", detail: "40 عبوة · حجم عملي", price: "28", category: "عبوات المياه", visual: "bottle", badge: "الأكثر طلباً" }).where(eq(productsTable.detail, "250 مل · عصرة أولى")),
      db.update(productsTable).set({ name: "كرتون مياه 600 مل", detail: "30 عبوة · للاستخدام اليومي", price: "32", category: "عبوات المياه", visual: "bottle", badge: null }).where(eq(productsTable.detail, "500 مل · عصرة أولى")),
      db.update(productsTable).set({ name: "باقة سقيا 10", detail: "10 كراتين · توصيل مباشر", price: "260", category: "باقات السقيا", visual: "jar", badge: "سقيا" }).where(eq(productsTable.name, "مجموعة العناية الطبيعية")),
      db.update(productsTable).set({ detail: "40 عبوة · حجم عملي", category: "عبوات المياه" }).where(eq(productsTable.name, "كرتون مياه 330 مل")),
      db.update(productsTable).set({ category: "عبوات المياه" }).where(eq(productsTable.name, "كرتون مياه 600 مل")),
      db.update(productsTable).set({ name: "باقة سقيا 10", detail: "10 كراتين · توصيل مباشر", category: "باقات السقيا" }).where(eq(productsTable.name, "سقيا مسجد صغير")),
      db.update(productsTable).set({ name: "باقة سقيا 25", detail: "25 كرتوناً · توصيل مباشر", category: "باقات السقيا" }).where(eq(productsTable.name, "سقيا مسجد متوسطة")),
      db.update(productsTable).set({ isActive: 0 }).where(eq(productsTable.category, "اشتراكات")),
    ]);
    return;
  }
  await db.insert(productsTable).values([
    { name: "كرتون مياه 330 مل", detail: "40 عبوة · حجم عملي", price: "28", category: "عبوات المياه", visual: "bottle", badge: "الأكثر طلباً" },
    { name: "كرتون مياه 600 مل", detail: "30 عبوة · للاستخدام اليومي", price: "32", category: "عبوات المياه", visual: "bottle" },
    { name: "باقة سقيا 10", detail: "10 كراتين · توصيل مباشر", price: "260", category: "باقات السقيا", visual: "jar", badge: "سقيا" },
    { name: "باقة سقيا 25", detail: "25 كرتوناً · توصيل مباشر", price: "620", category: "باقات السقيا", visual: "gift" },
  ]);
}

const defaultCompanyNames = [
  "مياه حلوه",
  "مياه هنا",
  "مياه تانيا",
  "مياه آبار حائل",
  "مياه جود",
  "مياه نوفا",
  "مياه صفا مكة",
  "مياه بيرين",
  "مياه نقي",
  "مياه أوسكا",
  "مياه نجد",
  "مياه أروى",
  "مياه وي",
  "مياه فيو",
  "مياه مايلز",
  "مياه رفا",
  "مياه صحتك",
  "مياه الهدا",
  "مياه سكاي",
  "مياه إيفال",
  "مياه ريست",
  "مياه قطرات",
  "مياه عذب",
  "مياه صحتين",
];

async function seedCompanies() {
  const existing = await db.select({ id: companiesTable.id }).from(companiesTable).limit(1);
  if (existing.length > 0) return;
  await db.insert(companiesTable).values(
    defaultCompanyNames.map((name, index) => ({ name, sortOrder: index + 1 })),
  ).onConflictDoNothing({ target: companiesTable.name });
}

async function isValidCompany(companyId: number | null | undefined) {
  if (companyId === undefined || companyId === null) return true;
  const [company] = await db.select({ id: companiesTable.id }).from(companiesTable).where(eq(companiesTable.id, companyId)).limit(1);
  return Boolean(company);
}

async function prepareOrderPricing(rawItems: unknown, rawDiscountCode?: unknown, rawPaymentMethod: unknown = "online", rawFulfillmentMethod: unknown = "delivery") {
  const paymentMethod: PaymentMethod | null = rawPaymentMethod === "cash_on_delivery" ? "cash_on_delivery" : rawPaymentMethod === "online" ? "online" : null;
  if (!paymentMethod) throw new Error("طريقة الدفع غير صحيحة");
  const fulfillmentMethod = rawFulfillmentMethod === "pickup" ? "pickup" : rawFulfillmentMethod === "delivery" ? "delivery" : null;
  if (!fulfillmentMethod) throw new Error("طريقة استلام الطلب غير صحيحة");
  const items: unknown[] = Array.isArray(rawItems) ? rawItems : [];
  if (items.length === 0) throw new Error("أضف منتجاً واحداً على الأقل");
  const quantities = new Map<number, number>();
  for (const item of items) {
    const input = item && typeof item === "object" ? item as Record<string, unknown> : {};
    const productId = Number(input.productId);
    const quantity = Number(input.quantity);
    if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity < 1) {
      throw new Error("تفاصيل المنتجات غير صحيحة");
    }
    quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
  }
  const parsedItems = [...quantities.entries()].map(([productId, quantity]) => ({ productId, quantity }));
  const ids = parsedItems.map((item) => item.productId);
  const products = await db.select().from(productsTable).where(and(inArray(productsTable.id, ids), eq(productsTable.isActive, 1)));
  if (products.length !== ids.length) throw new Error("أحد المنتجات غير متاح حالياً");
  const productMap = new Map(products.map((product) => [product.id, product]));
  for (const item of parsedItems) {
    const product = productMap.get(item.productId)!;
    if (item.quantity < product.minimumQuantity) {
      throw new Error(`الحد الأدنى لمنتج ${product.name} هو ${product.minimumQuantity}`);
    }
  }
  const subtotal = Math.round(parsedItems.reduce((sum, item) => sum + Number(productMap.get(item.productId)?.price ?? 0) * item.quantity, 0) * 100) / 100;
  const code = normalizeDiscountCode(rawDiscountCode);
  let discountPercentage: number | null = null;
  let discountAmount = 0;
  if (code) {
    const [discount] = await db.select().from(discountCodesTable).where(eq(discountCodesTable.code, code)).limit(1);
    const now = new Date();
    if (!discount || !discount.isActive) throw new Error("كود الخصم غير صحيح أو غير نشط");
    if (discount.startsAt && discount.startsAt > now) throw new Error("كود الخصم لم يبدأ بعد");
    if (discount.expiresAt && discount.expiresAt < now) throw new Error("انتهت صلاحية كود الخصم");
    discountPercentage = Number(discount.percentage);
    const maxDiscount = discount.maxDiscount === null ? null : Number(discount.maxDiscount);
    const calculatedDiscount = Math.round(subtotal * discountPercentage) / 100;
    discountAmount = Math.min(calculatedDiscount, maxDiscount ?? calculatedDiscount);
  }
  const totals = calculateOrderPricing({
    subtotal,
    discountAmount,
    totalCartons: parsedItems.reduce((sum, item) => sum + item.quantity, 0),
    productDeliveryFees: parsedItems.map((item) => Number(productMap.get(item.productId)?.deliveryFee ?? 0)),
    paymentMethod,
    fulfillmentMethod,
  });
  return {
    parsedItems,
    productMap,
    ...totals,
    discountCode: code || null,
    discountPercentage,
  };
}

router.post("/admin/login", async (req, res) => {
  const username = typeof req.body?.username === "string" ? req.body.username : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const configuredUser = process.env.ADMIN_USERNAME ?? "";
  const configuredPassword = process.env.ADMIN_PASSWORD ?? "";
  if (!configuredUser || !configuredPassword || username !== configuredUser || password !== configuredPassword) {
    res.status(401).json({ error: "اسم المستخدم أو كلمة المرور غير صحيحة" });
    return;
  }
  issueSession(res);
  res.json({ authenticated: true });
});

router.get("/admin/session", (req, res) => {
  res.json({ authenticated: hasSession(req) });
});

router.get("/contact-settings", async (_req, res) => {
  const [whatsappNumber, instagramUrl] = await Promise.all([getWhatsappNumber(), getInstagramUrl()]);
  res.json({ whatsappNumber, instagramUrl });
});

router.get("/admin/contact-settings", requireAdmin, async (_req, res) => {
  const [whatsappNumber, instagramUrl, orderNotificationEmail] = await Promise.all([getWhatsappNumber(), getInstagramUrl(), getOrderNotificationEmail()]);
  res.json({ whatsappNumber, instagramUrl, orderNotificationEmail });
});

router.patch("/admin/contact-settings", requireAdmin, async (req, res) => {
  const whatsappNumber = typeof req.body?.whatsappNumber === "string"
    ? req.body.whatsappNumber.replace(/[^\d+]/g, "")
    : "";
  if (!/^(?:\+?966|0)?5\d{8}$/.test(whatsappNumber)) {
    res.status(400).json({ error: "أدخل رقم واتساب سعوديًا صحيحًا" });
    return;
  }
  const instagramUrl = typeof req.body?.instagramUrl === "string" ? req.body.instagramUrl.trim() : "";
  const orderNotificationEmail = typeof req.body?.orderNotificationEmail === "string"
    ? req.body.orderNotificationEmail.trim().toLowerCase() : undefined;
  if (orderNotificationEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(orderNotificationEmail)) {
    res.status(400).json({ error: "أدخل بريد إشعارات الطلبات بشكل صحيح" });
    return;
  }
  if (instagramUrl) {
    try {
      const parsed = new URL(instagramUrl);
      if (!["http:", "https:"].includes(parsed.protocol) || !/(^|\.)instagram\.com$/i.test(parsed.hostname)) throw new Error();
    } catch {
      res.status(400).json({ error: "أدخل رابط إنستقرام صحيحًا يبدأ بـ https://" });
      return;
    }
  }
  await db.transaction(async (tx) => {
    await tx.insert(appSettingsTable).values({ key: "whatsapp_number", value: whatsappNumber })
      .onConflictDoUpdate({ target: appSettingsTable.key, set: { value: whatsappNumber, updatedAt: new Date() } });
    await tx.insert(appSettingsTable).values({ key: "instagram_url", value: instagramUrl })
      .onConflictDoUpdate({ target: appSettingsTable.key, set: { value: instagramUrl, updatedAt: new Date() } });
    if (orderNotificationEmail !== undefined) {
      await tx.insert(appSettingsTable).values({ key: "order_notification_email", value: orderNotificationEmail })
        .onConflictDoUpdate({ target: appSettingsTable.key, set: { value: orderNotificationEmail, updatedAt: new Date() } });
    }
  });
  res.json({ whatsappNumber, instagramUrl, orderNotificationEmail: await getOrderNotificationEmail() });
});

router.post("/admin/logout", (_req, res) => {
  res.setHeader("Set-Cookie", `${ADMIN_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
  res.json({ authenticated: false });
});

router.post("/customer/request-otp", async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: "أدخل بريداً إلكترونياً صحيحاً" });
    return;
  }
  if (name.length < 2 || phone.replace(/\D/g, "").length < 8) {
    res.status(400).json({ error: "أدخل الاسم ورقم الهاتف بشكل صحيح" });
    return;
  }
  const code = String(crypto.randomInt(100000, 1_000_000));
  await db.delete(customerOtpsTable).where(eq(customerOtpsTable.email, email));
  await db.insert(customerOtpsTable).values({ email, codeHash: sign(code), expiresAt: new Date(Date.now() + 10 * 60 * 1000) });
  try {
    await sendOtpEmail(email, code);
  } catch (error) {
    console.error("OTP email delivery failed", error instanceof Error ? error.message : error);
    await db.delete(customerOtpsTable).where(eq(customerOtpsTable.email, email));
    res.status(502).json({ error: "تعذر إرسال رمز التحقق، حاول مرة أخرى" });
    return;
  }
  res.json({ sent: true });
});

router.post("/customer/verify-otp", async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const marketingConsent = req.body?.marketingConsent === true ? 1 : 0;
  if (name.length < 2 || phone.replace(/\D/g, "").length < 8) {
    res.status(400).json({ error: "أدخل الاسم ورقم الهاتف بشكل صحيح" });
    return;
  }
  const [otp] = await db.select().from(customerOtpsTable).where(eq(customerOtpsTable.email, email)).orderBy(desc(customerOtpsTable.createdAt)).limit(1);
  if (!otp || otp.expiresAt.getTime() < Date.now() || sign(code) !== otp.codeHash) {
    res.status(401).json({ error: "رمز التحقق غير صحيح أو منتهي" });
    return;
  }
  await db.delete(customerOtpsTable).where(eq(customerOtpsTable.id, otp.id));
  const [existingProfile] = await db.select({ id: customerProfilesTable.id }).from(customerProfilesTable).where(eq(customerProfilesTable.email, email)).limit(1);
  if (!existingProfile) {
    await db.insert(customerProfilesTable).values({ email, name, phone, marketingConsent });
  }
  issueCustomerSession(res, email);
  res.json({ authenticated: true, email });
});

router.post("/admin/test/customer-session", requireAdmin, (req, res) => {
  if (process.env.NODE_ENV !== "development") {
    res.status(404).json({ error: "غير موجود" });
    return;
  }
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!/^[a-z0-9._-]+@example\.test$/.test(email)) {
    res.status(400).json({ error: "استخدم بريداً اختبارياً من نطاق example.test" });
    return;
  }
  issueCustomerSession(res, email);
  res.json({ authenticated: true, email });
});

router.delete("/admin/test/customer-data", requireAdmin, async (req, res) => {
  if (process.env.NODE_ENV !== "development") {
    res.status(404).json({ error: "غير موجود" });
    return;
  }
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!/^[a-z0-9._-]+@example\.test$/.test(email)) {
    res.status(400).json({ error: "استخدم بريداً اختبارياً من نطاق example.test" });
    return;
  }
  await db.transaction(async (tx) => {
    const testOrders = await tx.select({ id: ordersTable.id }).from(ordersTable).where(eq(ordersTable.customerEmail, email));
    const orderIds = testOrders.map((order) => order.id);
    if (orderIds.length > 0) {
      await tx.delete(referralRewardsTable).where(inArray(referralRewardsTable.orderId, orderIds));
      await tx.delete(customerFirstOrdersTable).where(inArray(customerFirstOrdersTable.orderId, orderIds));
      await tx.delete(orderItemsTable).where(inArray(orderItemsTable.orderId, orderIds));
      await tx.delete(ordersTable).where(inArray(ordersTable.id, orderIds));
    }
    const wallets = await tx.select({ id: walletsTable.id }).from(walletsTable).where(eq(walletsTable.customerEmail, email));
    if (wallets.length > 0) {
      await tx.delete(walletTransactionsTable).where(inArray(walletTransactionsTable.walletId, wallets.map((wallet) => wallet.id)));
    }
    await tx.delete(walletTopupsTable).where(eq(walletTopupsTable.customerEmail, email));
    await tx.delete(walletsTable).where(eq(walletsTable.customerEmail, email));
    await tx.delete(customerOtpsTable).where(eq(customerOtpsTable.email, email));
    await tx.delete(customerProfilesTable).where(eq(customerProfilesTable.email, email));
  });
  res.status(204).send();
});

router.get("/customer/session", (req, res) => {
  const email = customerSessionEmail(req);
  res.json({ authenticated: Boolean(email), email });
});

router.post("/customer/logout", (_req, res) => {
  res.setHeader("Set-Cookie", `${CUSTOMER_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
  res.json({ authenticated: false });
});

router.get("/customer/profile", requireCustomer, async (req, res) => {
  const email = customerSessionEmail(req)!;
  const [profile] = await db.select().from(customerProfilesTable).where(eq(customerProfilesTable.email, email)).limit(1);
  res.json({
    email,
    name: profile?.name ?? "",
    phone: profile?.phone ?? "",
    city: profile?.city ?? "",
    address: profile?.address ?? "",
    marketingConsent: profile?.marketingConsent === 1,
    deliveryLatitude: profile?.deliveryLatitude === null || profile?.deliveryLatitude === undefined ? null : Number(profile.deliveryLatitude),
    deliveryLongitude: profile?.deliveryLongitude === null || profile?.deliveryLongitude === undefined ? null : Number(profile.deliveryLongitude),
  });
});

router.get("/admin/customers", requireAdmin, async (_req, res) => {
  const customers = await db.select({
    id: customerProfilesTable.id,
    name: customerProfilesTable.name,
    phone: customerProfilesTable.phone,
    email: customerProfilesTable.email,
    marketingConsent: customerProfilesTable.marketingConsent,
    updatedAt: customerProfilesTable.updatedAt,
  }).from(customerProfilesTable).orderBy(desc(customerProfilesTable.updatedAt));
  res.json(customers.map((customer) => ({
    ...customer,
    marketingConsent: customer.marketingConsent === 1,
  })));
});

router.get("/admin/customers/:id", requireAdmin, async (req, res) => {
  const params = GetAdminCustomerDetailsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "معرّف العميل غير صحيح" });
    return;
  }
  const [customer] = await db.select().from(customerProfilesTable).where(eq(customerProfilesTable.id, params.data.id)).limit(1);
  if (!customer) {
    res.status(404).json({ error: "العميل غير موجود" });
    return;
  }
  const [orders, wallets] = await Promise.all([
    db.select().from(ordersTable).where(eq(ordersTable.customerEmail, customer.email)).orderBy(desc(ordersTable.createdAt)),
    db.select({ balanceMinor: walletsTable.balanceMinor }).from(walletsTable).where(eq(walletsTable.customerEmail, customer.email)).limit(1),
  ]);
  const paidOrders = orders.filter((order) => order.paymentStatus === "مدفوع" && order.status !== "ملغي");
  res.json({
    ...customer,
    marketingConsent: customer.marketingConsent === 1,
    deliveryLatitude: customer.deliveryLatitude === null ? null : Number(customer.deliveryLatitude),
    deliveryLongitude: customer.deliveryLongitude === null ? null : Number(customer.deliveryLongitude),
    walletBalance: (wallets[0]?.balanceMinor ?? 0) / 100,
    stats: {
      orders: orders.length,
      paidOrders: paidOrders.length,
      totalSpent: Math.round(paidOrders.reduce((sum, order) => sum + Number(order.total), 0) * 100) / 100,
    },
    orders: await Promise.all(orders.map(orderDetails)),
  });
});

router.get("/customer/referral", requireCustomer, async (req, res) => {
  const email = customerSessionEmail(req)!;
  const code = await ensureReferralCode(email);
  res.json({ code, reward: 10 });
});

router.patch("/customer/profile", requireCustomer, async (req, res) => {
  const email = customerSessionEmail(req)!;
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const phone = typeof req.body?.phone === "string" ? req.body.phone.trim() : "";
  const city = typeof req.body?.city === "string" ? req.body.city.trim() : "";
  const address = typeof req.body?.address === "string" ? req.body.address.trim() : "";
  const deliveryLatitude = req.body?.deliveryLatitude === null ? null : Number(req.body?.deliveryLatitude);
  const deliveryLongitude = req.body?.deliveryLongitude === null ? null : Number(req.body?.deliveryLongitude);
  const localDeliveryCity = ["الدمام", "الخبر"].includes(city);
  const validCoordinates = Number.isFinite(deliveryLatitude) && Number.isFinite(deliveryLongitude) && deliveryLatitude! >= -90 && deliveryLatitude! <= 90 && deliveryLongitude! >= -180 && deliveryLongitude! <= 180;
  if (name.length < 2 || phone.length < 8 || city.length < 2 || city.length > 80 || (localDeliveryCity && !validCoordinates)) {
    res.status(400).json({ error: "أدخل الاسم ورقم الجوال والمدينة وحدد موقع التوصيل على الخريطة" });
    return;
  }
  const coordinates = localDeliveryCity && validCoordinates
    ? { deliveryLatitude: deliveryLatitude!.toFixed(7), deliveryLongitude: deliveryLongitude!.toFixed(7) }
    : { deliveryLatitude: null, deliveryLongitude: null };
  const [profile] = await db.insert(customerProfilesTable).values({ email, name, phone, city, address: "", ...coordinates }).onConflictDoUpdate({
    target: customerProfilesTable.email,
    set: { name, phone, city, address: "", ...coordinates, updatedAt: new Date() },
  }).returning();
  res.json({
    email,
    name: profile.name,
    phone: profile.phone,
    city: profile.city,
    address: profile.address,
    marketingConsent: profile.marketingConsent === 1,
    deliveryLatitude: profile.deliveryLatitude === null ? null : Number(profile.deliveryLatitude),
    deliveryLongitude: profile.deliveryLongitude === null ? null : Number(profile.deliveryLongitude),
  });
});

router.patch("/customer/marketing-consent", requireCustomer, async (req, res) => {
  if (typeof req.body?.marketingConsent !== "boolean") {
    res.status(400).json({ error: "يجب تحديد حالة الموافقة على التواصل التسويقي" });
    return;
  }
  const email = customerSessionEmail(req)!;
  const marketingConsent = req.body.marketingConsent ? 1 : 0;
  const [profile] = await db.insert(customerProfilesTable).values({ email, marketingConsent }).onConflictDoUpdate({
    target: customerProfilesTable.email,
    set: { marketingConsent, updatedAt: new Date() },
  }).returning({ marketingConsent: customerProfilesTable.marketingConsent });
  res.json({ marketingConsent: profile.marketingConsent === 1 });
});

router.get("/customer/orders", requireCustomer, async (req, res) => {
  const email = customerSessionEmail(req)!;
  await reconcileExpiredPaymentAttempts(email);
  const orders = await db.select().from(ordersTable).where(eq(ordersTable.customerEmail, email)).orderBy(desc(ordersTable.createdAt));
  const result = await Promise.all(orders.map(async (order) => {
    const items = await db.select({
      productId: orderItemsTable.productId,
      quantity: orderItemsTable.quantity,
      unitPrice: orderItemsTable.unitPrice,
      productName: productsTable.name,
    }).from(orderItemsTable).innerJoin(productsTable, eq(orderItemsTable.productId, productsTable.id)).where(eq(orderItemsTable.orderId, order.id));
    return { ...serializeOrder(order), items };
  }));
  res.json(result);
  const pendingInvoices = orders.filter((order) =>
    !order.invoiceEmailSentAt
    && (order.paymentMethod === "cash_on_delivery" || order.paymentStatus === "مدفوع")
  );
  if (pendingInvoices.length > 0) {
    void Promise.all(pendingInvoices.map((order) => deliverOrderInvoiceEmail(order.id)));
  }
});

router.get("/admin/summary", requireAdmin, async (_req, res) => {
  await seedProducts();
  const [productCount, activeCount, orderCount, orderStats, statusCounts, paymentCounts, paymentMethodCounts, customerStats, topProducts, dailySales, recentOrders, invoiceDeliveryFailures, trafficTotals, topPages, trafficSources, deviceBreakdown, dailyTraffic, recentOrderConversions] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(productsTable),
    db.select({ count: sql<number>`count(*)` }).from(productsTable).where(eq(productsTable.isActive, 1)),
    db.select({ count: sql<number>`count(*)` }).from(ordersTable),
    db.select({
      paidOrders: sql<number>`count(*) filter (where ${ordersTable.paymentStatus} = 'مدفوع' and ${ordersTable.status} <> 'ملغي')`,
      paidRevenue: sql<string>`coalesce(sum(case when ${ordersTable.paymentStatus} = 'مدفوع' and ${ordersTable.status} <> 'ملغي' then ${ordersTable.total} else 0 end), 0)`,
      completedRevenue: sql<string>`coalesce(sum(case when ${ordersTable.paymentStatus} = 'مدفوع' and ${ordersTable.status} = 'مكتمل' then ${ordersTable.total} else 0 end), 0)`,
      averageOrder: sql<string>`coalesce(avg(case when ${ordersTable.paymentStatus} = 'مدفوع' and ${ordersTable.status} <> 'ملغي' then ${ordersTable.total} end), 0)`,
      discounts: sql<string>`coalesce(sum(case when ${ordersTable.paymentStatus} = 'مدفوع' and ${ordersTable.status} <> 'ملغي' then ${ordersTable.discountAmount} else 0 end), 0)`,
      onlinePending: sql<number>`count(*) filter (where ${ordersTable.paymentStatus} <> 'مدفوع' and ${ordersTable.paymentMethod} <> 'cash_on_delivery' and ${ordersTable.status} <> 'ملغي')`,
      codOutstanding: sql<number>`count(*) filter (where ${ordersTable.paymentStatus} <> 'مدفوع' and ${ordersTable.paymentMethod} = 'cash_on_delivery' and ${ordersTable.status} <> 'ملغي')`,
      codOutstandingAmount: sql<string>`coalesce(sum(case when ${ordersTable.paymentStatus} <> 'مدفوع' and ${ordersTable.paymentMethod} = 'cash_on_delivery' and ${ordersTable.status} <> 'ملغي' then ${ordersTable.total} else 0 end), 0)`,
    }).from(ordersTable),
    db.select({ status: ordersTable.status, count: sql<number>`count(*)` }).from(ordersTable).groupBy(ordersTable.status),
    db.select({ status: ordersTable.paymentStatus, count: sql<number>`count(*)` }).from(ordersTable).groupBy(ordersTable.paymentStatus),
    db.select({ method: ordersTable.paymentMethod, count: sql<number>`count(*)` }).from(ordersTable).groupBy(ordersTable.paymentMethod),
    db.select({
      total: sql<number>`count(*)`,
      marketingConsented: sql<number>`count(*) filter (where ${customerProfilesTable.marketingConsent} = 1)`,
      completeProfiles: sql<number>`count(*) filter (where ${customerProfilesTable.name} <> '' and ${customerProfilesTable.phone} <> '')`,
    }).from(customerProfilesTable),
    db.select({
      name: productsTable.name,
      quantity: sql<number>`coalesce(sum(${orderItemsTable.quantity}), 0)`,
      revenue: sql<string>`coalesce(sum(${orderItemsTable.quantity} * ${orderItemsTable.unitPrice}), 0)`,
    }).from(orderItemsTable)
      .innerJoin(ordersTable, eq(orderItemsTable.orderId, ordersTable.id))
      .innerJoin(productsTable, eq(orderItemsTable.productId, productsTable.id))
      .where(and(eq(ordersTable.paymentStatus, "مدفوع"), sql`${ordersTable.status} <> 'ملغي'`))
      .groupBy(productsTable.id, productsTable.name)
      .orderBy(sql`sum(${orderItemsTable.quantity}) desc`)
      .limit(5),
    db.select({
      date: sql<string>`to_char(date_trunc('day', ${ordersTable.createdAt}), 'YYYY-MM-DD')`,
      orders: sql<number>`count(*) filter (where ${ordersTable.paymentStatus} = 'مدفوع' and ${ordersTable.status} <> 'ملغي')`,
      revenue: sql<string>`coalesce(sum(case when ${ordersTable.paymentStatus} = 'مدفوع' and ${ordersTable.status} <> 'ملغي' then ${ordersTable.total} else 0 end), 0)`,
    }).from(ordersTable)
      .where(gte(ordersTable.createdAt, sql`current_date - interval '6 days'`))
      .groupBy(sql`date_trunc('day', ${ordersTable.createdAt})`)
      .orderBy(sql`date_trunc('day', ${ordersTable.createdAt})`),
    db.select().from(ordersTable).orderBy(desc(ordersTable.createdAt)).limit(6),
    db.select({
      id: ordersTable.id,
      customerName: ordersTable.customerName,
      attempts: ordersTable.invoiceEmailAttempts,
      lastError: ordersTable.invoiceEmailLastError,
      lastAttemptAt: ordersTable.invoiceEmailLastAttemptAt,
      nextAttemptAt: ordersTable.invoiceEmailNextAttemptAt,
    }).from(ordersTable)
      .where(and(
        sql`${ordersTable.invoiceEmailSentAt} is null`,
        gte(ordersTable.invoiceEmailAttempts, 3),
        sql`(${ordersTable.paymentMethod} = 'cash_on_delivery' or ${ordersTable.paymentStatus} = 'مدفوع')`,
      ))
      .orderBy(desc(ordersTable.invoiceEmailLastAttemptAt))
      .limit(20),
    db.select({
      pageViews: sql<number>`count(*)`,
      visitors: sql<number>`count(distinct ${analyticsEventsTable.visitorId})`,
      sessions: sql<number>`count(distinct ${analyticsEventsTable.sessionId})`,
      todayViews: sql<number>`count(*) filter (where ${analyticsEventsTable.createdAt} >= current_date)`,
      todayVisitors: sql<number>`count(distinct ${analyticsEventsTable.visitorId}) filter (where ${analyticsEventsTable.createdAt} >= current_date)`,
    }).from(analyticsEventsTable).where(gte(analyticsEventsTable.createdAt, sql`current_date - interval '29 days'`)),
    db.select({ path: analyticsEventsTable.path, views: sql<number>`count(*)`, visitors: sql<number>`count(distinct ${analyticsEventsTable.visitorId})` })
      .from(analyticsEventsTable).where(gte(analyticsEventsTable.createdAt, sql`current_date - interval '29 days'`))
      .groupBy(analyticsEventsTable.path).orderBy(sql`count(*) desc`).limit(8),
    db.select({ source: analyticsEventsTable.source, views: sql<number>`count(*)`, visitors: sql<number>`count(distinct ${analyticsEventsTable.visitorId})` })
      .from(analyticsEventsTable).where(gte(analyticsEventsTable.createdAt, sql`current_date - interval '29 days'`))
      .groupBy(analyticsEventsTable.source).orderBy(sql`count(*) desc`).limit(8),
    db.select({ device: analyticsEventsTable.device, views: sql<number>`count(*)` })
      .from(analyticsEventsTable).where(gte(analyticsEventsTable.createdAt, sql`current_date - interval '29 days'`))
      .groupBy(analyticsEventsTable.device).orderBy(sql`count(*) desc`),
    db.select({
      date: sql<string>`to_char(date_trunc('day', ${analyticsEventsTable.createdAt}), 'YYYY-MM-DD')`,
      views: sql<number>`count(*)`,
      visitors: sql<number>`count(distinct ${analyticsEventsTable.visitorId})`,
    }).from(analyticsEventsTable)
      .where(gte(analyticsEventsTable.createdAt, sql`current_date - interval '6 days'`))
      .groupBy(sql`date_trunc('day', ${analyticsEventsTable.createdAt})`)
      .orderBy(sql`date_trunc('day', ${analyticsEventsTable.createdAt})`),
    db.select({ count: sql<number>`count(*)` }).from(ordersTable).where(and(
      gte(ordersTable.createdAt, sql`current_date - interval '29 days'`),
      eq(ordersTable.paymentStatus, "مدفوع"),
      sql`${ordersTable.status} <> 'ملغي'`,
    )),
  ]);
  const visitors30d = Number(trafficTotals[0]?.visitors ?? 0);
  const orders30d = Number(recentOrderConversions[0]?.count ?? 0);
  res.json({
    products: Number(productCount[0]?.count ?? 0),
    activeProducts: Number(activeCount[0]?.count ?? 0),
    orders: Number(orderCount[0]?.count ?? 0),
    customers: Number(customerStats[0]?.total ?? 0),
    completeCustomerProfiles: Number(customerStats[0]?.completeProfiles ?? 0),
    marketingConsentedCustomers: Number(customerStats[0]?.marketingConsented ?? 0),
    marketingConsentRate: Number(customerStats[0]?.total ?? 0) > 0
      ? Number(((Number(customerStats[0]?.marketingConsented ?? 0) / Number(customerStats[0]?.total ?? 0)) * 100).toFixed(1))
      : 0,
    paidOrders: Number(orderStats[0]?.paidOrders ?? 0),
    pendingPaymentOrders: Number(orderStats[0]?.onlinePending ?? 0),
    codOutstandingOrders: Number(orderStats[0]?.codOutstanding ?? 0),
    codOutstandingAmount: Number(orderStats[0]?.codOutstandingAmount ?? 0),
    cancelledOrders: Number(statusCounts.find((item) => item.status === "ملغي")?.count ?? 0),
    completedOrders: Number(statusCounts.find((item) => item.status === "مكتمل")?.count ?? 0),
    shippedOrders: Number(statusCounts.find((item) => item.status === "تم الشحن")?.count ?? 0),
    newOrders: Number(statusCounts.find((item) => item.status === "جديد")?.count ?? 0),
    revenue: Number(orderStats[0]?.paidRevenue ?? 0),
    completedRevenue: Number(orderStats[0]?.completedRevenue ?? 0),
    averageOrder: Number(orderStats[0]?.averageOrder ?? 0),
    discounts: Number(orderStats[0]?.discounts ?? 0),
    statusCounts: statusCounts.map((item) => ({ status: item.status, count: Number(item.count) })),
    paymentCounts: paymentCounts.map((item) => ({ status: item.status, count: Number(item.count) })),
    paymentMethodCounts: paymentMethodCounts.map((item) => ({ method: item.method, count: Number(item.count) })),
    topProducts: topProducts.map((item) => ({ name: item.name, quantity: Number(item.quantity), revenue: Number(item.revenue) })),
    dailySales: dailySales.map((item) => ({ date: item.date, orders: Number(item.orders), revenue: Number(item.revenue) })),
    recentOrders: recentOrders.map(serializeOrder),
    invoiceDeliveryFailures,
    analytics: {
      periodDays: 30,
      pageViews: Number(trafficTotals[0]?.pageViews ?? 0),
      visitors: visitors30d,
      sessions: Number(trafficTotals[0]?.sessions ?? 0),
      todayViews: Number(trafficTotals[0]?.todayViews ?? 0),
      todayVisitors: Number(trafficTotals[0]?.todayVisitors ?? 0),
      orders: orders30d,
      conversionRate: visitors30d > 0 ? Number(((orders30d / visitors30d) * 100).toFixed(1)) : 0,
      topPages: topPages.map((item) => ({ path: item.path, views: Number(item.views), visitors: Number(item.visitors) })),
      sources: trafficSources.map((item) => ({ source: item.source, views: Number(item.views), visitors: Number(item.visitors) })),
      devices: deviceBreakdown.map((item) => ({ device: item.device, views: Number(item.views) })),
      daily: dailyTraffic.map((item) => ({ date: item.date, views: Number(item.views), visitors: Number(item.visitors) })),
    },
  });
});

router.get("/admin/products", requireAdmin, async (_req, res) => {
  await seedProducts();
  const products = await db.select().from(productsTable).orderBy(desc(productsTable.createdAt));
  res.json(products.map((product) => ({ ...product, price: Number(product.price), deliveryFee: Number(product.deliveryFee), isActive: Boolean(product.isActive) })));
});

router.get("/admin/companies", requireAdmin, async (_req, res) => {
  await seedCompanies();
  const companies = await db.select().from(companiesTable).orderBy(companiesTable.sortOrder, companiesTable.name);
  res.json(companies.map((company) => ({ ...company, isActive: Boolean(company.isActive) })));
});

router.get("/admin/advertisements", requireAdmin, async (_req, res) => {
  const advertisements = await db.select().from(advertisementsTable).orderBy(advertisementsTable.sortOrder, desc(advertisementsTable.createdAt));
  res.json(advertisements.map(serializeAdvertisement));
});

router.get("/admin/discount-codes", requireAdmin, async (_req, res) => {
  const discounts = await db.select().from(discountCodesTable).orderBy(desc(discountCodesTable.createdAt));
  res.json(discounts.map(serializeDiscountCode));
});

router.get("/companies", async (_req, res) => {
  await seedCompanies();
  const companies = await db.select().from(companiesTable)
    .where(eq(companiesTable.isActive, 1))
    .orderBy(companiesTable.sortOrder, companiesTable.name);
  res.json(companies.map((company) => ({ ...company, isActive: Boolean(company.isActive) })));
});

router.get("/advertisements", async (_req, res) => {
  const advertisements = await db.select().from(advertisementsTable).where(eq(advertisementsTable.isActive, 1)).orderBy(advertisementsTable.sortOrder, desc(advertisementsTable.createdAt));
  res.json(advertisements.map(serializeAdvertisement));
});

router.get("/products", async (_req, res) => {
  await seedProducts();
  const products = await db.select().from(productsTable).where(and(eq(productsTable.isActive, 1), eq(productsTable.catalog, "regular"))).orderBy(desc(productsTable.createdAt));
  res.json(products.map((product) => ({ ...product, price: Number(product.price), deliveryFee: Number(product.deliveryFee), isActive: Boolean(product.isActive) })));
});

router.get("/products/:id", async (req, res) => {
  const params = GetStoreProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "معرّف المنتج غير صحيح" });
    return;
  }
  const [product] = await db.select().from(productsTable).where(and(eq(productsTable.id, params.data.id), eq(productsTable.isActive, 1))).limit(1);
  if (!product) {
    res.status(404).json({ error: "المنتج غير متاح حالياً" });
    return;
  }
  res.json({ ...product, price: Number(product.price), deliveryFee: Number(product.deliveryFee), isActive: Boolean(product.isActive) });
});

router.get("/wholesale/products", async (_req, res) => {
  const products = await db.select().from(productsTable).where(and(eq(productsTable.isActive, 1), eq(productsTable.catalog, "wholesale"))).orderBy(desc(productsTable.createdAt));
  res.json(products.map((product) => ({ ...product, price: Number(product.price), deliveryFee: Number(product.deliveryFee), isActive: Boolean(product.isActive) })));
});

router.post("/discount-codes/validate", async (req, res) => {
  const code = normalizeDiscountCode(req.body?.code);
  if (!code) {
    res.status(400).json({ error: "أدخل كود الخصم" });
    return;
  }
  try {
    const pricing = await prepareOrderPricing(req.body?.items, code, req.body?.paymentMethod ?? "online");
    res.json({
      code: pricing.discountCode,
      percentage: pricing.discountPercentage,
      subtotal: pricing.subtotal,
      discountAmount: pricing.discountAmount,
      totalCartons: pricing.totalCartons,
      deliveryFee: pricing.deliveryFee,
      paymentMethod: pricing.paymentMethod,
      cashOnDeliveryFee: pricing.cashOnDeliveryFee,
      total: pricing.total,
    });
  } catch (cause) {
    res.status(400).json({ error: cause instanceof Error ? cause.message : "تعذر التحقق من كود الخصم" });
  }
});

router.post("/orders/quote", async (req, res) => {
  try {
    const code = typeof req.body?.discountCode === "string" ? req.body.discountCode.trim().toUpperCase() : "";
    const [referrer] = code ? await db.select().from(customerProfilesTable).where(eq(customerProfilesTable.referralCode, code)).limit(1) : [];
    const customerEmail = customerSessionEmail(req);
    if (referrer && referrer.email === customerEmail) throw new Error("لا يمكنك استخدام كود الإحالة الخاص بك");
    if (referrer && customerEmail) {
      const [priorOrder] = await db.select({ id: ordersTable.id }).from(ordersTable).where(eq(ordersTable.customerEmail, customerEmail)).limit(1);
      if (priorOrder) throw new Error("كود الإحالة متاح لأول طلب فقط");
    }
    const pricing = await prepareOrderPricing(req.body?.items, referrer ? undefined : req.body?.discountCode, req.body?.paymentMethod, req.body?.fulfillmentMethod);
    res.json({
      discountCode: pricing.discountCode,
      discountPercentage: pricing.discountPercentage,
      subtotal: pricing.subtotal,
      discountAmount: pricing.discountAmount,
      totalCartons: pricing.totalCartons,
      deliveryFee: pricing.deliveryFee,
      paymentMethod: pricing.paymentMethod,
      cashOnDeliveryFee: pricing.cashOnDeliveryFee,
      total: pricing.total,
      referralApplied: Boolean(referrer),
      referralCode: referrer ? code : null,
    });
  } catch (cause) {
    res.status(400).json({ error: cause instanceof Error ? cause.message : "تعذر تسعير الطلب" });
  }
});

router.post("/orders", requireCustomer, async (req, res) => {
  const email = customerSessionEmail(req)!;
  await reconcileExpiredPaymentAttempts(email);
  const checkoutKey = typeof req.body?.checkoutKey === "string" ? req.body.checkoutKey.trim() : "";
  if (!/^[a-zA-Z0-9-]{16,80}$/.test(checkoutKey)) {
    res.status(400).json({ error: "معرّف عملية الطلب غير صالح" });
    return;
  }
  const [existingOrder] = await db.select().from(ordersTable).where(and(eq(ordersTable.customerEmail, email), eq(ordersTable.checkoutKey, checkoutKey))).limit(1);
  if (existingOrder) {
    res.json(serializeOrder(existingOrder));
    return;
  }
  const customerName = typeof req.body?.customerName === "string" ? req.body.customerName.trim() : "";
  const customerPhone = typeof req.body?.customerPhone === "string" ? req.body.customerPhone.trim() : "";
  const customerCity = typeof req.body?.customerCity === "string" ? req.body.customerCity.trim() : "";
  const customerAddress = typeof req.body?.customerAddress === "string" ? req.body.customerAddress.trim() : "";
  const deliveryLatitude = Number(req.body?.deliveryLatitude);
  const deliveryLongitude = Number(req.body?.deliveryLongitude);
  const requestedPaymentMethod = req.body?.paymentMethod === "wallet" ? "wallet" : req.body?.paymentMethod;
  const fulfillmentMethod = req.body?.fulfillmentMethod === "pickup" ? "pickup" : req.body?.fulfillmentMethod === "delivery" ? "delivery" : null;
  const deliveryDate = typeof req.body?.deliveryDate === "string" ? req.body.deliveryDate.trim() : "";
  const deliveryPeriod = req.body?.deliveryPeriod === "morning" || req.body?.deliveryPeriod === "evening" ? req.body.deliveryPeriod : null;
  const todayInRiyadh = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const validDeliverySchedule = /^\d{4}-\d{2}-\d{2}$/.test(deliveryDate) && deliveryDate >= todayInRiyadh && deliveryPeriod !== null;
  const localDeliveryCity = ["الدمام", "الخبر"].includes(customerCity);
  const validCoordinates = Number.isFinite(deliveryLatitude) && Number.isFinite(deliveryLongitude) && deliveryLatitude >= -90 && deliveryLatitude <= 90 && deliveryLongitude >= -180 && deliveryLongitude <= 180;
  if (customerName.length < 2 || customerPhone.length < 8 || customerCity.length < 2 || customerCity.length > 80 || !fulfillmentMethod || (fulfillmentMethod === "delivery" && (!localDeliveryCity || !validCoordinates || !validDeliverySchedule))) {
    res.status(400).json({ error: !localDeliveryCity ? "المدن خارج الدمام والخبر متاحة للاستلام من الفرع فقط" : !validDeliverySchedule ? "اختر تاريخ التوصيل والفترة صباحًا أو مساءً" : "اختر طريقة الاستلام وحدد موقع التوصيل على الخريطة" });
    return;
  }
  try {
    const submittedCode = typeof req.body?.discountCode === "string" ? req.body.discountCode.trim().toUpperCase() : "";
    const [referrer] = submittedCode ? await db.select().from(customerProfilesTable).where(eq(customerProfilesTable.referralCode, submittedCode)).limit(1) : [];
    if (referrer?.email === email) throw new Error("لا يمكنك استخدام كود الإحالة الخاص بك");
    if (referrer) {
      const [priorOrder] = await db.select({ id: ordersTable.id }).from(ordersTable).where(eq(ordersTable.customerEmail, email)).limit(1);
      if (priorOrder) throw new Error("كود الإحالة متاح لأول طلب فقط");
    }
    const pricing = await prepareOrderPricing(req.body?.items, referrer ? undefined : req.body?.discountCode, requestedPaymentMethod === "wallet" ? "online" : requestedPaymentMethod, fulfillmentMethod);
    const storagePricing = orderPricingStorageValues(pricing);
    const order = await createOrderWithWalletDebit({
      email,
      checkoutKey,
      totalMinor: Math.round(pricing.total * 100),
      useWallet: requestedPaymentMethod === "wallet",
      hasReferrer: Boolean(referrer),
      orderValues: {
        customerName,
        customerPhone,
        customerCity,
        customerAddress: fulfillmentMethod === "pickup" ? "استلام من الفرع" : customerAddress,
        deliveryLatitude: fulfillmentMethod === "delivery" ? deliveryLatitude.toFixed(7) : null,
        deliveryLongitude: fulfillmentMethod === "delivery" ? deliveryLongitude.toFixed(7) : null,
        fulfillmentMethod,
        deliveryDate: fulfillmentMethod === "delivery" ? deliveryDate : null,
        deliveryPeriod: fulfillmentMethod === "delivery" ? deliveryPeriod : null,
        referralCode: referrer ? submittedCode : null,
        referrerEmail: referrer?.email ?? null,
        ...storagePricing,
        paymentMethod: requestedPaymentMethod === "wallet" ? "wallet" : pricing.paymentMethod,
        discountCode: pricing.discountCode,
        discountPercentage: pricing.discountPercentage === null ? null : pricing.discountPercentage.toFixed(2),
      },
      items: pricing.parsedItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: String(pricing.productMap.get(item.productId)?.price ?? 0),
      })),
      onFullyPaid: (tx, orderId) => awardReferralForOrderTx(tx, orderId),
    });
    if (order.paymentMethod === "cash_on_delivery" || order.paymentStatus === "مدفوع") await deliverOrderInvoiceEmail(order.id);
    res.status(201).json(serializeOrder(order));
  } catch (cause) {
    const [existingOrder] = await db.select().from(ordersTable).where(and(eq(ordersTable.customerEmail, email), eq(ordersTable.checkoutKey, checkoutKey))).limit(1);
    if (existingOrder) {
      res.json(serializeOrder(existingOrder));
      return;
    }
    res.status(400).json({ error: cause instanceof Error ? cause.message : "تعذر إنشاء الطلب" });
  }
});

router.get("/payments/config", (_req, res) => {
  if (!process.env.MOYASAR_PUBLISHABLE_KEY) {
    res.status(503).json({ error: "Moyasar غير مهيأة" });
    return;
  }
  res.json({ publishableKey: process.env.MOYASAR_PUBLISHABLE_KEY });
});

router.get("/wallet", requireCustomer, async (req, res) => {
  const email = customerSessionEmail(req)!;
  await reconcileExpiredPaymentAttempts(email);
  const wallet = await getOrCreateWallet(email);
  const transactions = await db.select().from(walletTransactionsTable).where(eq(walletTransactionsTable.walletId, wallet.id)).orderBy(desc(walletTransactionsTable.createdAt)).limit(50);
  res.json({
    balance: wallet.balanceMinor / 100,
    transactions: transactions.map((transaction) => ({
      id: transaction.id,
      kind: transaction.kind,
      amount: transaction.amountMinor / 100,
      balanceAfter: transaction.balanceAfterMinor / 100,
      createdAt: transaction.createdAt,
    })),
  });
});

router.post("/wallet/topups", requireCustomer, async (req, res) => {
  const email = customerSessionEmail(req)!;
  const amount = Number(req.body?.amount);
  if (!Number.isFinite(amount) || amount < 10 || amount > 5000 || Math.round(amount * 100) !== amount * 100 || !process.env.MOYASAR_SECRET_KEY) {
    res.status(400).json({ error: "مبلغ الشحن يجب أن يكون بين 10 و5000 ر.س" });
    return;
  }
  const amountMinor = Math.round(amount * 100);
  const [topup] = await db.insert(walletTopupsTable).values({ customerEmail: email, amountMinor }).returning();
  const origin = typeof req.headers.origin === "string" ? req.headers.origin : (process.env.PUBLIC_APP_URL ?? "http://localhost:5173");
  const response = await fetch("https://api.moyasar.com/v1/invoices", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${process.env.MOYASAR_SECRET_KEY}:`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountMinor,
      currency: "SAR",
      description: `شحن محفظة غيث #${topup.id}`,
      callback_url: `${origin}/api/payments/moyasar/callback`,
      success_url: `${origin}/wallet?topup=success&topupId=${topup.id}`,
      back_url: `${origin}/wallet?topup=cancelled`,
    }),
  });
  if (!response.ok) {
    await db.update(walletTopupsTable).set({ status: "failed" }).where(eq(walletTopupsTable.id, topup.id));
    res.status(502).json({ error: "تعذر إنشاء فاتورة شحن المحفظة" });
    return;
  }
  const invoice = await response.json() as { url?: string; id?: string };
  if (!invoice.url || !invoice.id) {
    res.status(502).json({ error: "لم يتم استلام رابط شحن المحفظة" });
    return;
  }
  await db.update(walletTopupsTable).set({ paymentId: invoice.id }).where(eq(walletTopupsTable.id, topup.id));
  res.json({ url: invoice.url, topupId: topup.id, invoiceId: invoice.id });
});

router.post("/wallet/topups/:id/verify", requireCustomer, async (req, res) => {
  const email = customerSessionEmail(req)!;
  const topupId = Number(req.params.id);
  const [topup] = await db.select().from(walletTopupsTable).where(and(eq(walletTopupsTable.id, topupId), eq(walletTopupsTable.customerEmail, email))).limit(1);
  if (!topup?.paymentId || !process.env.MOYASAR_SECRET_KEY) {
    res.status(404).json({ error: "عملية الشحن غير موجودة" });
    return;
  }
  if (topup.status === "paid") {
    const wallet = await getOrCreateWallet(email);
    res.json({ paid: true, balance: wallet.balanceMinor / 100 });
    return;
  }
  const verification = await fetch(`https://api.moyasar.com/v1/invoices/${encodeURIComponent(topup.paymentId)}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${process.env.MOYASAR_SECRET_KEY}:`).toString("base64")}` },
  });
  const invoice = verification.ok ? await verification.json() as { status?: string; amount?: number; currency?: string } : null;
  if (!invoice || invoice.status !== "paid" || invoice.amount !== topup.amountMinor || invoice.currency !== "SAR") {
    res.json({ paid: false, status: invoice?.status ?? "unknown" });
    return;
  }
  await creditWalletTopup(topup.id, topup.paymentId);
  const wallet = await getOrCreateWallet(email);
  res.json({ paid: true, balance: wallet.balanceMinor / 100 });
});

router.post("/payments/invoice", requireCustomer, async (req, res) => {
  const orderId = Number(req.body?.orderId);
  const email = customerSessionEmail(req)!;
  if (!Number.isInteger(orderId) || !process.env.MOYASAR_SECRET_KEY) {
    res.status(400).json({ error: "بيانات الدفع غير مكتملة" });
    return;
  }
  await reconcileExpiredPaymentAttempts(email);
  const [order] = await db.select().from(ordersTable).where(and(eq(ordersTable.id, orderId), eq(ordersTable.customerEmail, email))).limit(1);
  if (!order) {
    res.status(404).json({ error: "الطلب غير موجود" });
    return;
  }
  if (order.paymentMethod === "cash_on_delivery") {
    res.status(400).json({ error: "هذا الطلب مخصص للدفع عند الاستلام" });
    return;
  }
  if (order.status === "ملغي") {
    res.status(409).json({ error: "هذا الطلب ملغي" });
    return;
  }
  if (order.paymentStatus === "مدفوع") {
    res.status(409).json({ error: "هذا الطلب مدفوع مسبقاً" });
    return;
  }
  if (order.paymentAttemptStatus === "pending" && order.paymentInvoiceUrl) {
    res.json({ url: order.paymentInvoiceUrl, invoiceId: order.paymentInvoiceId });
    return;
  }
  if (order.paymentAttemptStatus === "creating") {
    res.status(409).json({ error: "جارٍ تجهيز رابط الدفع، حاول مرة أخرى بعد لحظات" });
    return;
  }
  const expectedAmountMinor = remainingPaymentMinor(order.total, order.walletAmountMinor);
  if (expectedAmountMinor <= 0) {
    res.status(409).json({ error: "لا يوجد مبلغ متبقٍ للدفع" });
    return;
  }
  const attemptStartedAt = new Date();
  const attemptExpiresAt = new Date(attemptStartedAt.getTime() + 30 * 60 * 1000);
  const attemptToken = crypto.randomUUID();
  const claimed = await claimPaymentAttempt(order.id, expectedAmountMinor, attemptToken, attemptStartedAt, attemptExpiresAt);
  if (!claimed) {
    res.status(409).json({ error: "جارٍ تجهيز رابط الدفع، حاول مرة أخرى بعد لحظات" });
    return;
  }
  const origin = typeof req.headers.origin === "string" ? req.headers.origin : (process.env.PUBLIC_APP_URL ?? "http://localhost:5173");
  let response: Awaited<ReturnType<typeof fetch>>;
  try {
    response = await fetch("https://api.moyasar.com/v1/invoices", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${process.env.MOYASAR_SECRET_KEY}:`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: expectedAmountMinor,
        currency: "SAR",
        description: `طلب غيث #${order.id}`,
        callback_url: `${origin}/api/payments/moyasar/callback`,
        success_url: `${origin}/?payment=success&orderId=${order.id}`,
        back_url: `${origin}/?payment=cancelled&orderId=${order.id}`,
        expired_at: attemptExpiresAt.toISOString(),
      }),
    });
  } catch {
    res.status(502).json({ error: "تعذر الاتصال ببوابة الدفع. سيُتاح الرصيد تلقائياً بعد انتهاء محاولة الدفع" });
    return;
  }
  if (!response.ok) {
    if (response.status < 500) {
      await rejectCreatingOrderAndRefund(order.id, attemptToken);
    }
    res.status(502).json({ error: "تعذر إنشاء فاتورة الدفع عبر Moyasar" });
    return;
  }
  const invoice = await response.json() as { url?: string; id?: string };
  if (!invoice.url || !invoice.id) {
    res.status(502).json({ error: "لم يتم استلام رابط دفع مكتمل. سيُتاح الرصيد تلقائياً بعد انتهاء محاولة الدفع" });
    return;
  }
  const boundInvoice = await bindPaymentInvoice(order.id, attemptToken, invoice.id, invoice.url);
  if (!boundInvoice) {
    res.status(409).json({ error: "تعذر ربط رابط الدفع بالطلب، أعد المحاولة" });
    return;
  }
  res.json({ url: invoice.url, invoiceId: invoice.id });
});

router.post("/payments/orders/:id/cancel", requireCustomer, async (req, res) => {
  const orderId = Number(req.params.id);
  const email = customerSessionEmail(req)!;
  if (!Number.isInteger(orderId) || !process.env.MOYASAR_SECRET_KEY) {
    res.status(400).json({ error: "بيانات الطلب غير صحيحة" });
    return;
  }
  const [order] = await db.select().from(ordersTable).where(and(
    eq(ordersTable.id, orderId),
    eq(ordersTable.customerEmail, email),
  )).limit(1);
  if (!order) {
    res.status(404).json({ error: "الطلب غير موجود" });
    return;
  }
  if (order.paymentStatus === "مدفوع") {
    res.json({ cancelled: false, paid: true });
    return;
  }
  if (order.paymentAttemptStatus === "creating") {
    res.status(409).json({ error: "ما زال رابط الدفع قيد التجهيز. سيُتاح الرصيد تلقائياً عند انتهاء المحاولة" });
    return;
  }
  if (order.paymentAttemptStatus === "pending" && order.paymentInvoiceId) {
    const response = await fetch(`https://api.moyasar.com/v1/invoices/${encodeURIComponent(order.paymentInvoiceId)}/cancel`, {
      method: "PUT",
      headers: { Authorization: `Basic ${Buffer.from(`${process.env.MOYASAR_SECRET_KEY}:`).toString("base64")}` },
    }).catch(() => null);
    if (!response?.ok) {
      res.status(502).json({ error: "تعذر إلغاء فاتورة الدفع الآن. يمكنك استكمالها من صفحة طلباتي" });
      return;
    }
    const invoice = await response.json() as { status?: string; amount?: number; currency?: string; payments?: Array<{ id?: string; status?: string }> };
    if (invoice.status === "paid" && invoice.amount === order.paymentExpectedMinor && invoice.currency === "SAR") {
      const paymentId = invoice.payments?.find((payment) => payment.status === "paid")?.id ?? order.paymentInvoiceId;
      await confirmPaidInvoiceOrder(order, order.paymentInvoiceId, paymentId);
      res.json({ cancelled: false, paid: true });
      return;
    }
    if (!["expired", "canceled", "failed", "voided"].includes(invoice.status ?? "")) {
      res.status(409).json({ error: "لا يمكن إلغاء فاتورة الدفع في حالتها الحالية" });
      return;
    }
  }
  const cancelled = await cancelUnpaidOrderAndRefund(order.id);
  res.json({ cancelled: Boolean(cancelled), paid: false });
});

router.post("/payments/moyasar/callback", async (req, res) => {
  if (!process.env.MOYASAR_SECRET_KEY) {
    res.status(503).send("Moyasar غير مهيأة");
    return;
  }
  const invoiceId = typeof req.body?.id === "string" ? req.body.id : "";
  if (!invoiceId) {
    res.status(400).send("بيانات الفاتورة غير صالحة");
    return;
  }
  const verification = await fetch(`https://api.moyasar.com/v1/invoices/${encodeURIComponent(invoiceId)}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${process.env.MOYASAR_SECRET_KEY}:`).toString("base64")}` },
  });
  if (!verification.ok) {
    res.status(502).send("تعذر التحقق من الفاتورة");
    return;
  }
  const invoice = await verification.json() as { status?: string; amount?: number; currency?: string; description?: string; payments?: Array<{ id?: string; status?: string }> };
  const topupMatch = invoice.description?.match(/شحن محفظة غيث #(\d+)/);
  if (topupMatch) {
    const topupId = Number(topupMatch[1]);
    const [topup] = await db.select().from(walletTopupsTable).where(eq(walletTopupsTable.id, topupId)).limit(1);
    if (!topup || topup.paymentId !== invoiceId || invoice.status !== "paid" || invoice.amount !== topup.amountMinor || invoice.currency !== "SAR") {
      res.status(400).send("فاتورة الشحن غير مدفوعة أو غير مطابقة");
      return;
    }
    await creditWalletTopup(topup.id, invoiceId);
    res.status(200).send("ok");
    return;
  }
  const orderMatch = invoice.description?.match(/#(\d+)/);
  if (!orderMatch) {
    res.status(400).send("الفاتورة غير مرتبطة بطلب");
    return;
  }
  const orderId = Number(orderMatch[1]);
  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, orderId)).limit(1);
  if (order?.paymentInvoiceId === invoiceId && order.paymentStatus === "مدفوع" && invoice.status === "paid" && invoice.amount === order.paymentExpectedMinor && invoice.currency === "SAR") {
    res.status(200).send("ok");
    return;
  }
  if (!order || order.paymentInvoiceId !== invoiceId || order.paymentAttemptStatus !== "pending" || order.status === "ملغي" || invoice.status !== "paid" || invoice.amount !== order.paymentExpectedMinor || invoice.currency !== "SAR") {
    res.status(400).send("الفاتورة غير مدفوعة أو لا تطابق الطلب");
    return;
  }
  const paymentId = invoice.payments?.find((payment) => payment.status === "paid")?.id ?? invoiceId;
  await confirmPaymentInvoice(orderId, invoiceId, paymentId, (tx) => awardReferralForOrderTx(tx, orderId));
  await deliverOrderInvoiceEmail(orderId);
  res.status(200).send("ok");
});

router.post("/payments/invoice/verify", requireCustomer, async (req, res) => {
  const orderId = Number(req.body?.orderId);
  const invoiceId = typeof req.body?.invoiceId === "string" ? req.body.invoiceId.trim() : "";
  const email = customerSessionEmail(req)!;
  if ((!Number.isInteger(orderId) && !invoiceId) || !process.env.MOYASAR_SECRET_KEY) {
    res.status(400).json({ error: "بيانات الدفع غير مكتملة" });
    return;
  }
  const [order] = await db.select().from(ordersTable).where(
    Number.isInteger(orderId) && orderId > 0
      ? and(eq(ordersTable.id, orderId), eq(ordersTable.customerEmail, email))
      : and(
          or(eq(ordersTable.paymentInvoiceId, invoiceId), eq(ordersTable.paymentId, invoiceId)),
          eq(ordersTable.customerEmail, email),
        ),
  ).limit(1);
  if (!order) {
    res.status(404).json({ error: "فاتورة الطلب غير موجودة" });
    return;
  }
  if (order.paymentStatus === "مدفوع") {
    await awardReferralForOrder(order.id);
    await deliverOrderInvoiceEmail(order.id);
    res.json({ paid: true, orderId: order.id });
    return;
  }
  if (!order.paymentInvoiceId) {
    res.status(404).json({ error: "فاتورة الطلب غير موجودة" });
    return;
  }
  const verification = await fetch(`https://api.moyasar.com/v1/invoices/${encodeURIComponent(order.paymentInvoiceId)}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${process.env.MOYASAR_SECRET_KEY}:`).toString("base64")}` },
  });
  if (!verification.ok) {
    res.status(502).json({ error: "تعذر التحقق من الفاتورة" });
    return;
  }
  const invoice = await verification.json() as { status?: string; amount?: number; currency?: string; payments?: Array<{ id?: string; status?: string }> };
  if (order.paymentAttemptStatus !== "pending" || order.status === "ملغي" || invoice.status !== "paid" || invoice.amount !== order.paymentExpectedMinor || invoice.currency !== "SAR") {
    res.json({ paid: false, status: invoice.status ?? "unknown", orderId: order.id });
    return;
  }
  const paymentId = invoice.payments?.find((payment) => payment.status === "paid")?.id ?? order.paymentInvoiceId;
  await confirmPaymentInvoice(order.id, order.paymentInvoiceId, paymentId, (tx) => awardReferralForOrderTx(tx, order.id));
  await deliverOrderInvoiceEmail(order.id);
  res.json({ paid: true, orderId: order.id });
});

router.post("/payments/verify", requireCustomer, async (req, res) => {
  const orderId = Number(req.body?.orderId);
  const paymentId = typeof req.body?.paymentId === "string" ? req.body.paymentId : "";
  const email = customerSessionEmail(req)!;
  if (!Number.isInteger(orderId) || !paymentId || !process.env.MOYASAR_SECRET_KEY) {
    res.status(400).json({ error: "بيانات الدفع غير مكتملة" });
    return;
  }
  const [order] = await db.select().from(ordersTable).where(and(eq(ordersTable.id, orderId), eq(ordersTable.customerEmail, email))).limit(1);
  if (!order) {
    res.status(404).json({ error: "الطلب غير موجود" });
    return;
  }
  if (order.paymentMethod !== "online" || !order.paymentId || order.paymentId !== paymentId) {
    res.status(400).json({ error: "عملية الدفع غير مرتبطة بهذا الطلب" });
    return;
  }
  const response = await fetch(`https://api.moyasar.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${process.env.MOYASAR_SECRET_KEY}:`).toString("base64")}` },
  });
  if (!response.ok) {
    res.status(502).json({ error: "تعذر التحقق من عملية الدفع" });
    return;
  }
  const payment = await response.json() as { status?: string; amount?: number; currency?: string };
  const expectedAmount = Math.round(Number(order.total) * 100);
  if (payment.status !== "paid" || payment.amount !== expectedAmount || payment.currency !== "SAR") {
    res.status(400).json({ error: "لم تكتمل عملية الدفع", paymentStatus: payment.status ?? "unknown" });
    return;
  }
  const updated = await db.transaction(async (tx) => {
    const [nextOrder] = await tx.update(ordersTable).set({ paymentId, paymentStatus: "مدفوع", status: "جديد" }).where(eq(ordersTable.id, orderId)).returning();
    await awardReferralForOrderTx(tx, orderId);
    return nextOrder;
  });
  await deliverOrderInvoiceEmail(orderId);
  res.json({ paid: true, order: { ...updated, total: Number(updated.total) } });
});

router.post("/admin/products", requireAdmin, async (req, res) => {
  const parsed = parseProductPayload(req.body);
  if (!parsed || parsed.name === undefined || parsed.detail === undefined || parsed.price === undefined || parsed.category === undefined || parsed.visual === undefined) {
    res.status(400).json({ error: "تحقق من بيانات المنتج" });
    return;
  }
  if (!await isValidCompany(parsed.companyId)) {
    res.status(400).json({ error: "الشركة المحددة غير موجودة" });
    return;
  }
  const [product] = await db.insert(productsTable).values({
    name: parsed.name,
    detail: parsed.detail,
    price: parsed.price.toFixed(2),
    deliveryFee: (parsed.deliveryFee ?? 0).toFixed(2),
    category: parsed.category,
    catalog: parsed.catalog ?? "regular",
    visual: parsed.visual,
    badge: parsed.badge,
    imageUrl: parsed.imageUrl,
    companyId: parsed.companyId,
    minimumQuantity: parsed.minimumQuantity ?? 1,
    isActive: parsed.isActive ?? 1,
  }).returning();
  res.status(201).json({ ...product, price: Number(product.price), deliveryFee: Number(product.deliveryFee), isActive: Boolean(product.isActive) });
});

router.patch("/admin/products/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = parseProductPayload(req.body, true);
  if (!Number.isInteger(id) || !parsed) {
    res.status(400).json({ error: "بيانات المنتج غير صحيحة" });
    return;
  }
  if (!await isValidCompany(parsed.companyId)) {
    res.status(400).json({ error: "الشركة المحددة غير موجودة" });
    return;
  }
  const { price, deliveryFee, ...rest } = parsed;
  const data = {
    ...rest,
    ...(price === undefined ? {} : { price: price.toFixed(2) }),
    ...(deliveryFee === undefined ? {} : { deliveryFee: deliveryFee.toFixed(2) }),
  };
  const [product] = await db.update(productsTable).set(data).where(eq(productsTable.id, id)).returning();
  if (!product) {
    res.status(404).json({ error: "المنتج غير موجود" });
    return;
  }
  res.json({ ...product, price: Number(product.price), deliveryFee: Number(product.deliveryFee), isActive: Boolean(product.isActive) });
});

router.delete("/admin/products/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "معرف المنتج غير صحيح" });
    return;
  }
  const [product] = await db.delete(productsTable).where(eq(productsTable.id, id)).returning({ id: productsTable.id });
  if (!product) {
    res.status(404).json({ error: "المنتج غير موجود" });
    return;
  }
  res.status(204).send();
});

router.post("/admin/companies", requireAdmin, async (req, res) => {
  const parsed = parseCompanyPayload(req.body);
  if (!parsed?.name) {
    res.status(400).json({ error: "تحقق من بيانات الشركة" });
    return;
  }
  try {
    const [company] = await db.insert(companiesTable).values({
      name: parsed.name,
      logoUrl: parsed.logoUrl,
      isActive: parsed.isActive ?? 1,
      sortOrder: parsed.sortOrder ?? 0,
    }).returning();
    res.status(201).json({ ...company, isActive: Boolean(company.isActive) });
  } catch {
    res.status(409).json({ error: "اسم الشركة مستخدم مسبقاً" });
  }
});

router.patch("/admin/companies/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = parseCompanyPayload(req.body, true);
  if (!Number.isInteger(id) || !parsed) {
    res.status(400).json({ error: "بيانات الشركة غير صحيحة" });
    return;
  }
  try {
    const [company] = await db.update(companiesTable).set(parsed).where(eq(companiesTable.id, id)).returning();
    if (!company) {
      res.status(404).json({ error: "الشركة غير موجودة" });
      return;
    }
    res.json({ ...company, isActive: Boolean(company.isActive) });
  } catch {
    res.status(409).json({ error: "اسم الشركة مستخدم مسبقاً" });
  }
});

router.delete("/admin/companies/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "معرف الشركة غير صحيح" });
    return;
  }
  const [company] = await db.update(companiesTable)
    .set({ isActive: 0 })
    .where(eq(companiesTable.id, id))
    .returning({ id: companiesTable.id });
  if (!company) {
    res.status(404).json({ error: "الشركة غير موجودة" });
    return;
  }
  res.status(204).send();
});

router.post("/admin/advertisements", requireAdmin, async (req, res) => {
  const parsed = parseAdvertisementPayload(req.body);
  if (!parsed || !parsed.title || !parsed.imageUrl) {
    res.status(400).json({ error: "أدخل عنوان الإعلان وارفع صورته" });
    return;
  }
  const [advertisement] = await db.insert(advertisementsTable).values({
    title: parsed.title,
    description: parsed.description ?? "",
    imageUrl: parsed.imageUrl,
    linkUrl: parsed.linkUrl ?? null,
    isActive: parsed.isActive ?? 1,
    sortOrder: parsed.sortOrder ?? 0,
  }).returning();
  res.status(201).json(serializeAdvertisement(advertisement));
});

router.patch("/admin/advertisements/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = parseAdvertisementPayload(req.body, true);
  if (!Number.isInteger(id) || !parsed) {
    res.status(400).json({ error: "بيانات الإعلان غير صالحة" });
    return;
  }
  const [advertisement] = await db.update(advertisementsTable).set(parsed).where(eq(advertisementsTable.id, id)).returning();
  if (!advertisement) {
    res.status(404).json({ error: "الإعلان غير موجود" });
    return;
  }
  res.json(serializeAdvertisement(advertisement));
});

router.delete("/admin/advertisements/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const [advertisement] = await db.delete(advertisementsTable).where(eq(advertisementsTable.id, id)).returning();
  if (!advertisement) {
    res.status(404).json({ error: "الإعلان غير موجود" });
    return;
  }
  res.json({ deleted: true });
});

router.post("/admin/discount-codes", requireAdmin, async (req, res) => {
  const parsed = parseDiscountCodePayload(req.body);
  if (!parsed?.code || parsed.percentage === undefined) {
    res.status(400).json({ error: "تحقق من بيانات كود الخصم" });
    return;
  }
  if (parsed.code.startsWith("GH")) {
    res.status(400).json({ error: "الأكواد التي تبدأ بـ GH مخصصة للإحالات" });
    return;
  }
  if (parsed.startsAt && parsed.expiresAt && parsed.startsAt >= parsed.expiresAt) {
    res.status(400).json({ error: "تاريخ انتهاء الكود يجب أن يكون بعد تاريخ البداية" });
    return;
  }
  try {
    const [discount] = await db.insert(discountCodesTable).values({
      code: parsed.code,
      percentage: parsed.percentage.toFixed(2),
      maxDiscount: parsed.maxDiscount === null || parsed.maxDiscount === undefined ? null : parsed.maxDiscount.toFixed(2),
      startsAt: parsed.startsAt,
      expiresAt: parsed.expiresAt,
      isActive: parsed.isActive ?? 1,
    }).returning();
    res.status(201).json(serializeDiscountCode(discount));
  } catch {
    res.status(409).json({ error: "كود الخصم مستخدم مسبقاً" });
  }
});

router.patch("/admin/discount-codes/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = parseDiscountCodePayload(req.body, true);
  if (!Number.isInteger(id) || !parsed) {
    res.status(400).json({ error: "بيانات كود الخصم غير صحيحة" });
    return;
  }
  if (parsed.code?.startsWith("GH")) {
    res.status(400).json({ error: "الأكواد التي تبدأ بـ GH مخصصة للإحالات" });
    return;
  }
  const [existing] = await db.select().from(discountCodesTable).where(eq(discountCodesTable.id, id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "كود الخصم غير موجود" });
    return;
  }
  const startsAt = parsed.startsAt === undefined ? existing.startsAt : parsed.startsAt;
  const expiresAt = parsed.expiresAt === undefined ? existing.expiresAt : parsed.expiresAt;
  if (startsAt && expiresAt && startsAt >= expiresAt) {
    res.status(400).json({ error: "تاريخ انتهاء الكود يجب أن يكون بعد تاريخ البداية" });
    return;
  }
  const { percentage, maxDiscount, ...rest } = parsed;
  const data = {
    ...rest,
    ...(percentage === undefined ? {} : { percentage: percentage.toFixed(2) }),
    ...(maxDiscount === undefined ? {} : { maxDiscount: maxDiscount === null ? null : maxDiscount.toFixed(2) }),
  };
  try {
    const [discount] = await db.update(discountCodesTable).set(data).where(eq(discountCodesTable.id, id)).returning();
    res.json(serializeDiscountCode(discount));
  } catch {
    res.status(409).json({ error: "كود الخصم مستخدم مسبقاً" });
  }
});

router.delete("/admin/discount-codes/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "معرف كود الخصم غير صحيح" });
    return;
  }
  const [discount] = await db.update(discountCodesTable).set({ isActive: 0 }).where(eq(discountCodesTable.id, id)).returning();
  if (!discount) {
    res.status(404).json({ error: "كود الخصم غير موجود" });
    return;
  }
  res.status(204).send();
});

router.get("/admin/orders", requireAdmin, async (_req, res) => {
  const orders = await db.select().from(ordersTable).orderBy(desc(ordersTable.createdAt));
  const result = await Promise.all(orders.map(async (order) => {
    const items = await db.select({
      productId: orderItemsTable.productId,
      quantity: orderItemsTable.quantity,
      unitPrice: orderItemsTable.unitPrice,
      productName: productsTable.name,
    }).from(orderItemsTable)
      .innerJoin(productsTable, eq(orderItemsTable.productId, productsTable.id))
      .where(eq(orderItemsTable.orderId, order.id));
    return { ...serializeOrder(order), items };
  }));
  res.json(result);
});

router.get("/admin/orders/:id", requireAdmin, async (req, res) => {
  const params = GetAdminOrderDetailsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "رقم الطلب غير صحيح" });
    return;
  }
  const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, params.data.id)).limit(1);
  if (!order) {
    res.status(404).json({ error: "الطلب غير موجود" });
    return;
  }
  res.json(await orderDetails(order));
});

router.post("/admin/orders/:id/invoice/retry", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "رقم الطلب غير صحيح" });
    return;
  }

  const [order] = await db.select({
    id: ordersTable.id,
    paymentMethod: ordersTable.paymentMethod,
    paymentStatus: ordersTable.paymentStatus,
    invoiceEmailSentAt: ordersTable.invoiceEmailSentAt,
    invoiceEmailAttempts: ordersTable.invoiceEmailAttempts,
  }).from(ordersTable).where(eq(ordersTable.id, id)).limit(1);

  if (!order) {
    res.status(404).json({ error: "الطلب غير موجود" });
    return;
  }
  if (order.paymentMethod !== "cash_on_delivery" && order.paymentStatus !== "مدفوع") {
    res.status(409).json({ error: "لا يمكن إرسال الفاتورة قبل تأكيد الدفع" });
    return;
  }
  if (order.invoiceEmailSentAt) {
    res.status(409).json({ error: "تم إرسال الفاتورة بالفعل" });
    return;
  }
  if (order.invoiceEmailAttempts < 3) {
    res.status(409).json({ error: "هذه الفاتورة لا تحتاج إلى إعادة إرسال يدوية" });
    return;
  }

  const result = await sendOrderInvoiceEmail(id, true);
  if (result === "sent") {
    res.json({ status: "sent", message: "تم إرسال الفاتورة بنجاح" });
    return;
  }
  if (result === "already_claimed") {
    res.status(409).json({ error: "تجري محاولة إرسال لهذه الفاتورة الآن" });
    return;
  }

  const [failure] = await db.select({
    id: ordersTable.id,
    customerName: ordersTable.customerName,
    attempts: ordersTable.invoiceEmailAttempts,
    lastError: ordersTable.invoiceEmailLastError,
    lastAttemptAt: ordersTable.invoiceEmailLastAttemptAt,
    nextAttemptAt: ordersTable.invoiceEmailNextAttemptAt,
  }).from(ordersTable).where(eq(ordersTable.id, id)).limit(1);
  res.json({
    status: "failed",
    message: "تعذر إرسال الفاتورة. تحقق من إعدادات البريد ثم حاول مجددًا",
    failure,
  });
});

router.patch("/admin/orders/:id/status", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const status = parseStatus(req.body);
  if (!Number.isInteger(id) || !status) {
    res.status(400).json({ error: "حالة الطلب غير صحيحة" });
    return;
  }
  const [currentOrder] = await db.select().from(ordersTable).where(eq(ordersTable.id, id)).limit(1);
  if (!currentOrder) {
    res.status(404).json({ error: "الطلب غير موجود" });
    return;
  }
  if (status === "ملغي" && currentOrder.status === "ملغي") {
    res.json(serializeOrder(currentOrder));
    return;
  }
  const cancellationError = status === "ملغي" ? paidOrderCancellationError(currentOrder.paymentStatus) : null;
  if (cancellationError) {
    res.status(409).json({ error: cancellationError });
    return;
  }
  if (status === "ملغي" && ["creating", "pending"].includes(currentOrder.paymentAttemptStatus)) {
    res.status(409).json({ error: "لا يمكن إلغاء الطلب أثناء تجهيز أو وجود فاتورة دفع نشطة" });
    return;
  }
  if (status === "ملغي") {
    const cancelled = await cancelUnpaidOrderAndRefund(id);
    res.json(serializeOrder(cancelled ?? currentOrder));
    return;
  }
  const order = await db.transaction(async (tx) => {
    const [updatedOrder] = await tx.update(ordersTable).set({
      status,
    }).where(eq(ordersTable.id, id)).returning();
    if (updatedOrder && status === "مكتمل" && updatedOrder.paymentMethod === "cash_on_delivery") {
      await awardReferralForOrderTx(tx, updatedOrder.id);
    }
    return updatedOrder;
  });
  res.json(serializeOrder(order));
});

export default router;
