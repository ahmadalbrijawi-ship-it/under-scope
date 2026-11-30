import { Router, type IRouter } from "express";
import { ReplitConnectors } from "@replit/connectors-sdk";
import { desc, eq } from "drizzle-orm";
import {
  DEFAULT_UNDERSCOPE_CONTENT,
  serviceRequestInputSchema,
  serviceRequestSettingsSchema,
  serviceRequestStatusSchema,
  underScopeContentSchema,
} from "@workspace/api-zod";
import type { ServiceRequestSettings } from "@workspace/api-zod";
import { db } from "@workspace/db";
import { appSettingsTable, serviceRequestsTable } from "@workspace/db/schema";
import { requireAdmin } from "./admin.ts";
import {
  createServiceRequest,
  deliverServiceRequestNotification,
  updateServiceRequestStatus,
  createServiceRequestNotification,
  type ServiceRequestRepository,
} from "../underscope-service.ts";

const router: IRouter = Router();
router.use("/admin", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
const CONTENT_KEY = "underscope_site_content";
const REQUEST_SETTINGS_KEY = "underscope_service_request_settings";
const defaultRequestSettings: ServiceRequestSettings = { notificationEmail: "", fromEmail: "", siteUrl: "" };
const requestRateLimit = new Map<string, { count: number; resetAt: number }>();
const requestWindowMs = 15 * 60 * 1000;
const requestLimit = 5;

async function readOrSeedSetting(key: string, defaultValue: unknown) {
  try {
    await db.insert(appSettingsTable).values({
      key,
      value: JSON.stringify(defaultValue),
    }).onConflictDoNothing({ target: appSettingsTable.key });
    const [setting] = await db.select({ value: appSettingsTable.value })
      .from(appSettingsTable).where(eq(appSettingsTable.key, key)).limit(1);
    if (!setting) throw new Error("Unable to load site setting");
    return JSON.parse(setting.value) as unknown;
  } catch {
    return defaultValue;
  }
}

async function writeSetting(key: string, value: unknown) {
  await db.insert(appSettingsTable).values({
    key,
    value: JSON.stringify(value),
  }).onConflictDoUpdate({
    target: appSettingsTable.key,
    set: { value: JSON.stringify(value), updatedAt: new Date() },
  });
}

async function getRequestSettings() {
  return serviceRequestSettingsSchema.parse(await readOrSeedSetting(REQUEST_SETTINGS_KEY, defaultRequestSettings));
}

const requestRepository: ServiceRequestRepository = {
  async insert(input) {
    const [created] = await db.insert(serviceRequestsTable).values(input).returning({ id: serviceRequestsTable.id });
    if (!created) throw new Error("Unable to create service request");
    return created;
  },
  async updateStatus(id, status) {
    const [updated] = await db.update(serviceRequestsTable).set({ status, updatedAt: new Date() })
      .where(eq(serviceRequestsTable.id, id)).returning();
    return updated ?? null;
  },
  async updateNotification(id, status, error) {
    await db.update(serviceRequestsTable).set({
      notificationStatus: status,
      notificationError: error,
      updatedAt: new Date(),
    }).where(eq(serviceRequestsTable.id, id));
  },
};

async function sendRequestNotification(id: number) {
  const settings = await getRequestSettings();
  if (!settings.notificationEmail || !settings.fromEmail) throw new Error("Notification email settings are incomplete");
  const baseUrl = settings.siteUrl;
  if (!baseUrl) throw new Error("Admin site URL is not configured");
  const notification = createServiceRequestNotification(id, baseUrl);
  const connectors = new ReplitConnectors();
  const response = await connectors.proxy("resend", "/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      from: settings.fromEmail,
      to: [settings.notificationEmail],
      subject: `طلب خدمة جديد من أندر سكوب #${id}`,
      text: notification.text,
    }),
  });
  if (!response.ok) throw new Error("Notification delivery failed");
}

function allowSubmission(ip: string, now = Date.now()) {
  if (requestRateLimit.size > 2000) {
    for (const [key, limit] of requestRateLimit) {
      if (limit.resetAt <= now) requestRateLimit.delete(key);
    }
  }
  const current = requestRateLimit.get(ip);
  if (!current || current.resetAt <= now) {
    requestRateLimit.set(ip, { count: 1, resetAt: now + requestWindowMs });
    return true;
  }
  current.count += 1;
  if (current.count > requestLimit) return false;
  return true;
}

router.get("/site-content", async (_req, res) => {
  try {
    const content = underScopeContentSchema.parse(await readOrSeedSetting(CONTENT_KEY, DEFAULT_UNDERSCOPE_CONTENT));
    res.json(content);
  } catch {
    res.status(500).json({ error: "تعذر تحميل محتوى الموقع" });
  }
});

