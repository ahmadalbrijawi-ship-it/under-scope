import type { ServiceRequestInput, ServiceRequestStatus } from "@workspace/api-zod";

export type ServiceRequestRepository = {
  insert(input: ServiceRequestInput): Promise<{ id: number }>;
  updateStatus(id: number, status: ServiceRequestStatus): Promise<unknown | null>;
  updateNotification(id: number, status: "pending" | "sent" | "failed", error: string | null): Promise<void>;
};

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
) {
  await repository.updateNotification(id, "pending", null);
  try {
    await send(id);
    await repository.updateNotification(id, "sent", null);
    return true;
  } catch {
    // Do not persist provider messages; they can contain recipient data.
    await repository.updateNotification(id, "failed", "Notification delivery failed");
    return false;
  }
}

export async function createServiceRequest(
  repository: ServiceRequestRepository,
  input: ServiceRequestInput,
  send: (id: number) => Promise<void>,
) {
  const created = await repository.insert(input);
  const notificationSent = await deliverServiceRequestNotification(repository, created.id, send);
  return { id: created.id, notificationSent };
}
