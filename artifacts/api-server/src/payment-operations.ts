import { db } from "@workspace/db";
import { customerFirstOrdersTable, orderItemsTable, ordersTable, walletsTable, walletTransactionsTable } from "@workspace/db/schema";
import { and, eq, gte, sql } from "drizzle-orm";

export type PaymentTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Order = typeof ordersTable.$inferSelect;

type CreateOrderInput = {
  email: string;
  checkoutKey: string;
  totalMinor: number;
  useWallet: boolean;
  orderValues: Omit<typeof ordersTable.$inferInsert, "customerEmail" | "checkoutKey" | "walletAmountMinor" | "status" | "paymentStatus">;
  items: Array<Omit<typeof orderItemsTable.$inferInsert, "orderId">>;
  hasReferrer: boolean;
  onFullyPaid?: (tx: PaymentTransaction, orderId: number) => Promise<unknown>;
};

export async function createOrderWithWalletDebit(input: CreateOrderInput) {
  const findExisting = async () => {
    const [existing] = await db.select().from(ordersTable).where(and(
      eq(ordersTable.customerEmail, input.email),
      eq(ordersTable.checkoutKey, input.checkoutKey),
    )).limit(1);
    return existing ?? null;
  };
  const existing = await findExisting();
  if (existing) return existing;
  try {
    return await db.transaction(async (tx) => {
      const wallet = input.useWallet
        ? (await tx.insert(walletsTable).values({ customerEmail: input.email }).onConflictDoUpdate({
            target: walletsTable.customerEmail,
            set: { updatedAt: new Date() },
          }).returning())[0]
        : null;
      const walletAmountMinor = wallet ? Math.min(wallet.balanceMinor, input.totalMinor) : 0;
      const walletCoversTotal = input.useWallet && walletAmountMinor >= input.totalMinor;
      const [order] = await tx.insert(ordersTable).values({
        ...input.orderValues,
        customerEmail: input.email,
        checkoutKey: input.checkoutKey,
        walletAmountMinor,
        status: walletCoversTotal || input.orderValues.paymentMethod === "cash_on_delivery" ? "جديد" : "بانتظار الدفع",
        paymentStatus: walletCoversTotal ? "مدفوع" : input.orderValues.paymentMethod === "cash_on_delivery" ? "الدفع عند الاستلام" : "غير مدفوع",
      }).returning();
      const [firstOrderClaim] = await tx.insert(customerFirstOrdersTable).values({
        customerEmail: input.email,
        orderId: order.id,
      }).onConflictDoNothing().returning();
      if (input.hasReferrer && !firstOrderClaim) throw new Error("كود الإحالة متاح لأول طلب فقط");
      if (wallet && walletAmountMinor > 0) {
        const [debited] = await tx.update(walletsTable).set({
          balanceMinor: sql`${walletsTable.balanceMinor} - ${walletAmountMinor}`,
          updatedAt: new Date(),
        }).where(and(eq(walletsTable.id, wallet.id), gte(walletsTable.balanceMinor, walletAmountMinor))).returning();
        if (!debited) throw new Error("تعذر استخدام رصيد المحفظة، حاول مرة أخرى");
        await tx.insert(walletTransactionsTable).values({
          walletId: wallet.id,
          kind: "purchase",
          amountMinor: -walletAmountMinor,
          balanceAfterMinor: debited.balanceMinor,
          reference: `order:${order.id}`,
        });
      }
      if (input.items.length) await tx.insert(orderItemsTable).values(input.items.map((item) => ({ ...item, orderId: order.id })));
      if (walletCoversTotal && input.onFullyPaid) await input.onFullyPaid(tx, order.id);
      return order;
    });
  } catch (cause) {
    const racedOrder = await findExisting();
    if (racedOrder) return racedOrder;
    throw cause;
  }
}

async function refundWalletOnce(tx: PaymentTransaction, order: Order) {
  if (order.walletAmountMinor <= 0 || order.paymentStatus === "مدفوع") return false;
  const [wallet] = await tx.insert(walletsTable).values({ customerEmail: order.customerEmail }).onConflictDoUpdate({
    target: walletsTable.customerEmail,
    set: { updatedAt: new Date() },
  }).returning();
  const [refund] = await tx.insert(walletTransactionsTable).values({
    walletId: wallet.id,
    kind: "refund",
    amountMinor: order.walletAmountMinor,
    balanceAfterMinor: wallet.balanceMinor + order.walletAmountMinor,
    reference: `refund:order:${order.id}`,
  }).onConflictDoNothing({ target: walletTransactionsTable.reference }).returning();
  if (!refund) return false;
  await tx.update(walletsTable).set({
    balanceMinor: sql`${walletsTable.balanceMinor} + ${order.walletAmountMinor}`,
    updatedAt: new Date(),
  }).where(eq(walletsTable.id, wallet.id));
  return true;
}

