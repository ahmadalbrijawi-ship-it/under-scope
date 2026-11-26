import assert from "node:assert/strict";
import { after, afterEach, describe, it } from "node:test";
import { db, pool } from "@workspace/db";
import { customerFirstOrdersTable, orderItemsTable, ordersTable, walletsTable, walletTransactionsTable } from "@workspace/db/schema";
import { eq, inArray } from "drizzle-orm";
import { paidOrderCancellationError, remainingPaymentMinor } from "./payment-lifecycle.ts";
import {
  bindPaymentInvoice,
  cancelUnpaidOrderAndRefund,
  claimPaymentAttempt,
  confirmPaymentInvoice,
  createOrderWithWalletDebit,
  expirePaymentAttempt,
} from "./payment-operations.ts";

const createdOrderIds: number[] = [];
const createdEmails: string[] = [];

async function createOrder(overrides: Partial<typeof ordersTable.$inferInsert> = {}) {
  const email = `payment-test-${crypto.randomUUID()}@example.com`;
  createdEmails.push(email);
  const [wallet] = await db.insert(walletsTable).values({ customerEmail: email, balanceMinor: 2_300 }).returning();
  const checkoutKey = crypto.randomUUID();
  const order = await createOrderWithWalletDebit({
    email,
    checkoutKey,
    totalMinor: 12_345,
    useWallet: true,
    hasReferrer: false,
    orderValues: {
      customerName: "اختبار الدفع المختلط",
      customerPhone: "0500000000",
      customerCity: "سكاكا",
      customerAddress: "عنوان اختبار",
      total: "123.45",
      paymentMethod: "wallet",
      ...overrides,
    },
    items: [],
  });
  createdOrderIds.push(order.id);
  return { order, wallet };
}

afterEach(async () => {
  if (createdOrderIds.length) {
    await db.delete(walletTransactionsTable).where(inArray(walletTransactionsTable.reference, createdOrderIds.flatMap((id) => [`order:${id}`, `refund:order:${id}`])));
    await db.delete(orderItemsTable).where(inArray(orderItemsTable.orderId, createdOrderIds));
    await db.delete(customerFirstOrdersTable).where(inArray(customerFirstOrdersTable.orderId, createdOrderIds));
    await db.delete(ordersTable).where(inArray(ordersTable.id, createdOrderIds));
  }
  if (createdEmails.length) await db.delete(walletsTable).where(inArray(walletsTable.customerEmail, createdEmails));
  createdOrderIds.length = 0;
  createdEmails.length = 0;
});

after(async () => {
  await pool.end();
});

