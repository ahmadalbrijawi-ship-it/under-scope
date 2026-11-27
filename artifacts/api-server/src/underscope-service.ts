import type { ServiceRequestInput, ServiceRequestStatus } from "@workspace/api-zod";

export type ServiceRequestRepository = {
  insert(input: ServiceRequestInput): Promise<{ id: number }>;
  updateStatus(id: number, status: ServiceRequestStatus): Promise<unknown | null>;
  updateNotification(id: number, status: "pending" | "sent" | "failed", error: string | null): Promise<void>;
};

export type NotificationFailureStage = "prepare" | "send" | "record_sent" | "record_failed";
type ReportNotificationFailure = (id: number, stage: NotificationFailureStage) => void;

export function createServiceRequestAdminUrl(baseUrl: string, id: number) {
  const url = new URL("/admin/service-requests", baseUrl);
  url.searchParams.set("request", String(id));
  return url.toString();
}

export function createServiceRequestNotification(id: number, baseUrl: string) {
  const adminUrl = createServiceRequestAdminUrl(baseUrl, id);
  return {
    adminUrl,
    text: `طلب خدمة جديد #${id}\nافتح تفاصيل الطلب بعد تسجيل الدخول: ${adminUrl}`,
  };
}

export async function updateServiceRequestStatus(
  repository: ServiceRequestRepository,
  id: number,
  status: ServiceRequestStatus,
) {
  return repository.updateStatus(id, status);
}

export async function deliverServiceRequestNotification(
  repository: ServiceRequestRepository,
  id: number,
  send: (id: number) => Promise<void>,
  reportFailure?: ReportNotificationFailure,
) {
  let stage: NotificationFailureStage = "prepare";
  let sent = false;
  try {
    await repository.updateNotification(id, "pending", null);
    stage = "send";
    await send(id);
    sent = true;
    stage = "record_sent";
    await repository.updateNotification(id, "sent", null);
    return true;
  } catch {
    // The request is already saved. Notification errors, including failures to
    // record their status, must never make the visitor resubmit that request.
    reportFailure?.(id, stage);
    if (sent) return true;
    try {
      // Provider messages may contain personal data; persist a safe label only.
      await repository.updateNotification(id, "failed", "Notification delivery failed");
    } catch {
      reportFailure?.(id, "record_failed");
    }
    return false;
  }
}

export async function createServiceRequest(
  repository: ServiceRequestRepository,
  input: ServiceRequestInput,
  send: (id: number) => Promise<void>,
  reportFailure?: ReportNotificationFailure,
) {
  const created = await repository.insert(input);
  const notificationSent = await deliverServiceRequestNotification(repository, created.id, send, reportFailure);
  return { id: created.id, notificationSent };
}