export async function claimPaymentAttempt(
  orderId: number,
  expectedAmountMinor: number,
  attemptToken: string,
  startedAt: Date,
  expiresAt: Date,
) {
  const [claimed] = await db.update(ordersTable).set({
    paymentAttemptStatus: "creating",
    paymentExpectedMinor: expectedAmountMinor,
    paymentAttemptToken: attemptToken,
    paymentAttemptStartedAt: startedAt,
    paymentAttemptExpiresAt: expiresAt,
  }).where(and(
    eq(ordersTable.id, orderId),
    eq(ordersTable.paymentStatus, "غير مدفوع"),
    sql`${ordersTable.paymentAttemptStatus} in ('none', 'failed')`,
  )).returning();
  return claimed ?? null;
}

export async function bindPaymentInvoice(orderId: number, attemptToken: string, invoiceId: string, invoiceUrl: string) {
  const [bound] = await db.update(ordersTable).set({
    paymentInvoiceId: invoiceId,
    paymentInvoiceUrl: invoiceUrl,
    paymentAttemptStatus: "pending",
  }).where(and(
    eq(ordersTable.id, orderId),
    eq(ordersTable.paymentAttemptStatus, "creating"),
    eq(ordersTable.paymentAttemptToken, attemptToken),
    sql`${ordersTable.paymentAttemptExpiresAt} > now()`,
  )).returning();
  return bound ?? null;
}

export async function confirmPaymentInvoice(
  orderId: number,
  invoiceId: string,
  paymentId: string,
  onConfirmed?: (tx: PaymentTransaction) => Promise<unknown>,
) {
  return db.transaction(async (tx) => {
    const [confirmed] = await tx.update(ordersTable).set({
      paymentId,
      paymentStatus: "مدفوع",
      paymentAttemptStatus: "paid",
      status: "جديد",
    }).where(and(
      eq(ordersTable.id, orderId),
      eq(ordersTable.paymentInvoiceId, invoiceId),
      eq(ordersTable.paymentAttemptStatus, "pending"),
      eq(ordersTable.paymentStatus, "غير مدفوع"),
      sql`${ordersTable.status} <> 'ملغي'`,
    )).returning();
    if (!confirmed) return null;
    if (onConfirmed) await onConfirmed(tx);
    return confirmed;
  });
}

export async function cancelUnpaidOrderAndRefund(orderId: number) {
  return db.transaction(async (tx) => {
    const [cancelled] = await tx.update(ordersTable).set({
      status: "ملغي",
      paymentAttemptStatus: "cancelled",
    }).where(and(
      eq(ordersTable.id, orderId),
      sql`${ordersTable.paymentStatus} <> 'مدفوع'`,
      sql`${ordersTable.status} <> 'ملغي'`,
      sql`${ordersTable.paymentAttemptStatus} <> 'paid'`,
    )).returning();
    if (!cancelled) return null;
    await refundWalletOnce(tx, cancelled);
    return cancelled;
  });
}

export async function rejectPaymentAttempt(orderId: number, attemptToken: string) {
  return db.transaction(async (tx) => {
    const [rejected] = await tx.update(ordersTable).set({
      status: "ملغي",
      paymentAttemptStatus: "cancelled",
    }).where(and(
      eq(ordersTable.id, orderId),
      eq(ordersTable.paymentStatus, "غير مدفوع"),
      eq(ordersTable.paymentAttemptStatus, "creating"),
      eq(ordersTable.paymentAttemptToken, attemptToken),
    )).returning();
    if (!rejected) return null;
    await refundWalletOnce(tx, rejected);
    return rejected;
  });
}

export async function expirePaymentAttempt(orderId: number, attemptToken?: string) {
  return db.transaction(async (tx) => {
    const conditions = [
      eq(ordersTable.id, orderId),
      eq(ordersTable.paymentStatus, "غير مدفوع"),
      sql`${ordersTable.paymentAttemptStatus} in ('creating', 'pending')`,
      sql`${ordersTable.paymentAttemptExpiresAt} < now() - interval '1 minute'`,
    ];
    if (attemptToken) conditions.push(eq(ordersTable.paymentAttemptToken, attemptToken));
    const [expired] = await tx.update(ordersTable).set({
      status: "ملغي",
      paymentAttemptStatus: "cancelled",
    }).where(and(...conditions)).returning();
    if (!expired) return null;
    await refundWalletOnce(tx, expired);
    return expired;
  });
}