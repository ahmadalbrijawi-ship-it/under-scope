export type InvoiceDeliveryStore<T> = {
  claim(orderId: number, startedAt: Date, staleBefore: Date): Promise<T | null>;
  markSent(orderId: number, value: T, startedAt: Date): Promise<void>;
  release(orderId: number, value: T, startedAt: Date, safeError: string): Promise<void>;
};

const INVOICE_RETRY_DELAYS_MS = [
  5 * 60 * 1000,
  15 * 60 * 1000,
  60 * 60 * 1000,
  6 * 60 * 60 * 1000,
  24 * 60 * 60 * 1000,
] as const;

export const INVOICE_DELIVERY_CLAIM_TIMEOUT_MS = 10 * 60 * 1000;

export function safeInvoiceDeliveryError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (/api key missing/i.test(message)) return "email_service_not_configured";
  const status = message.match(/invoice email \((\d{3})\)/i)?.[1];
  if (status) return `email_service_http_${status}`;
  if (/timeout|timed out/i.test(message)) return "email_service_timeout";
  if (/network|connection|fetch failed/i.test(message)) return "email_service_network_error";
  return "email_service_delivery_failed";
}

export async function deliverInvoiceOnce<T>(
  orderId: number,
  store: InvoiceDeliveryStore<T>,
  send: (value: T, idempotencyKey: string) => Promise<void>,
  now: () => Date = () => new Date(),
): Promise<"sent" | "already_claimed" | "failed"> {
  const startedAt = now();
  const staleBefore = new Date(startedAt.getTime() - INVOICE_DELIVERY_CLAIM_TIMEOUT_MS);
  const value = await store.claim(orderId, startedAt, staleBefore);
  if (value === null) return "already_claimed";

  try {
    await send(value, `ghayth-order-invoice-${orderId}`);
    await store.markSent(orderId, value, startedAt);
    return "sent";
  } catch (error) {
    const safeError = safeInvoiceDeliveryError(error);
    try {
      await store.release(orderId, value, startedAt, safeError);
    } catch (persistenceError) {
      console.error("Invoice email failure could not be recorded", {
        orderId,
        error: persistenceError instanceof Error ? persistenceError.message : persistenceError,
      });
    }
    console.error("Invoice email delivery failed", { orderId, error: safeError });
    return "failed";
  }
}

export function nextInvoiceRetryAt(attempts: number, lastAttemptAt: Date): Date {
  const delayIndex = Math.max(0, Math.min(Math.trunc(attempts) - 1, INVOICE_RETRY_DELAYS_MS.length - 1));
  return new Date(lastAttemptAt.getTime() + INVOICE_RETRY_DELAYS_MS[delayIndex]);
}
