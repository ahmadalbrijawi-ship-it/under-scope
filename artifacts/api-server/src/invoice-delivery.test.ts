import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  deliverInvoiceOnce,
  INVOICE_DELIVERY_CLAIM_TIMEOUT_MS,
  nextInvoiceRetryAt,
  safeInvoiceDeliveryError,
  type InvoiceDeliveryStore,
} from "./invoice-delivery.ts";

const onlineOrder = {
  id: 41,
  customerName: "عميل غيث",
  customerEmail: "customer@example.com",
  total: "120.00",
  paymentMethod: "online",
  paymentStatus: "مدفوع",
};

function memoryStore() {
  let status = "pending";
  let sendingAt: Date | null = null;
  let attempts = 0;
  let lastError: string | null = null;
  const store: InvoiceDeliveryStore<typeof onlineOrder> = {
    async claim(_orderId, startedAt, staleBefore) {
      if (status === "sent" || (sendingAt && sendingAt > staleBefore)) return null;
      status = "sending";
      sendingAt = startedAt;
      attempts += 1;
      return onlineOrder;
    },
    async markSent(_orderId, _order, startedAt) {
      if (sendingAt?.getTime() !== startedAt.getTime()) return;
      status = "sent";
      sendingAt = null;
      lastError = null;
    },
    async release(_orderId, _order, startedAt, safeError) {
      if (sendingAt?.getTime() !== startedAt.getTime()) return;
      status = "pending";
      sendingAt = null;
      lastError = safeError;
    },
  };
  return { store, status: () => status, attempts: () => attempts, lastError: () => lastError };
}

describe("invoice email delivery", () => {
  it("sends one invoice after online payment confirmation", async () => {
    const state = memoryStore();
    let sends = 0;

    assert.equal(await deliverInvoiceOnce(onlineOrder.id, state.store, async () => { sends += 1; }), "sent");
    assert.equal(sends, 1);
    assert.equal(state.status(), "sent");
  });

  it("sends one invoice for a cash-on-delivery order", async () => {
    const state = memoryStore();
    let sends = 0;
    const cashOrder = { ...onlineOrder, paymentMethod: "cash_on_delivery", paymentStatus: "الدفع عند الاستلام" };

    await deliverInvoiceOnce(cashOrder.id, state.store, async () => { sends += 1; });
    await deliverInvoiceOnce(cashOrder.id, state.store, async () => { sends += 1; });

    assert.equal(sends, 1);
  });

  it("prevents duplicate invoices when payment confirmations overlap", async () => {
    const state = memoryStore();
    let sends = 0;
    let releaseSend: (() => void) | undefined;
    const waitingSend = new Promise<void>((resolve) => { releaseSend = resolve; });
    const send = async () => {
      sends += 1;
      await waitingSend;
    };

    const first = deliverInvoiceOnce(onlineOrder.id, state.store, send);
    const second = deliverInvoiceOnce(onlineOrder.id, state.store, send);
    releaseSend?.();

    assert.deepEqual(await Promise.all([first, second]), ["sent", "already_claimed"]);
    assert.equal(sends, 1);
  });

  it("allows retry after the email service rejects delivery", async () => {
    const state = memoryStore();
    let sends = 0;
    const send = async () => {
      sends += 1;
      if (sends === 1) throw new Error("temporary rejection");
    };

    assert.equal(await deliverInvoiceOnce(onlineOrder.id, state.store, send), "failed");
    assert.equal(state.status(), "pending");
    assert.equal(state.attempts(), 1);
    assert.equal(state.lastError(), "email_service_delivery_failed");
    assert.equal(await deliverInvoiceOnce(onlineOrder.id, state.store, send), "sent");
    assert.equal(sends, 2);
    assert.equal(state.attempts(), 2);
    assert.equal(state.lastError(), null);
  });

  it("recovers a stale claim after the process stops before sending", async () => {
    const state = memoryStore();
    const firstStartedAt = new Date("2026-09-18T10:00:00.000Z");
    const firstClaim = await state.store.claim(
      onlineOrder.id,
      firstStartedAt,
      new Date(firstStartedAt.getTime() - INVOICE_DELIVERY_CLAIM_TIMEOUT_MS),
    );
    assert.equal(firstClaim, onlineOrder);
    assert.equal(state.status(), "sending");

    let sends = 0;
    const retryTime = new Date(firstStartedAt.getTime() + INVOICE_DELIVERY_CLAIM_TIMEOUT_MS + 1);
    assert.equal(
      await deliverInvoiceOnce(onlineOrder.id, state.store, async () => { sends += 1; }, () => retryTime),
      "sent",
    );
    assert.equal(sends, 1);
    assert.equal(state.status(), "sent");
    assert.equal(state.attempts(), 2);
  });

  it("stores only a safe error classification", () => {
    const providerBody = '{"message":"recipient customer@example.com rejected","token":"secret"}';
    assert.equal(
      safeInvoiceDeliveryError(new Error(`Resend rejected invoice email (422): ${providerBody}`)),
      "email_service_http_422",
    );
  });

  it("backs off repeated failures while keeping the first attempt immediate", () => {
    const attemptedAt = new Date("2026-09-18T10:00:00.000Z");
    assert.equal(nextInvoiceRetryAt(1, attemptedAt).toISOString(), "2026-09-18T10:05:00.000Z");
    assert.equal(nextInvoiceRetryAt(2, attemptedAt).toISOString(), "2026-09-18T10:15:00.000Z");
    assert.equal(nextInvoiceRetryAt(3, attemptedAt).toISOString(), "2026-09-18T11:00:00.000Z");
    assert.equal(nextInvoiceRetryAt(4, attemptedAt).toISOString(), "2026-09-18T16:00:00.000Z");
    assert.equal(nextInvoiceRetryAt(5, attemptedAt).toISOString(), "2026-09-19T10:00:00.000Z");
    assert.equal(nextInvoiceRetryAt(20, attemptedAt).toISOString(), "2026-09-19T10:00:00.000Z");
  });

  it("does not throw when failure diagnostics cannot be persisted", async () => {
    const state = memoryStore();
    state.store.release = async () => { throw new Error("database unavailable"); };
    assert.equal(
      await deliverInvoiceOnce(onlineOrder.id, state.store, async () => { throw new Error("fetch failed"); }),
      "failed",
    );
  });

  it("does not redeliver when the provider accepted before a network error", async () => {
    const state = memoryStore();
    const acceptedKeys = new Set<string>();
    let deliveries = 0;
    let attempts = 0;
    const send = async (_order: typeof onlineOrder, idempotencyKey: string) => {
      attempts += 1;
      if (!acceptedKeys.has(idempotencyKey)) {
        acceptedKeys.add(idempotencyKey);
        deliveries += 1;
      }
      if (attempts === 1) throw new Error("connection closed after acceptance");
    };

    assert.equal(await deliverInvoiceOnce(onlineOrder.id, state.store, send), "failed");
    assert.equal(await deliverInvoiceOnce(onlineOrder.id, state.store, send), "sent");
    assert.equal(attempts, 2);
    assert.equal(deliveries, 1);
  });
});