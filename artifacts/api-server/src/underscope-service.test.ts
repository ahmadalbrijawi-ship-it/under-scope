import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_UNDERSCOPE_CONTENT,
  serviceRequestInputSchema,
  serviceRequestStatusSchema,
  underScopeContentSchema,
} from "../../../lib/api-zod/src/underscope.ts";
import {
  createServiceRequest,
  deliverServiceRequestNotification,
  createServiceRequestNotification,
  updateServiceRequestStatus,
  type ServiceRequestRepository,
} from "./underscope-service.ts";
import type { ServiceRequestInput } from "../../../lib/api-zod/src/underscope.ts";

const validInput: ServiceRequestInput = {
  contactName: "مسؤول المشروع",
  companyName: "شركة تجريبية",
  tradeName: "الاسم التجاري التجريبي",
  unifiedNationalNumber: "7000000000",
  commercialRegisterNumber: "1010101010",
  entityType: "شركة ذات مسؤولية محدودة",
  businessActivity: "إدارة المشاريع",
  city: "الخبر",
  nationalAddress: "عنوان وطني تجريبي",
  employeeCount: 12,
  email: "contact@example.com",
  phone: "+966 55 123 4567",
  preferredContact: "email",
  contactValue: "contact@example.com",
  requestedService: "إدارة سلاسل الإمداد",
  serviceDetails: "نحتاج إلى دعم في تجهيز المشروع.",
  website: "",
};

test("validates Under Scope site content and service request submissions", () => {
  assert.equal(underScopeContentSchema.safeParse(DEFAULT_UNDERSCOPE_CONTENT).success, true);
  assert.equal(serviceRequestInputSchema.safeParse(validInput).success, true);
  assert.equal(serviceRequestInputSchema.safeParse({ ...validInput, preferredContact: "phone", contactValue: "+966 55 123 4567" }).success, true);
  assert.equal(serviceRequestInputSchema.safeParse({ ...validInput, unifiedNationalNumber: undefined }).success, false);
  assert.equal(serviceRequestInputSchema.safeParse({ ...validInput, contactName: " " }).success, false);
  assert.equal(serviceRequestInputSchema.safeParse({ ...validInput, contactValue: "not-an-email" }).success, false);
  assert.equal(serviceRequestInputSchema.safeParse({ ...validInput, preferredContact: "fax" }).success, false);
  assert.equal(serviceRequestInputSchema.safeParse({ ...validInput, preferredContact: "phone", contactValue: "not-a-number" }).success, false);
  assert.equal(serviceRequestInputSchema.safeParse({ ...validInput, requestedService: "خدمة أخرى", serviceDetails: "" }).success, false);
  assert.equal(serviceRequestStatusSchema.safeParse("in_progress").success, true);
  assert.equal(serviceRequestStatusSchema.safeParse("deleted").success, false);
});

test("notification email contains only the request number and protected detail link", () => {
  const notification = createServiceRequestNotification(42, "https://underscope.sa");
  assert.equal(notification.adminUrl, "https://underscope.sa/admin/service-requests?request=42");
  assert.match(notification.text, /#42/);
  assert.match(notification.text, /request=42/);
  assert.doesNotMatch(notification.text, /7000000000|1010101010|عنوان وطني تجريبي|contact@example\.com/);
});

test("inserts a request and records notification failure without leaking provider errors", async () => {
  const updates: Array<{ status: string; error: string | null }> = [];
  let inserted: ServiceRequestInput | undefined;
  const repository: ServiceRequestRepository = {
    async insert(input) {
      inserted = input;
      return { id: 17 };
    },
    async updateStatus() {
      return null;
    },
    async updateNotification(_id, status, error) {
      updates.push({ status, error });
    },
  };
  const result = await createServiceRequest(repository, validInput, async () => {
    throw new Error("provider error: contact@example.com");
  });

  assert.equal(inserted?.contactName, validInput.contactName);
  assert.equal(inserted?.contactValue, validInput.contactValue);
  assert.deepEqual(result, { id: 17, notificationSent: false });
  assert.deepEqual(updates, [
    { status: "pending", error: null },
    { status: "failed", error: "Notification delivery failed" },
  ]);
});

test("updates service request statuses through the repository", async () => {
  const updates: Array<{ id: number; status: string }> = [];
  const repository: ServiceRequestRepository = {
    async insert() {
      return { id: 1 };
    },
    async updateStatus(id, status) {
      updates.push({ id, status });
      return { id, status };
    },
    async updateNotification() {},
  };
  const result = await updateServiceRequestStatus(repository, 42, "closed");
  assert.deepEqual(result, { id: 42, status: "closed" });
  assert.deepEqual(updates, [{ id: 42, status: "closed" }]);
});

test("notification retry reports failure and marks the request failed", async () => {
  const updates: Array<{ status: string; error: string | null }> = [];
  const repository: ServiceRequestRepository = {
    async insert() {
      return { id: 1 };
    },
    async updateStatus() {
      return null;
    },
    async updateNotification(_id, status, error) {
      updates.push({ status, error });
    },
  };
  const sent = await deliverServiceRequestNotification(repository, 1, async () => {
    throw new Error("provider failed");
  });
  assert.equal(sent, false);
  assert.equal(updates.at(-1)?.status, "failed");
  assert.equal(updates.at(-1)?.error, "Notification delivery failed");
});

test("saved request succeeds even if every notification status write fails", async () => {
  let inserts = 0;
  let sends = 0;
  const stages: string[] = [];
  const repository: ServiceRequestRepository = {
    async insert() { inserts += 1; return { id: 81 }; },
    async updateStatus() { return null; },
    async updateNotification() { throw new Error("database unavailable"); },
  };
  const result = await createServiceRequest(repository, validInput, async () => { sends += 1; }, (_id, stage) => stages.push(stage));
  assert.deepEqual(result, { id: 81, notificationSent: false });
  assert.equal(inserts, 1);
  assert.equal(sends, 0);
  assert.deepEqual(stages, ["prepare", "record_failed"]);
});

test("saved request succeeds when email fails and recording the failure also fails", async () => {
  const stages: string[] = [];
  const repository: ServiceRequestRepository = {
    async insert() { return { id: 82 }; },
    async updateStatus() { return null; },
    async updateNotification(_id, status) {
      if (status === "failed") throw new Error("database unavailable");
    },
  };
  const result = await createServiceRequest(repository, validInput, async () => { throw new Error("provider rejected"); }, (_id, stage) => stages.push(stage));
  assert.deepEqual(result, { id: 82, notificationSent: false });
  assert.deepEqual(stages, ["send", "record_failed"]);
});

test("accepted email stays successful if storing sent status fails", async () => {
  const repository: ServiceRequestRepository = {
    async insert() { return { id: 83 }; },
    async updateStatus() { return null; },
    async updateNotification(_id, status) {
      if (status === "sent") throw new Error("database unavailable");
    },
  };
  const result = await createServiceRequest(repository, validInput, async () => {});
  assert.deepEqual(result, { id: 83, notificationSent: true });
});

test("an actual insert failure still fails and never attempts notification", async () => {
  let notificationAttempted = false;
  const repository: ServiceRequestRepository = {
    async insert() { throw new Error("insert failed"); },
    async updateStatus() { return null; },
    async updateNotification() { notificationAttempted = true; },
  };
  await assert.rejects(createServiceRequest(repository, validInput, async () => { notificationAttempted = true; }), /insert failed/);
  assert.equal(notificationAttempted, false);
});