describe("production split-wallet payment operations", () => {
  it("deduplicates concurrent checkout before debiting the wallet", async () => {
    const email = `payment-test-${crypto.randomUUID()}@example.com`;
    createdEmails.push(email);
    const [wallet] = await db.insert(walletsTable).values({ customerEmail: email, balanceMinor: 2_300 }).returning();
    const checkoutKey = crypto.randomUUID();
    const create = () => createOrderWithWalletDebit({
      email,
      checkoutKey,
      totalMinor: 12_345,
      useWallet: true,
      hasReferrer: false,
      orderValues: {
        customerName: "اختبار الدفع المختلط",
        customerPhone: "0500000000",
        customerCity: "سكاكا",
        customerAddress: "عنوان اختبار",
        total: "123.45",
        paymentMethod: "wallet",
      },
      items: [],
    });
    const [first, second] = await Promise.all([create(), create()]);
    createdOrderIds.push(first.id);

    assert.equal(first.id, second.id);
    const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, first.id));
    assert.equal(remainingPaymentMinor(order.total, order.walletAmountMinor), 10_045);
    const purchases = await db.select().from(walletTransactionsTable).where(eq(walletTransactionsTable.reference, `order:${order.id}`));
    const [currentWallet] = await db.select().from(walletsTable).where(eq(walletsTable.id, wallet.id));
    assert.equal(purchases.length, 1);
    assert.equal(purchases[0]?.amountMinor, -2_300);
    assert.equal(currentWallet.balanceMinor, 0);
  });

  it("lets only one concurrent request claim and bind a usable invoice", async () => {
    const { order } = await createOrder();
    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + 30 * 60 * 1000);
    const claims = await Promise.all([
      claimPaymentAttempt(order.id, 10_045, "attempt-a", startedAt, expiresAt),
      claimPaymentAttempt(order.id, 10_045, "attempt-b", startedAt, expiresAt),
    ]);
    const winner = claims.find(Boolean)!;
    assert.equal(claims.filter(Boolean).length, 1);

    const binds = await Promise.all([
      bindPaymentInvoice(order.id, winner.paymentAttemptToken!, "invoice-a", "https://pay.example/a"),
      bindPaymentInvoice(order.id, "losing-token", "invoice-b", "https://pay.example/b"),
    ]);
    assert.equal(binds.filter(Boolean).length, 1);
    const [stored] = await db.select().from(ordersTable).where(eq(ordersTable.id, order.id));
    assert.equal(stored.paymentAttemptStatus, "pending");
    assert.equal(stored.paymentInvoiceId, "invoice-a");
  });

  it("makes overlapping callback and verify confirmations one financial transition", async () => {
    const { order, wallet } = await createOrder({
      paymentAttemptStatus: "pending",
      paymentInvoiceId: `invoice-${crypto.randomUUID()}`,
      paymentInvoiceUrl: "https://pay.example/paid",
      paymentExpectedMinor: 10_045,
    });
    let rewards = 0;
    const confirm = () => confirmPaymentInvoice(order.id, order.paymentInvoiceId!, "payment-1", async () => { rewards += 1; });
    const results = await Promise.all([confirm(), confirm(), confirm()]);

    assert.equal(results.filter(Boolean).length, 1);
    assert.equal(rewards, 1);
    const [stored] = await db.select().from(ordersTable).where(eq(ordersTable.id, order.id));
    const [currentWallet] = await db.select().from(walletsTable).where(eq(walletsTable.id, wallet.id));
    const purchases = await db.select().from(walletTransactionsTable).where(eq(walletTransactionsTable.reference, `order:${order.id}`));
    assert.equal(stored.paymentStatus, "مدفوع");
    assert.equal(stored.paymentAttemptStatus, "paid");
    assert.equal(currentWallet.balanceMinor, 0);
    assert.equal(purchases.length, 1);
  });

  it("expires stale creating and pending attempts and refunds each exactly once", async () => {
    for (const paymentAttemptStatus of ["creating", "pending"] as const) {
      const { order, wallet } = await createOrder({
        paymentAttemptStatus,
        paymentAttemptToken: `attempt-${crypto.randomUUID()}`,
        paymentInvoiceId: paymentAttemptStatus === "pending" ? `invoice-${crypto.randomUUID()}` : null,
        paymentAttemptExpiresAt: new Date(Date.now() - 5 * 60 * 1000),
      });
      const results = await Promise.all([
        expirePaymentAttempt(order.id, order.paymentAttemptToken!),
        expirePaymentAttempt(order.id, order.paymentAttemptToken!),
      ]);
      assert.equal(results.filter(Boolean).length, 1);
      const [currentWallet] = await db.select().from(walletsTable).where(eq(walletsTable.id, wallet.id));
      const refunds = await db.select().from(walletTransactionsTable).where(eq(walletTransactionsTable.reference, `refund:order:${order.id}`));
      assert.equal(currentWallet.balanceMinor, 2_300);
      assert.equal(refunds.length, 1);
      assert.equal(refunds[0]?.amountMinor, 2_300);
    }
  });

  it("rejects paid cancellation and refunds an unpaid cancellation once", async () => {
    assert.equal(paidOrderCancellationError("مدفوع"), "لا يمكن إلغاء طلب مدفوع قبل تنفيذ إجراء استرداد منفصل");
    const { order, wallet } = await createOrder();
    const results = await Promise.all([
      cancelUnpaidOrderAndRefund(order.id),
      cancelUnpaidOrderAndRefund(order.id),
    ]);
    assert.equal(results.filter(Boolean).length, 1);
    const [currentWallet] = await db.select().from(walletsTable).where(eq(walletsTable.id, wallet.id));
    assert.equal(currentWallet.balanceMinor, 2_300);
  });
});