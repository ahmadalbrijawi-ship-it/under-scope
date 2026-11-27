import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import { db, serviceRequestsTable } from "@workspace/db";
import { serviceRequestInputSchema } from "../../../lib/api-zod/src/underscope.ts";
import { createServiceRequest, type ServiceRequestRepository } from "./underscope-service.ts";

test("real service request schema saves all fields when email fails, without retaining test data", async () => {
  const rollback = new Error("Rollback service request persistence test");
  await assert.rejects(db.transaction(async (tx) => {
    const input = serviceRequestInputSchema.parse({
      contactName: "Persistence test",
      companyName: "Persistence test establishment",
      tradeName: "Persistence test trade name",
      unifiedNationalNumber: "7000000000",
      commercialRegisterNumber: "1010101010",
      entityType: "شركة",
      businessActivity: "اختبار",
      city: "الخبر",
      nationalAddress: "عنوان اختبار غير حقيقي",
      employeeCount: 4,
      email: "persistence-test@example.invalid",
      phone: "+966550000000",
      preferredContact: "email",
      contactValue: "persistence-test@example.invalid",
      requestedService: "خدمة أخرى",
      serviceDetails: "Transaction rollback test; not a customer request.",
    });
    const repository: ServiceRequestRepository = {
      async insert(value) {
        const [row] = await tx.insert(serviceRequestsTable).values(value).returning({ id: serviceRequestsTable.id });
        return row;
      },
      async updateStatus() { return null; },
      async updateNotification(id, status, error) {
        await tx.update(serviceRequestsTable)
          .set({ notificationStatus: status, notificationError: error })
          .where(eq(serviceRequestsTable.id, id));
      },
    };
    const saved = await createServiceRequest(repository, input, async () => {
      throw new Error("Simulated email provider outage");
    });
    assert.equal(saved.notificationSent, false);
    const [row] = await tx.select().from(serviceRequestsTable).where(eq(serviceRequestsTable.id, saved.id));
    for (const [key, value] of Object.entries(input)) {
      assert.equal(row[key as keyof typeof row], value, `Saved field ${key}`);
    }
    assert.equal(row.notificationStatus, "failed");
    assert.equal(row.notificationError, "Notification delivery failed");
    assert.equal(row.status, "new");
    assert.ok(row.createdAt instanceof Date);
    throw rollback;
  }), (error) => error === rollback);
});