router.post("/service-requests", async (req, res) => {
  if (!allowSubmission(req.ip || req.socket.remoteAddress || "unknown")) {
    res.status(429).json({ error: "يرجى المحاولة لاحقًا" });
    return;
  }
  if (typeof req.body?.website === "string" && req.body.website.trim()) {
    res.status(202).json({ accepted: true });
    return;
  }
  const parsed = serviceRequestInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "بيانات الطلب غير صالحة", details: parsed.error.flatten() });
    return;
  }
  try {
    const result = await createServiceRequest(requestRepository, parsed.data, sendRequestNotification, (requestId, stage) => {
      req.log.warn({ requestId, stage }, "Service request saved but email notification step failed");
    });
    res.status(201).json({ id: result.id, notificationStatus: result.notificationSent ? "sent" : "failed" });
  } catch (error) {
    // Do not log raw ORM errors: SQL parameters contain private form data.
    const databaseError = error as { code?: unknown; cause?: { code?: unknown } } | null;
    const code = databaseError?.cause?.code ?? databaseError?.code;
    req.log.error({
      databaseCode: typeof code === "string" && /^[0-9A-Z]{5}$/.test(code) ? code : "unknown",
    }, "Service request insert failed");
    res.status(500).json({ error: "تعذر حفظ طلب الخدمة" });
  }
});

router.get("/admin/site-content", requireAdmin, async (_req, res) => {
  try {
    res.json(underScopeContentSchema.parse(await readOrSeedSetting(CONTENT_KEY, DEFAULT_UNDERSCOPE_CONTENT)));
  } catch {
    res.status(500).json({ error: "تعذر تحميل محتوى الموقع" });
  }
});

router.put("/admin/site-content", requireAdmin, async (req, res) => {
  const parsed = underScopeContentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "محتوى الموقع غير صالح", details: parsed.error.flatten() });
    return;
  }
  try {
    await writeSetting(CONTENT_KEY, parsed.data);
    res.json(parsed.data);
  } catch {
    res.status(500).json({ error: "تعذر حفظ محتوى الموقع" });
  }
});

router.get("/admin/service-requests", requireAdmin, async (_req, res) => {
  try {
    const requests = await db.select().from(serviceRequestsTable).orderBy(desc(serviceRequestsTable.createdAt));
    res.json(requests);
  } catch {
    res.status(500).json({ error: "تعذر تحميل طلبات الخدمة" });
  }
});

router.patch("/admin/service-requests/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const status = serviceRequestStatusSchema.safeParse(req.body?.status);
  if (!Number.isSafeInteger(id) || id < 1 || !status.success) {
    res.status(400).json({ error: "بيانات تحديث الطلب غير صالحة" });
    return;
  }
  try {
    const updated = await updateServiceRequestStatus(requestRepository, id, status.data);
    if (!updated) {
      res.status(404).json({ error: "الطلب غير موجود" });
      return;
    }
    res.json(updated);
  } catch {
    res.status(500).json({ error: "تعذر تحديث حالة الطلب" });
  }
});

router.post("/admin/service-requests/:id/notify", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    res.status(400).json({ error: "رقم الطلب غير صالح" });
    return;
  }
  try {
    const [existing] = await db.select({ id: serviceRequestsTable.id }).from(serviceRequestsTable)
      .where(eq(serviceRequestsTable.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: "الطلب غير موجود" });
      return;
    }
    await deliverServiceRequestNotification(requestRepository, id, sendRequestNotification, (requestId, stage) => {
      req.log.warn({ requestId, stage }, "Service request notification retry failed");
    });
    const [updated] = await db.select().from(serviceRequestsTable)
      .where(eq(serviceRequestsTable.id, id)).limit(1);
    if (!updated) {
      res.status(404).json({ error: "الطلب غير موجود" });
      return;
    }
    res.json(updated);
  } catch {
    res.status(500).json({ error: "تعذر إعادة إرسال الإشعار" });
  }
});

router.get("/admin/service-request-settings", requireAdmin, async (_req, res) => {
  try {
    res.json(await getRequestSettings());
  } catch {
    res.status(500).json({ error: "تعذر تحميل إعدادات الإشعارات" });
  }
});

router.patch("/admin/service-request-settings", requireAdmin, async (req, res) => {
  try {
    const current = await getRequestSettings();
    const parsed = serviceRequestSettingsSchema.safeParse({ ...current, ...req.body });
    if (!parsed.success) {
      res.status(400).json({ error: "إعدادات الإشعارات غير صالحة", details: parsed.error.flatten() });
      return;
    }
    await writeSetting(REQUEST_SETTINGS_KEY, parsed.data);
    res.json(parsed.data);
  } catch {
    res.status(500).json({ error: "تعذر حفظ إعدادات الإشعارات" });
  }
});

export default router;
