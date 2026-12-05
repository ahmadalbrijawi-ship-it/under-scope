import express, { Router, type IRouter, type NextFunction, type Request, type Response } from "express";
import { and, desc, eq, gte, inArray, isNull, lte, ne, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { z } from "zod/v4";
import { db } from "@workspace/db";
import {
  auditFindingsTable,
  attendanceLogsTable,
  complianceAuditsTable,
  contractRequestsTable,
  entitiesTable,
  financialEntriesTable,
  licensesTable,
  monthlyReportsTable,
  portalAuditLogTable,
  portalDocumentsTable,
  portalNotificationsTable,
  portalUsersTable,
  supportRequestsTable,
} from "@workspace/db/schema";
import { logger } from "../lib/logger.ts";
import { canDeleteContract, canDeletePortalUser, canUpdatePortalUser } from "../portal-management.ts";
import {
  canApproveContract,
  canIssueContractForSignature,
  finalizeContractText,
  matchesContractRepresentative,
} from "../contract-workflow.ts";
import { PortalDocumentStorage } from "../lib/portalDocumentStorage.ts";
import {
  canStorePortalDocument,
  maxPortalDocumentBytes,
  portalDocumentContentTypes,
  sanitizePortalDocumentFileName,
} from "../portal-document-validation.ts";
import {
  constantTimeEqual,
  createPortalSession,
  hashPortalPassword,
  readPortalSession,
  verifyPortalPassword,
  type PortalRole,
} from "../portal-auth.ts";

type PortalActor = {
  userId: number | null;
  fullName: string;
  email: string;
  role: PortalRole;
  entityId: number | null;
};

declare global {
  namespace Express {
    interface Request {
      portalActor?: PortalActor;
    }
  }
}

const router: IRouter = Router();
const cookieName = "under_scope_portal";
const secret = process.env.SESSION_SECRET ?? "development-session-secret";
const documents = new PortalDocumentStorage();
const roles: PortalRole[] = ["ceo", "inspector", "pro", "finance_ops", "client"];
const staffRoles: PortalRole[] = ["ceo", "inspector", "pro", "finance_ops"];
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const loginWindowMs = 15 * 60 * 1000;
const loginAttemptLimit = 10;
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Invalid date");
const optionalDate = dateSchema.nullable().optional();

const entityInput = z.object({
  name: z.string().trim().min(2).max(200),
  entityType: z.enum(["institution", "company"]),
  packageTier: z.enum(["5000_institution", "10000_company"]).optional(),
  zone: z.string().trim().max(200).default(""),
  commercialRegNo: z.string().trim().max(100).default(""),
  municipalityLicenseNo: z.string().trim().max(100).default(""),
  civilDefenseCertNo: z.string().trim().max(100).default(""),
  leaseExpiryDate: optionalDate,
  nationalAddress: z.string().trim().max(500).default(""),
  contactName: z.string().trim().max(200).default(""),
  contactEmail: z.string().trim().email().or(z.literal("")).default(""),
  contactPhone: z.string().trim().max(40).default(""),
  contractStatus: z.enum(["prospect", "active", "completed", "cancelled"]).default("prospect"),
  contractStartDate: optionalDate,
});
const userInput = z.object({
  fullName: z.string().trim().min(2).max(200),
  email: z.string().trim().email().max(320),
  password: z.string().min(12).max(200),
  role: z.enum(["ceo", "inspector", "pro", "finance_ops", "client"]),
  entityId: z.number().int().positive().nullable().optional(),
});
const licenseInput = z.object({
  entityId: z.number().int().positive(),
  title: z.string().trim().min(2).max(200),
  licenseType: z.string().trim().min(2).max(100),
  issueDate: optionalDate,
  expiryDate: dateSchema,
  proStatus: z.enum(["pending", "in_progress", "completed", "awaiting_client_payment"]).default("pending"),
  governmentFeesNote: z.string().trim().max(500).default("الرسوم الحكومية على العميل"),
  assignedProId: z.number().int().positive().nullable().optional(),
});
const auditInput = z.object({
  entityId: z.number().int().positive(),
  auditType: z.enum(["desk", "field"]),
  auditDate: dateSchema,
  summary: z.string().trim().max(5000).default(""),
  findings: z.array(z.object({
    severity: z.enum(["critical", "medium", "minor"]),
    description: z.string().trim().min(2).max(3000),
    photoUrls: z.array(z.string().max(300)).max(10).default([]),
  })).max(100).default([]),
});
const attendanceInput = z.object({
  entityId: z.number().int().positive(),
  employeeName: z.string().trim().min(2).max(200),
  logDate: dateSchema,
  checkIn: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  checkOut: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
  locationMethod: z.enum(["gps", "site", "manual"]).default("manual"),
  locationVerified: z.boolean().default(false),
  siteName: z.string().trim().max(200).default(""),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  lateMinutes: z.number().int().min(0).max(1440).default(0),
  absence: z.boolean().default(false),
  earlyDepartureMinutes: z.number().int().min(0).max(1440).default(0),
  overtimeMinutes: z.number().int().min(0).max(1440).default(0),
  notes: z.string().trim().max(2000).default(""),
});
const financeInput = z.object({
  entityId: z.number().int().positive(),
  entryType: z.enum(["income", "expense"]),
  category: z.string().trim().min(2).max(100),
  description: z.string().trim().min(2).max(1000),
  amount: z.number().finite().positive().max(100_000_000),
  entryDate: dateSchema,
  status: z.enum(["pending", "paid"]).default("pending"),
  invoiceNumber: z.string().trim().max(100).default(""),
});
const supportInput = z.object({
  entityId: z.number().int().positive().optional(),
  category: z.enum(["renewal", "document", "audit", "attendance", "finance", "other"]),
  subject: z.string().trim().min(3).max(200),
  description: z.string().trim().min(3).max(3000),
});
const contractRequestInput = z.object({
  representativeName: z.string().trim().min(2).max(200),
  representativeTitle: z.string().trim().max(120).default(""),
  requestedService: z.string().trim().min(5).max(3000),
  customerNotes: z.string().trim().max(2000).default(""),
});
const documentInput = z.object({
  entityId: z.number().int().positive(),
  documentType: z.string().trim().min(2).max(100),
  originalFileName: z.string().trim().min(1).max(255),
  contentType: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
  objectKey: z.string().min(1).max(500),
});

function cookieFrom(req: Request) {
  const value = req.headers.cookie?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`));
  return value?.slice(cookieName.length + 1);
}

function setSessionCookie(res: Response, role: PortalRole, subject: string) {
  const token = createPortalSession(subject, role, secret);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${cookieName}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=43200${secure}`);
}

function clearSessionCookie(res: Response) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${cookieName}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`);
}

async function actorFor(req: Request): Promise<PortalActor | null> {
  const session = readPortalSession(cookieFrom(req), secret);
  if (!session) return null;
  if (session.subject === "env-ceo" && session.role === "ceo") {
    return {
      userId: null,
      fullName: "مدير النظام",
      email: process.env.ADMIN_USERNAME ?? "",
      role: "ceo",
      entityId: null,
    };
  }
  const userId = Number(session.subject);
  if (!Number.isSafeInteger(userId) || userId < 1) return null;
  const [user] = await db.select({
    id: portalUsersTable.id,
    fullName: portalUsersTable.fullName,
    email: portalUsersTable.email,
    role: portalUsersTable.role,
    entityId: portalUsersTable.entityId,
    isActive: portalUsersTable.isActive,
  }).from(portalUsersTable).where(eq(portalUsersTable.id, userId)).limit(1);
  if (!user || !user.isActive || user.role !== session.role || !roles.includes(user.role as PortalRole)) return null;
  if (user.role === "client" && user.entityId === null) return null;
  return {
    userId: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role as PortalRole,
    entityId: user.entityId,
  };
}

function requirePortalRoles(...allowedRoles: PortalRole[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const actor = await actorFor(req);
    if (!actor) {
      res.status(401).json({ error: "يلزم تسجيل الدخول إلى البوابة." });
      return;
    }
    if (allowedRoles.length > 0 && !allowedRoles.includes(actor.role)) {
      res.status(403).json({ error: "ليس لديك صلاحية لهذا الإجراء." });
      return;
    }
    req.portalActor = actor;
    next();
  };
}

function actor(req: Request) {
  if (!req.portalActor) throw new Error("Portal middleware did not attach an actor");
  return req.portalActor;
}

function issueResult<T>(res: Response, parsed: z.ZodSafeParseResult<T>): parsed is z.ZodSafeParseError<T> {
  if (parsed.success) return false;
  res.status(400).json({ error: "البيانات المدخلة غير مكتملة أو غير صحيحة.", details: parsed.error?.issues });
  return true;
}

type PortalTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function recordAudit(
  tx: PortalTransaction,
  who: PortalActor,
  action: string,
  resource: string,
  resourceId: number | null,
  entityId: number | null,
  details: Record<string, unknown> = {},
) {
  await tx.insert(portalAuditLogTable).values({
    actorUserId: who.userId,
    actorName: who.fullName,
    actorRole: who.role,
    entityId,
    action,
    resource,
    resourceId,
    details,
  });
}

async function canAccessEntity(who: PortalActor, entityId: number) {
  if (who.role === "client") return who.entityId === entityId;
  if (who.role === "pro") {
    if (!who.userId) return false;
    const [assignment] = await db.select({ id: licensesTable.id }).from(licensesTable)
      .where(and(eq(licensesTable.entityId, entityId), eq(licensesTable.assignedProId, who.userId)))
      .limit(1);
    return Boolean(assignment);
  }
  const [entity] = await db.select({ id: entitiesTable.id }).from(entitiesTable).where(eq(entitiesTable.id, entityId)).limit(1);
  return Boolean(entity);
}

async function assignedEntityIds(userId: number) {
  const assignments = await db.select({ entityId: licensesTable.entityId }).from(licensesTable)
    .where(eq(licensesTable.assignedProId, userId));
  return [...new Set(assignments.map(({ entityId }) => entityId))];
}

function todayInRiyadh(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh" }).format(now);
}

function dayDifference(later: string, earlier: string) {
  return Math.floor((Date.parse(`${later}T00:00:00Z`) - Date.parse(`${earlier}T00:00:00Z`)) / 86_400_000);
}

function sumAmounts(rows: Array<{ amount: string; entryType: string; status: string }>, type: string, status?: string) {
  return rows.filter((row) => row.entryType === type && (!status || row.status === status))
    .reduce((sum, row) => sum + Number(row.amount), 0);
}

function recordLoginFailure(ip: string, now = Date.now()) {
  if (loginAttempts.size > 2000) {
    for (const [key, attempts] of loginAttempts) {
      if (attempts.resetAt <= now) loginAttempts.delete(key);
    }
  }
  const current = loginAttempts.get(ip);
  if (!current || current.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + loginWindowMs });
    return;
  }
  current.count += 1;
}

router.post("/portal/login", async (req, res) => {
  const ip = req.ip || "unknown";
  const attempts = loginAttempts.get(ip);
  if (attempts && attempts.resetAt > Date.now() && attempts.count >= loginAttemptLimit) {
    res.status(429).json({ error: "محاولات دخول كثيرة. حاول مجددًا بعد 15 دقيقة." });
    return;
  }
  const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!username || !password) {
    res.status(400).json({ error: "أدخل اسم المستخدم وكلمة المرور." });
    return;
  }
  const adminUser = process.env.ADMIN_USERNAME ?? "";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "";
  if (adminUser && adminPassword && constantTimeEqual(username, adminUser) && constantTimeEqual(password, adminPassword)) {
    loginAttempts.delete(ip);
    setSessionCookie(res, "ceo", "env-ceo");
    res.json({ authenticated: true, user: { fullName: "مدير النظام", email: adminUser, role: "ceo", entityId: null } });
    return;
  }
  const email = username.toLowerCase();
  const [user] = await db.select().from(portalUsersTable).where(eq(portalUsersTable.email, email)).limit(1);
  if (!user || !user.isActive || !(await verifyPortalPassword(password, user.passwordHash))) {
    recordLoginFailure(ip);
    const updatedAttempts = loginAttempts.get(ip);
    res.status(updatedAttempts && updatedAttempts.count >= loginAttemptLimit ? 429 : 401)
      .json({ error: updatedAttempts && updatedAttempts.count >= loginAttemptLimit ? "محاولات دخول كثيرة. حاول مجددًا بعد 15 دقيقة." : "اسم المستخدم أو كلمة المرور غير صحيحة." });
    return;
  }
  if (!roles.includes(user.role as PortalRole) || (user.role === "client" && user.entityId === null)) {
    res.status(403).json({ error: "الحساب غير مهيأ لدخول البوابة." });
    return;
  }
  loginAttempts.delete(ip);
  setSessionCookie(res, user.role as PortalRole, String(user.id));
  res.json({
    authenticated: true,
    user: { fullName: user.fullName, email: user.email, role: user.role, entityId: user.entityId },
  });
});

router.get("/portal/session", async (req, res) => {
  const user = await actorFor(req);
  res.json({ authenticated: Boolean(user), user });
});

router.post("/portal/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ authenticated: false });
});

router.get("/portal/overview", requirePortalRoles(...staffRoles), async (req, res) => {
  const who = actor(req);
  const proEntityIds = who.role === "pro" && who.userId ? await assignedEntityIds(who.userId) : [];
  const [entities, licenses, findings, attendance, finance, notifications] = await Promise.all([
    db.select().from(entitiesTable).where(who.role === "client" ? eq(entitiesTable.id, who.entityId!) : who.role === "pro" ? inArray(entitiesTable.id, proEntityIds) : undefined),
    db.select().from(licensesTable).where(who.role === "client" ? eq(licensesTable.entityId, who.entityId!) : who.role === "pro" ? inArray(licensesTable.assignedProId, [who.userId!]) : undefined),
    db.select().from(auditFindingsTable).where(who.role === "client" ? eq(auditFindingsTable.entityId, who.entityId!) : who.role === "pro" ? inArray(auditFindingsTable.entityId, proEntityIds) : undefined),
    db.select().from(attendanceLogsTable).where(who.role === "client" ? eq(attendanceLogsTable.entityId, who.entityId!) : who.role === "pro" ? inArray(attendanceLogsTable.entityId, proEntityIds) : undefined),
    db.select().from(financialEntriesTable).where(who.role === "client" ? eq(financialEntriesTable.entityId, who.entityId!) : who.role === "pro" ? inArray(financialEntriesTable.entityId, proEntityIds) : undefined),
    who.userId ? db.select().from(portalNotificationsTable).where(eq(portalNotificationsTable.userId, who.userId)).orderBy(desc(portalNotificationsTable.createdAt)).limit(8) : Promise.resolve([]),
  ]);
  const today = todayInRiyadh();
  const month = today.slice(0, 7);
  const overdueRenewals = licenses.filter((item) => item.expiryDate < today);
  const renewalAlerts = licenses.filter((item) => item.expiryDate >= today && dayDifference(item.expiryDate, today) <= 45);
  const monthFinance = finance.filter((item) => item.entryDate.startsWith(month));
  const revenueCollected = sumAmounts(finance, "income", "paid");
  const monthlyIncome = sumAmounts(monthFinance, "income", "paid");
  const monthlyExpenses = sumAmounts(monthFinance, "expense", "paid");
  const attendanceAnomalies = attendance.filter((item) => item.absence || item.lateMinutes > 0 || item.earlyDepartureMinutes > 0).length;
  const openCritical = findings.filter((item) => item.severity === "critical" && item.status !== "closed").length;
  const clientsActive = entities.filter((item) => item.contractStatus === "active").length;
  const signedContracts = entities.filter((item) => item.contractStatus === "active" || item.contractStatus === "completed").length;
  res.json({
    goal: { target: 40, signedContracts, remaining: Math.max(0, 40 - signedContracts) },
    activeClients: clientsActive,
    totalClients: entities.length,
    revenueCollected,
    alerts: {
      criticalFindings: openCritical,
      overdueRenewals: overdueRenewals.length,
      upcomingRenewals: renewalAlerts.length,
      attendanceAnomalies,
    },
    monthlyFinance: { month, income: monthlyIncome, expenses: monthlyExpenses, net: monthlyIncome - monthlyExpenses },
    entity: who.role === "client" ? entities[0] ?? null : null,
    notifications,
  });
});

router.get("/portal/entities", requirePortalRoles(...staffRoles), async (req, res) => {
  const who = actor(req);
  const proEntityIds = who.role === "pro" && who.userId ? await assignedEntityIds(who.userId) : [];
  const rows = await db.select().from(entitiesTable)
    .where(who.role === "client" ? eq(entitiesTable.id, who.entityId!) : who.role === "pro" ? inArray(entitiesTable.id, proEntityIds) : undefined)
    .orderBy(desc(entitiesTable.createdAt));
  res.json(rows);
});

router.post("/portal/entities", requirePortalRoles("ceo"), async (req, res) => {
  const parsed = entityInput.safeParse(req.body);
  if (issueResult(res, parsed)) return;
  const packageTier = parsed.data.entityType === "institution" ? "5000_institution" : "10000_company";
  if (parsed.data.packageTier && parsed.data.packageTier !== packageTier) {
    res.status(400).json({ error: "الباقة لا تتوافق مع نوع المنشأة." });
    return;
  }
  const contractValue = parsed.data.entityType === "institution" ? "5000.00" : "10000.00";
  const who = actor(req);
  const [created] = await db.transaction(async (tx) => {
    const [entity] = await tx.insert(entitiesTable).values({ ...parsed.data, packageTier, contractValue }).returning();
    if (entity) await recordAudit(tx, who, "created", "entity", entity.id, entity.id);
    return [entity];
  });
  res.status(201).json(created);
});

router.patch("/portal/entities/:id", requirePortalRoles("ceo"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    res.status(400).json({ error: "معرّف المنشأة غير صالح." });
    return;
  }
  const parsed = entityInput.partial().safeParse(req.body);
  if (issueResult(res, parsed)) return;
  const patch = parsed.data;
  const [existing] = await db.select().from(entitiesTable).where(eq(entitiesTable.id, id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "المنشأة غير موجودة." });
    return;
  }
  const nextEntityType = patch.entityType ?? existing.entityType;
  const expectedTier = nextEntityType === "institution" ? "5000_institution" : "10000_company";
  if (patch.packageTier && patch.packageTier !== expectedTier) {
    res.status(400).json({ error: "الباقة لا تتوافق مع نوع المنشأة." });
    return;
  }
  const update: Partial<typeof entitiesTable.$inferInsert> = {
    ...patch,
    ...(patch.entityType ? {
      packageTier: expectedTier,
      contractValue: expectedTier === "5000_institution" ? "5000.00" : "10000.00",
    } : {}),
  };
  const [updated] = await db.transaction(async (tx) => {
    const [entity] = await tx.update(entitiesTable).set({ ...update, updatedAt: new Date() }).where(eq(entitiesTable.id, id)).returning();
    if (entity) await recordAudit(tx, actor(req), "updated", "entity", id, id);
    return [entity];
  });
  res.json(updated);
});

router.get("/portal/contracts", requirePortalRoles("ceo", "client"), async (req, res) => {
  const who = actor(req);
  const rows = await db.select({
    id: contractRequestsTable.id,
    entityId: contractRequestsTable.entityId,
    entityName: entitiesTable.name,
    entityType: entitiesTable.entityType,
    commercialRegNo: entitiesTable.commercialRegNo,
    nationalAddress: entitiesTable.nationalAddress,
    contactName: entitiesTable.contactName,
    contactEmail: entitiesTable.contactEmail,
    contactPhone: entitiesTable.contactPhone,
    packageValue: contractRequestsTable.packageValue,
    contractStartDate: contractRequestsTable.contractStartDate,
    contractEndDate: contractRequestsTable.contractEndDate,
    representativeName: contractRequestsTable.representativeName,
    representativeTitle: contractRequestsTable.representativeTitle,
    requestedService: contractRequestsTable.requestedService,
    customerNotes: contractRequestsTable.customerNotes,
    contractText: contractRequestsTable.contractText,
    status: contractRequestsTable.status,
    companyNote: contractRequestsTable.companyNote,
    clientSignatureName: contractRequestsTable.clientSignatureName,
    clientSignedAt: contractRequestsTable.clientSignedAt,
    approvedByName: contractRequestsTable.approvedByName,
    approvedAt: contractRequestsTable.approvedAt,
    archivedAt: contractRequestsTable.archivedAt,
    createdAt: contractRequestsTable.createdAt,
  }).from(contractRequestsTable)
    .innerJoin(entitiesTable, eq(contractRequestsTable.entityId, entitiesTable.id))
    .where(who.role === "client"
      ? and(eq(contractRequestsTable.entityId, who.entityId!), isNull(contractRequestsTable.archivedAt))
      : undefined)
    .orderBy(desc(contractRequestsTable.createdAt));
  res.json(rows);
});

router.post("/portal/contracts", requirePortalRoles("client"), async (req, res) => {
  const parsed = contractRequestInput.safeParse(req.body);
  if (issueResult(res, parsed)) return;
  const who = actor(req);
  if (!who.entityId) {
    res.status(403).json({ error: "حساب العميل غير مرتبط بمنشأة." });
    return;
  }
  const [created] = await db.transaction(async (tx) => {
    const [request] = await tx.insert(contractRequestsTable).values({
      ...parsed.data,
      entityId: who.entityId!,
      createdBy: who.userId,
    }).returning();
    if (request) await recordAudit(tx, who, "created", "contract_request", request.id, request.entityId);
    return [request];
  });
  if (!created) throw new Error("Failed to create contract request");
  res.status(201).json(created);
});

router.post("/portal/contracts/:id/sign", requirePortalRoles("client"), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = z.object({
    signatureName: z.string().trim().min(2).max(200),
    acceptedTerms: z.literal(true),
  }).safeParse(req.body);
  if (!Number.isSafeInteger(id) || id < 1 || issueResult(res, parsed)) {
    if (!res.headersSent) res.status(400).json({ error: "بيانات التوقيع غير صالحة." });
    return;
  }
  const who = actor(req);
  const [existing] = await db.select().from(contractRequestsTable)
    .where(and(eq(contractRequestsTable.id, id), eq(contractRequestsTable.entityId, who.entityId!))).limit(1);
  if (!existing || existing.status !== "awaiting_client_signature") {
    res.status(404).json({ error: "العقد غير متاح للتوقيع." });
    return;
  }
  if (!matchesContractRepresentative(existing.representativeName, parsed.data.signatureName)) {
    res.status(400).json({ error: "اكتب اسم ممثل المنشأة نفسه المسجل في الطلب." });
    return;
  }
  const [updated] = await db.transaction(async (tx) => {
    const [request] = await tx.update(contractRequestsTable).set({
      clientSignatureName: parsed.data.signatureName.trim(),
      clientSignedAt: new Date(),
      status: "client_signed",
      updatedAt: new Date(),
    }).where(and(
      eq(contractRequestsTable.id, id),
      eq(contractRequestsTable.entityId, who.entityId!),
      eq(contractRequestsTable.status, "awaiting_client_signature"),
    )).returning();
    if (request) await recordAudit(tx, who, "signed", "contract_request", id, request.entityId, {
      signer: request.clientSignatureName,
    });
    return [request];
  });
  if (!updated) {
    res.status(409).json({ error: "تم تحديث حالة العقد. حدّث الصفحة وحاول مجددًا." });
    return;
  }
  res.json(updated);
});

router.patch("/portal/contracts/:id", requirePortalRoles("ceo"), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = z.object({
    status: z.enum(["awaiting_client_signature", "approved", "rejected"]).optional(),
    contractText: z.string().trim().min(50).max(20000).optional(),
    packageValue: z.number().finite().positive().max(100_000_000).optional(),
    contractStartDate: dateSchema.optional(),
    contractEndDate: dateSchema.optional(),
    contractReviewed: z.literal(true).optional(),
    approvalName: z.string().trim().min(2).max(200).optional(),
    approvalConfirmed: z.literal(true).optional(),
    archived: z.boolean().optional(),
    companyNote: z.string().trim().max(2000).optional(),
  }).refine((value) => Object.keys(value).length > 0
    && (value.archived === undefined || Object.keys(value).length === 1)).safeParse(req.body);
  if (!Number.isSafeInteger(id) || id < 1 || issueResult(res, parsed)) {
    if (!res.headersSent) res.status(400).json({ error: "بيانات طلب العقد غير صالحة." });
    return;
  }
  const who = actor(req);
  const [existing] = await db.select()
    .from(contractRequestsTable).where(eq(contractRequestsTable.id, id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "طلب العقد غير موجود." });
    return;
  }
  if (existing.archivedAt && parsed.data.archived !== false) {
    res.status(409).json({ error: "استعد العقد من الأرشيف قبل تعديله." });
    return;
  }
  if (parsed.data.contractText !== undefined && existing.status !== "pending_review") {
    res.status(409).json({ error: "لا يمكن تعديل نص العقد بعد إرساله للعميل." });
    return;
  }
  if ((parsed.data.packageValue !== undefined
    || parsed.data.contractStartDate !== undefined
    || parsed.data.contractEndDate !== undefined)
    && existing.status !== "pending_review") {
    res.status(409).json({ error: "لا يمكن تعديل قيمة الباقة أو مدة العقد بعد إرساله للعميل." });
    return;
  }
  if (parsed.data.status === "awaiting_client_signature"
    && (!canIssueContractForSignature(
      existing.status,
      parsed.data.contractText ?? existing.contractText,
      parsed.data.packageValue ?? existing.packageValue,
      parsed.data.contractStartDate ?? existing.contractStartDate,
      parsed.data.contractEndDate ?? existing.contractEndDate,
    ) || parsed.data.contractReviewed !== true)) {
    res.status(409).json({ error: "راجع نص العقد كاملًا وأدخل قيمة الباقة وتاريخي البداية والنهاية بشكل صحيح قبل الإرسال." });
    return;
  }
  if (parsed.data.status === "approved"
    && (!canApproveContract(existing.status, parsed.data.approvalName ?? "") || parsed.data.approvalConfirmed !== true)) {
    res.status(409).json({ error: "لا يمكن اعتماد العقد قبل توقيع العميل، ويلزم اسم المفوض عن الشركة." });
    return;
  }
  if (parsed.data.status === "rejected" && !["pending_review", "client_signed"].includes(existing.status)) {
    res.status(409).json({ error: "لا يمكن رفض العقد في مرحلته الحالية." });
    return;
  }
  const values = {
    ...(parsed.data.status === "awaiting_client_signature" ? {
      contractText: finalizeContractText(
        parsed.data.contractText ?? existing.contractText,
        parsed.data.packageValue ?? Number(existing.packageValue),
        parsed.data.contractStartDate ?? existing.contractStartDate!,
        parsed.data.contractEndDate ?? existing.contractEndDate!,
      ),
    } : parsed.data.contractText !== undefined ? { contractText: parsed.data.contractText } : {}),
    ...(parsed.data.packageValue !== undefined ? { packageValue: parsed.data.packageValue.toFixed(2) } : {}),
    ...(parsed.data.contractStartDate !== undefined ? { contractStartDate: parsed.data.contractStartDate } : {}),
    ...(parsed.data.contractEndDate !== undefined ? { contractEndDate: parsed.data.contractEndDate } : {}),
    ...(parsed.data.companyNote !== undefined ? { companyNote: parsed.data.companyNote } : {}),
    ...(parsed.data.status !== undefined ? { status: parsed.data.status } : {}),
    ...(parsed.data.status === "approved" ? {
      approvedByName: parsed.data.approvalName!,
      approvedAt: new Date(),
    } : {}),
    ...(parsed.data.archived !== undefined ? {
      archivedAt: parsed.data.archived ? new Date() : null,
    } : {}),
    updatedAt: new Date(),
  };
  const [updated] = await db.transaction(async (tx) => {
    const [request] = await tx.update(contractRequestsTable).set(values)
      .where(eq(contractRequestsTable.id, id)).returning();
    if (request) await recordAudit(
      tx,
      who,
      parsed.data.archived === true ? "archived" : parsed.data.archived === false ? "restored" : "updated",
      "contract_request",
      id,
      request.entityId,
      { status: request.status, approvedByName: request.approvedByName },
    );
    return [request];
  });
  if (!updated) throw new Error("Failed to update contract request");
  res.json(updated);
});

router.delete("/portal/contracts/:id", requirePortalRoles("ceo"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    res.status(400).json({ error: "معرّف العقد غير صالح." });
    return;
  }
  const [existing] = await db.select({
    status: contractRequestsTable.status,
    clientSignedAt: contractRequestsTable.clientSignedAt,
    approvedAt: contractRequestsTable.approvedAt,
    entityId: contractRequestsTable.entityId,
  }).from(contractRequestsTable).where(eq(contractRequestsTable.id, id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "طلب العقد غير موجود." });
    return;
  }
  if (!canDeleteContract(existing.status, existing.clientSignedAt, existing.approvedAt)) {
    res.status(409).json({ error: "لا يمكن حذف عقد وُقّع أو اعتُمد؛ يمكنك أرشفته بدلًا من ذلك." });
    return;
  }
  const who = actor(req);
  const [deleted] = await db.transaction(async (tx) => {
    const [request] = await tx.delete(contractRequestsTable).where(and(
      eq(contractRequestsTable.id, id),
      inArray(contractRequestsTable.status, ["pending_review", "rejected"]),
      isNull(contractRequestsTable.clientSignedAt),
      isNull(contractRequestsTable.approvedAt),
    )).returning({ entityId: contractRequestsTable.entityId });
    if (request) await recordAudit(tx, who, "deleted", "contract_request", id, request.entityId);
    return [request];
  });
  if (!deleted) {
    res.status(409).json({ error: "تغيرت حالة العقد؛ حدّث الصفحة قبل الحذف." });
    return;
  }
  res.status(204).end();
});

router.get("/portal/users", requirePortalRoles("ceo"), async (_req, res) => {
  const users = await db.select({
    id: portalUsersTable.id,
    fullName: portalUsersTable.fullName,
    email: portalUsersTable.email,
    role: portalUsersTable.role,
    entityId: portalUsersTable.entityId,
    isActive: portalUsersTable.isActive,
    createdAt: portalUsersTable.createdAt,
  }).from(portalUsersTable).orderBy(desc(portalUsersTable.createdAt));
  res.json(users);
});

router.post("/portal/users", requirePortalRoles("ceo"), async (req, res) => {
  const parsed = userInput.safeParse(req.body);
  if (issueResult(res, parsed)) return;
  const input = parsed.data;
  const entityId = input.role === "client" ? input.entityId : null;
  if (input.role === "client" && !entityId) {
    res.status(400).json({ error: "يجب ربط حساب العميل بمنشأة." });
    return;
  }
  if (entityId && !(await canAccessEntity(actor(req), entityId))) {
    res.status(400).json({ error: "المنشأة المحددة غير موجودة." });
    return;
  }
  const email = input.email.toLowerCase();
  const [existing] = await db.select({ id: portalUsersTable.id }).from(portalUsersTable).where(eq(portalUsersTable.email, email)).limit(1);
  if (existing) {
    res.status(409).json({ error: "يوجد حساب بهذا البريد الإلكتروني." });
    return;
  }
  const passwordHash = await hashPortalPassword(input.password);
  const [created] = await db.transaction(async (tx) => {
    const [user] = await tx.insert(portalUsersTable).values({
      fullName: input.fullName,
      email,
      passwordHash,
      role: input.role,
      entityId: entityId ?? null,
    }).returning();
    if (user) await recordAudit(tx, actor(req), "created", "user", user.id, user.entityId, { role: user.role });
    return [user];
  });
  if (!created) throw new Error("Failed to create portal user");
  res.status(201).json({
    id: created.id,
    fullName: created.fullName,
    email: created.email,
    role: created.role,
    entityId: created.entityId,
    isActive: created.isActive,
    createdAt: created.createdAt,
  });
});

router.patch("/portal/users/:id", requirePortalRoles("ceo"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    res.status(400).json({ error: "معرّف المستخدم غير صالح." });
    return;
  }
  const patchSchema = z.object({
    fullName: z.string().trim().min(2).max(200).optional(),
    role: z.enum(["ceo", "inspector", "pro", "finance_ops", "client"]).optional(),
    entityId: z.number().int().positive().nullable().optional(),
    isActive: z.boolean().optional(),
    password: z.string().min(12).max(200).optional(),
  });
  const parsed = patchSchema.safeParse(req.body);
  if (issueResult(res, parsed)) return;
  const [existing] = await db.select().from(portalUsersTable).where(eq(portalUsersTable.id, id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "المستخدم غير موجود." });
    return;
  }
  if (!canUpdatePortalUser(existing.role, parsed.data.role, parsed.data.isActive)) {
    res.status(409).json({ error: "لا يمكن تغيير دور حساب المدير أو إيقافه." });
    return;
  }
  const nextRole = parsed.data.role ?? existing.role;
  const nextEntityId = nextRole === "client" ? parsed.data.entityId ?? existing.entityId : null;
  if (nextRole === "client" && !nextEntityId) {
    res.status(400).json({ error: "يجب ربط حساب العميل بمنشأة." });
    return;
  }
  if (nextEntityId && !(await canAccessEntity(actor(req), nextEntityId))) {
    res.status(400).json({ error: "المنشأة المحددة غير موجودة." });
    return;
  }
  const update: Partial<typeof portalUsersTable.$inferInsert> = {
    ...(parsed.data.fullName !== undefined ? { fullName: parsed.data.fullName } : {}),
    ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
    ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
    entityId: nextEntityId,
    updatedAt: new Date(),
  };
  if (parsed.data.password) update.passwordHash = await hashPortalPassword(parsed.data.password);
  const [updated] = await db.transaction(async (tx) => {
    const [user] = await tx.update(portalUsersTable).set(update).where(eq(portalUsersTable.id, id)).returning();
    if (user) await recordAudit(tx, actor(req), "updated", "user", id, user.entityId, {
      role: user.role,
      isActive: user.isActive,
      passwordReset: Boolean(parsed.data.password),
    });
    return [user];
  });
  if (!updated) throw new Error("Failed to update portal user");
  res.json({
    id: updated.id,
    fullName: updated.fullName,
    email: updated.email,
    role: updated.role,
    entityId: updated.entityId,
    isActive: updated.isActive,
    createdAt: updated.createdAt,
  });
});

router.delete("/portal/users/:id", requirePortalRoles("ceo"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    res.status(400).json({ error: "معرّف المستخدم غير صالح." });
    return;
  }
  const [existing] = await db.select({
    role: portalUsersTable.role,
    isActive: portalUsersTable.isActive,
    entityId: portalUsersTable.entityId,
  }).from(portalUsersTable).where(eq(portalUsersTable.id, id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "المستخدم غير موجود." });
    return;
  }
  if (!canDeletePortalUser(existing.role, existing.isActive)) {
    res.status(409).json({
      error: existing.role === "ceo"
        ? "لا يمكن حذف حساب مدير النظام."
        : "أوقف الحساب أولًا قبل حذفه.",
    });
    return;
  }
  const who = actor(req);
  const [deleted] = await db.transaction(async (tx) => {
    const [account] = await tx.delete(portalUsersTable).where(and(
      eq(portalUsersTable.id, id),
      eq(portalUsersTable.isActive, false),
      ne(portalUsersTable.role, "ceo"),
    )).returning({ id: portalUsersTable.id, role: portalUsersTable.role, entityId: portalUsersTable.entityId });
    if (account) await recordAudit(tx, who, "deleted", "user", account.id, account.entityId, { role: account.role });
    return [account];
  });
  if (!deleted) {
    res.status(409).json({ error: "تغيرت حالة الحساب؛ حدّث الصفحة قبل الحذف." });
    return;
  }
  res.status(204).end();
});

router.get("/portal/licenses", requirePortalRoles(...roles), async (req, res) => {
  const who = actor(req);
  const where = who.role === "client"
    ? eq(licensesTable.entityId, who.entityId!)
    : who.role === "pro" && who.userId
      ? eq(licensesTable.assignedProId, who.userId)
      : undefined;
  const rows = await db.select({ license: licensesTable, entityName: entitiesTable.name })
    .from(licensesTable)
    .innerJoin(entitiesTable, eq(entitiesTable.id, licensesTable.entityId))
    .where(where)
    .orderBy(licensesTable.expiryDate);
  res.json(rows.map(({ license, entityName }) => ({
    ...license,
    entityName,
    daysUntilExpiry: dayDifference(license.expiryDate, todayInRiyadh()),
  })));
});

router.post("/portal/licenses", requirePortalRoles("ceo"), async (req, res) => {
  const parsed = licenseInput.safeParse(req.body);
  if (issueResult(res, parsed)) return;
  const who = actor(req);
  if (!(await canAccessEntity(who, parsed.data.entityId))) {
    res.status(404).json({ error: "المنشأة غير موجودة." });
    return;
  }
  const assignedProId = parsed.data.assignedProId ?? null;
  const [created] = await db.transaction(async (tx) => {
    const [license] = await tx.insert(licensesTable).values({
      ...parsed.data,
      assignedProId,
      alert45Sent: false,
      alert15Sent: false,
    }).returning();
    if (license) await recordAudit(tx, who, "created", "license", license.id, license.entityId);
    return [license];
  });
  res.status(201).json(created);
});

router.patch("/portal/licenses/:id", requirePortalRoles("ceo", "pro"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    res.status(400).json({ error: "معرّف الترخيص غير صالح." });
    return;
  }
  const parsed = licenseInput.partial().omit({ entityId: true }).safeParse(req.body);
  if (issueResult(res, parsed)) return;
  const [existing] = await db.select().from(licensesTable).where(eq(licensesTable.id, id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "الترخيص غير موجود." });
    return;
  }
  const who = actor(req);
  const patch = parsed.data;
  if (who.role === "pro" && existing.assignedProId !== who.userId) {
    res.status(403).json({ error: "يمكنك تحديث التراخيص المسندة إليك فقط." });
    return;
  }
  const [updated] = await db.transaction(async (tx) => {
    const [license] = await tx.update(licensesTable).set({
      ...patch,
      ...(who.role === "pro" ? { assignedProId: who.userId } : {}),
      ...(patch.expiryDate && patch.expiryDate !== existing.expiryDate ? { alert45Sent: false, alert15Sent: false } : {}),
      updatedAt: new Date(),
    }).where(eq(licensesTable.id, id)).returning();
    if (license) await recordAudit(tx, who, "updated", "license", id, license.entityId);
    return [license];
  });
  res.json(updated);
});

router.get("/portal/audits", requirePortalRoles(...staffRoles), async (req, res) => {
  const who = actor(req);
  if (who.role === "pro") {
    res.status(403).json({ error: "هذا الدور لا يملك صلاحية الاطلاع على التدقيق." });
    return;
  }
  const audits = await db.select({ audit: complianceAuditsTable, entityName: entitiesTable.name })
    .from(complianceAuditsTable)
    .innerJoin(entitiesTable, eq(entitiesTable.id, complianceAuditsTable.entityId))
    .where(who.role === "client" ? eq(complianceAuditsTable.entityId, who.entityId!) : undefined)
    .orderBy(desc(complianceAuditsTable.auditDate));
  const ids = audits.map(({ audit }) => audit.id);
  const findings = ids.length ? await db.select().from(auditFindingsTable).where(inArray(auditFindingsTable.auditId, ids)) : [];
  res.json(audits.map(({ audit, entityName }) => ({
    ...audit,
    entityName,
    findings: findings.filter((finding) => finding.auditId === audit.id),
  })));
});

router.post("/portal/audits", requirePortalRoles("ceo", "inspector"), async (req, res) => {
  const parsed = auditInput.safeParse(req.body);
  if (issueResult(res, parsed)) return;
  const who = actor(req);
  if (!(await canAccessEntity(who, parsed.data.entityId))) {
    res.status(404).json({ error: "المنشأة غير موجودة." });
    return;
  }
  const documentIds = [...new Set(parsed.data.findings.flatMap((finding) => finding.photoUrls).map(Number))];
  if (documentIds.some((id) => !Number.isSafeInteger(id) || id < 1)) {
    res.status(400).json({ error: "مرجع إحدى صور التدقيق غير صالح." });
    return;
  }
  if (documentIds.length) {
    const matched = await db.select({ id: portalDocumentsTable.id }).from(portalDocumentsTable)
      .where(and(eq(portalDocumentsTable.entityId, parsed.data.entityId), inArray(portalDocumentsTable.id, documentIds)));
    if (matched.length !== documentIds.length) {
      res.status(400).json({ error: "يجب أن تكون صور التدقيق مرفوعة إلى ملف المنشأة نفسها." });
      return;
    }
  }
  const created = await db.transaction(async (tx) => {
    const [audit] = await tx.insert(complianceAuditsTable).values({
      entityId: parsed.data.entityId,
      auditType: parsed.data.auditType,
      auditDate: parsed.data.auditDate,
      inspectorId: who.userId,
      summary: parsed.data.summary,
    }).returning();
    if (!audit) throw new Error("Failed to create audit");
    const findings = parsed.data.findings.length
      ? await tx.insert(auditFindingsTable).values(parsed.data.findings.map((finding) => ({
        auditId: audit.id,
        entityId: parsed.data.entityId,
        severity: finding.severity,
        description: finding.description,
        photoUrls: finding.photoUrls,
      }))).returning()
      : [];
    await recordAudit(tx, who, "created", "compliance_audit", audit.id, audit.entityId, { findings: findings.length });
    return { ...audit, findings };
  });
  res.status(201).json(created);
});

router.patch("/portal/audit-findings/:id", requirePortalRoles("ceo", "inspector"), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = z.object({
    status: z.enum(["open", "in_progress", "closed"]).optional(),
    closureNote: z.string().trim().max(2000).optional(),
  }).safeParse(req.body);
  if (!Number.isSafeInteger(id) || id < 1 || issueResult(res, parsed)) {
    if (!res.headersSent) res.status(400).json({ error: "بيانات الملاحظة غير صالحة." });
    return;
  }
  const [updated] = await db.transaction(async (tx) => {
    const [finding] = await tx.update(auditFindingsTable).set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(auditFindingsTable.id, id)).returning();
    if (finding) await recordAudit(tx, actor(req), "updated", "audit_finding", id, finding.entityId, { status: finding.status });
    return [finding];
  });
  if (!updated) {
    res.status(404).json({ error: "الملاحظة غير موجودة." });
    return;
  }
  res.json(updated);
});

router.get("/portal/attendance", requirePortalRoles("ceo", "finance_ops"), async (req, res) => {
  const who = actor(req);
  const rows = await db.select({ log: attendanceLogsTable, entityName: entitiesTable.name })
    .from(attendanceLogsTable)
    .innerJoin(entitiesTable, eq(entitiesTable.id, attendanceLogsTable.entityId))
    .where(who.role === "client" ? eq(attendanceLogsTable.entityId, who.entityId!) : undefined)
    .orderBy(desc(attendanceLogsTable.logDate), desc(attendanceLogsTable.id))
    .limit(500);
  res.json(rows.map(({ log, entityName }) => ({ ...log, entityName })));
});

router.post("/portal/attendance", requirePortalRoles("ceo", "finance_ops"), async (req, res) => {
  const parsed = attendanceInput.safeParse(req.body);
  if (issueResult(res, parsed)) return;
  if (!(await canAccessEntity(actor(req), parsed.data.entityId))) {
    res.status(404).json({ error: "المنشأة غير موجودة." });
    return;
  }
  const [created] = await db.transaction(async (tx) => {
    const [log] = await tx.insert(attendanceLogsTable).values({
      ...parsed.data,
      latitude: parsed.data.latitude === undefined ? null : parsed.data.latitude === null ? null : String(parsed.data.latitude),
      longitude: parsed.data.longitude === undefined ? null : parsed.data.longitude === null ? null : String(parsed.data.longitude),
    }).returning();
    if (log) await recordAudit(tx, actor(req), "created", "attendance_log", log.id, log.entityId);
    return [log];
  });
  res.status(201).json(created);
});

router.patch("/portal/attendance/:id", requirePortalRoles("ceo", "finance_ops"), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = attendanceInput.partial().omit({ entityId: true }).safeParse(req.body);
  if (!Number.isSafeInteger(id) || id < 1 || issueResult(res, parsed)) {
    if (!res.headersSent) res.status(400).json({ error: "بيانات الحضور غير صالحة." });
    return;
  }
  const { latitude, longitude, ...values } = parsed.data;
  const update: Partial<typeof attendanceLogsTable.$inferInsert> = {
    ...values,
    ...(latitude !== undefined ? { latitude: latitude === null ? null : String(latitude) } : {}),
    ...(longitude !== undefined ? { longitude: longitude === null ? null : String(longitude) } : {}),
    updatedAt: new Date(),
  };
  const [updated] = await db.transaction(async (tx) => {
    const [log] = await tx.update(attendanceLogsTable).set(update).where(eq(attendanceLogsTable.id, id)).returning();
    if (log) await recordAudit(tx, actor(req), "updated", "attendance_log", id, log.entityId);
    return [log];
  });
  if (!updated) {
    res.status(404).json({ error: "سجل الحضور غير موجود." });
    return;
  }
  res.json(updated);
});

router.get("/portal/finance", requirePortalRoles("ceo", "finance_ops"), async (req, res) => {
  const who = actor(req);
  const rows = await db.select().from(financialEntriesTable)
    .where(who.role === "client" ? eq(financialEntriesTable.entityId, who.entityId!) : undefined)
    .orderBy(desc(financialEntriesTable.entryDate), desc(financialEntriesTable.id))
    .limit(1000);
  if (who.role === "client") {
    res.json({
      summary: {
        collected: sumAmounts(rows, "income", "paid"),
        receivables: sumAmounts(rows, "income", "pending"),
        expenses: sumAmounts(rows, "expense", "paid"),
        payables: sumAmounts(rows, "expense", "pending"),
      },
    });
    return;
  }
  res.json(rows);
});

router.post("/portal/finance", requirePortalRoles("ceo", "finance_ops"), async (req, res) => {
  const parsed = financeInput.safeParse(req.body);
  if (issueResult(res, parsed)) return;
  if (!(await canAccessEntity(actor(req), parsed.data.entityId))) {
    res.status(404).json({ error: "المنشأة غير موجودة." });
    return;
  }
  const [created] = await db.transaction(async (tx) => {
    const [entry] = await tx.insert(financialEntriesTable).values({
      ...parsed.data,
      amount: parsed.data.amount.toFixed(2),
      createdBy: actor(req).userId,
    }).returning();
    if (entry) await recordAudit(tx, actor(req), "created", "financial_entry", entry.id, entry.entityId);
    return [entry];
  });
  res.status(201).json(created);
});

router.patch("/portal/finance/:id", requirePortalRoles("ceo", "finance_ops"), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = financeInput.partial().omit({ entityId: true }).safeParse(req.body);
  if (!Number.isSafeInteger(id) || id < 1 || issueResult(res, parsed)) {
    if (!res.headersSent) res.status(400).json({ error: "بيانات القيد المالي غير صالحة." });
    return;
  }
  const { amount, ...values } = parsed.data;
  const patch: Partial<typeof financialEntriesTable.$inferInsert> = {
    ...values,
    ...(amount !== undefined ? { amount: amount.toFixed(2) } : {}),
    updatedAt: new Date(),
  };
  const [updated] = await db.transaction(async (tx) => {
    const [entry] = await tx.update(financialEntriesTable).set(patch).where(eq(financialEntriesTable.id, id)).returning();
    if (entry) await recordAudit(tx, actor(req), "updated", "financial_entry", id, entry.entityId);
    return [entry];
  });
  if (!updated) {
    res.status(404).json({ error: "القيد المالي غير موجود." });
    return;
  }
  res.json(updated);
});

function monthRange(month: string) {
  const [yearText, monthText] = month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  if (!Number.isInteger(year) || monthNumber < 1 || monthNumber > 12 || month.length !== 7) return null;
  const start = `${yearText}-${monthText}-01`;
  const next = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10);
  return { start, next };
}

router.get("/portal/reports", requirePortalRoles("ceo", "finance_ops"), async (req, res) => {
  const who = actor(req);
  const reports = await db.select().from(monthlyReportsTable)
    .where(who.role === "client" ? eq(monthlyReportsTable.entityId, who.entityId!) : undefined)
    .orderBy(desc(monthlyReportsTable.reportMonth));
  res.json(reports);
});

router.post("/portal/reports", requirePortalRoles("ceo", "finance_ops"), async (req, res) => {
  const parsed = z.object({ entityId: z.number().int().positive(), month: z.string().regex(/^\d{4}-\d{2}$/) }).safeParse(req.body);
  if (issueResult(res, parsed)) return;
  const range = monthRange(parsed.data.month);
  if (!range) {
    res.status(400).json({ error: "الشهر المحدد غير صالح." });
    return;
  }
  const who = actor(req);
  if (!(await canAccessEntity(who, parsed.data.entityId))) {
    res.status(404).json({ error: "المنشأة غير موجودة." });
    return;
  }
  const [entity, finance, audits, findings, attendance, licenses] = await Promise.all([
    db.select().from(entitiesTable).where(eq(entitiesTable.id, parsed.data.entityId)).limit(1),
    db.select().from(financialEntriesTable).where(and(eq(financialEntriesTable.entityId, parsed.data.entityId), gte(financialEntriesTable.entryDate, range.start), lte(financialEntriesTable.entryDate, new Date(Date.parse(`${range.next}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)))),
    db.select().from(complianceAuditsTable).where(and(eq(complianceAuditsTable.entityId, parsed.data.entityId), gte(complianceAuditsTable.auditDate, range.start), lte(complianceAuditsTable.auditDate, new Date(Date.parse(`${range.next}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)))),
    db.select().from(auditFindingsTable).where(eq(auditFindingsTable.entityId, parsed.data.entityId)),
    db.select().from(attendanceLogsTable).where(and(eq(attendanceLogsTable.entityId, parsed.data.entityId), gte(attendanceLogsTable.logDate, range.start), lte(attendanceLogsTable.logDate, new Date(Date.parse(`${range.next}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10)))),
    db.select().from(licensesTable).where(eq(licensesTable.entityId, parsed.data.entityId)),
  ]);
  const snapshot = {
    entityName: entity[0]?.name ?? "",
    month: parsed.data.month,
    finances: {
      collected: sumAmounts(finance, "income", "paid"),
      receivables: sumAmounts(finance, "income", "pending"),
      expenses: sumAmounts(finance, "expense", "paid"),
      payables: sumAmounts(finance, "expense", "pending"),
    },
    compliance: {
      audits: audits.length,
      openFindings: findings.filter((item) => item.status !== "closed").length,
      closedFindings: findings.filter((item) => item.status === "closed").length,
      criticalFindings: findings.filter((item) => item.severity === "critical" && item.status !== "closed").length,
    },
    attendance: {
      records: attendance.length,
      absences: attendance.filter((item) => item.absence).length,
      lateArrivals: attendance.filter((item) => item.lateMinutes > 0).length,
      earlyDepartures: attendance.filter((item) => item.earlyDepartureMinutes > 0).length,
      overtimeMinutes: attendance.reduce((sum, item) => sum + item.overtimeMinutes, 0),
    },
    renewals: {
      total: licenses.length,
      overdue: licenses.filter((item) => item.expiryDate < range.next).length,
      awaitingClientPayment: licenses.filter((item) => item.proStatus === "awaiting_client_payment").length,
      governmentFeesNote: "الرسوم الحكومية على العميل",
    },
  };
  const [report] = await db.transaction(async (tx) => {
    const [saved] = await tx.insert(monthlyReportsTable).values({
      entityId: parsed.data.entityId,
      reportMonth: parsed.data.month,
      snapshot,
      generatedBy: who.userId,
    }).onConflictDoUpdate({
      target: [monthlyReportsTable.entityId, monthlyReportsTable.reportMonth],
      set: { snapshot, generatedBy: who.userId, createdAt: new Date() },
    }).returning();
    if (saved) await recordAudit(tx, who, "generated", "monthly_report", saved.id, saved.entityId, { month: saved.reportMonth });
    return [saved];
  });
  res.status(201).json(report);
});

router.get("/portal/documents", requirePortalRoles(...staffRoles), async (req, res) => {
  const who = actor(req);
  const proEntityIds = who.role === "pro" && who.userId ? await assignedEntityIds(who.userId) : [];
  const rows = await db.select({
    id: portalDocumentsTable.id,
    entityId: portalDocumentsTable.entityId,
    documentType: portalDocumentsTable.documentType,
    originalFileName: portalDocumentsTable.originalFileName,
    contentType: portalDocumentsTable.contentType,
    createdAt: portalDocumentsTable.createdAt,
  }).from(portalDocumentsTable)
    .where(who.role === "client" ? eq(portalDocumentsTable.entityId, who.entityId!) : who.role === "pro" ? inArray(portalDocumentsTable.entityId, proEntityIds) : undefined)
    .orderBy(desc(portalDocumentsTable.createdAt));
  res.json(rows);
});

router.post(
  "/portal/documents/upload",
  requirePortalRoles(...staffRoles),
  express.raw({ type: [...portalDocumentContentTypes], limit: maxPortalDocumentBytes }),
  async (req, res) => {
    const parsed = z.object({
      entityId: z.coerce.number().int().positive(),
      documentType: z.string().trim().min(2).max(100),
      originalFileName: z.string().trim().min(1).max(255),
    }).safeParse(req.query);
    if (issueResult(res, parsed)) return;
    const contentType = z.enum(portalDocumentContentTypes).safeParse(req.get("content-type")?.split(";")[0].trim().toLowerCase());
    if (!contentType.success || !Buffer.isBuffer(req.body) || req.body.length < 1) {
      res.status(400).json({ error: "بيانات الملف غير صالحة أو نوعه غير مدعوم." });
      return;
    }

    const who = actor(req);
    if (!(await canAccessEntity(who, parsed.data.entityId))) {
      res.status(404).json({ error: "المنشأة غير موجودة." });
      return;
    }

    const originalFileName = sanitizePortalDocumentFileName(parsed.data.originalFileName);
    const objectKey = `database:${randomUUID()}`;
    const uploadedData = req.body as Buffer;
    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('under-scope-document-storage'))`);
      const [usage] = await tx.select({
        totalBytes: sql<string>`COALESCE(SUM(OCTET_LENGTH(${portalDocumentsTable.fileData})), 0)::text`,
      }).from(portalDocumentsTable).where(eq(portalDocumentsTable.storageBackend, "database"));
      if (!canStorePortalDocument(Number(usage?.totalBytes ?? 0), uploadedData.length)) {
        return { limitReached: true as const };
      }

      const [document] = await tx.insert(portalDocumentsTable).values({
        entityId: parsed.data.entityId,
        documentType: parsed.data.documentType,
        originalFileName,
        contentType: contentType.data,
        objectKey,
        storageBackend: "database",
        fileData: uploadedData,
        uploadedBy: who.userId,
      }).returning({
        id: portalDocumentsTable.id,
        entityId: portalDocumentsTable.entityId,
        documentType: portalDocumentsTable.documentType,
        originalFileName: portalDocumentsTable.originalFileName,
        contentType: portalDocumentsTable.contentType,
        createdAt: portalDocumentsTable.createdAt,
      });
      if (document) {
        await recordAudit(tx, who, "uploaded", "document", document.id, document.entityId, { documentType: document.documentType });
      }
      return { limitReached: false as const, document };
    });

    if (result.limitReached) {
      res.status(413).json({ error: "وصل التخزين المؤقت للمستندات إلى حده (100 ميغابايت). احذف مستندات قديمة أو جهّز التخزين الدائم." });
      return;
    }
    if (!result.document) {
      res.status(500).json({ error: "تعذر حفظ المستند." });
      return;
    }
    res.status(201).json(result.document);
  },
);

router.post("/portal/documents/upload-url", requirePortalRoles(...staffRoles), async (req, res) => {
  const parsed = z.object({
    entityId: z.number().int().positive(),
    contentType: z.enum(["application/pdf", "image/jpeg", "image/png", "image/webp"]),
  }).safeParse(req.body);
  if (issueResult(res, parsed)) return;
  if (!(await canAccessEntity(actor(req), parsed.data.entityId))) {
    res.status(404).json({ error: "المنشأة غير موجودة." });
    return;
  }
  if (!process.env.PRIVATE_OBJECT_DIR) {
    res.status(503).json({ error: "تخزين الملفات الخاصة غير مهيأ. تواصل مع مدير النظام." });
    return;
  }
  res.json(await documents.createUpload(parsed.data.entityId, parsed.data.contentType));
});

router.post("/portal/documents", requirePortalRoles(...staffRoles), async (req, res) => {
  const parsed = documentInput.safeParse(req.body);
  if (issueResult(res, parsed)) return;
  const who = actor(req);
  if (!(await canAccessEntity(who, parsed.data.entityId))) {
    res.status(404).json({ error: "المنشأة غير موجودة." });
    return;
  }
  const metadata = await documents.verifyUploadedObject(parsed.data.objectKey, parsed.data.entityId, parsed.data.contentType);
  if (!metadata.size) {
    res.status(400).json({ error: "الملف المرفوع فارغ." });
    return;
  }
  const [created] = await db.transaction(async (tx) => {
    const [document] = await tx.insert(portalDocumentsTable).values({
      ...parsed.data,
      uploadedBy: who.userId,
    }).returning();
    if (document) await recordAudit(tx, who, "uploaded", "document", document.id, document.entityId, { documentType: document.documentType });
    return [document];
  });
  res.status(201).json(created);
});

router.get("/portal/documents/:id/download-url", requirePortalRoles(...staffRoles), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    res.status(400).json({ error: "معرّف الملف غير صالح." });
    return;
  }
  const [document] = await db.select().from(portalDocumentsTable).where(eq(portalDocumentsTable.id, id)).limit(1);
  if (!document || !(await canAccessEntity(actor(req), document.entityId))) {
    res.status(404).json({ error: "الملف غير موجود." });
    return;
  }
  if (document.storageBackend === "database") {
    res.json({ downloadUrl: `/api/portal/documents/${id}/download` });
    return;
  }
  res.json({ downloadUrl: await documents.getSignedReadUrl(document.objectKey) });
});

router.get("/portal/documents/:id/download", requirePortalRoles(...staffRoles), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    res.status(400).json({ error: "معرّف الملف غير صالح." });
    return;
  }
  const [document] = await db.select({
    entityId: portalDocumentsTable.entityId,
    originalFileName: portalDocumentsTable.originalFileName,
    contentType: portalDocumentsTable.contentType,
    storageBackend: portalDocumentsTable.storageBackend,
    fileData: portalDocumentsTable.fileData,
  }).from(portalDocumentsTable).where(eq(portalDocumentsTable.id, id)).limit(1);
  if (!document || document.storageBackend !== "database" || !document.fileData || !(await canAccessEntity(actor(req), document.entityId))) {
    res.status(404).json({ error: "الملف غير موجود." });
    return;
  }
  const encodedFileName = encodeURIComponent(document.originalFileName).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
  res.set({
    "Cache-Control": "private, no-store",
    "Content-Disposition": `attachment; filename="document"; filename*=UTF-8''${encodedFileName}`,
    "Content-Length": String(document.fileData.length),
    "X-Content-Type-Options": "nosniff",
  });
  res.type(document.contentType).send(document.fileData);
});

router.get("/portal/support-requests", requirePortalRoles(...staffRoles), async (req, res) => {
  const who = actor(req);
  const proEntityIds = who.role === "pro" && who.userId ? await assignedEntityIds(who.userId) : [];
  const rows = await db.select().from(supportRequestsTable)
    .where(who.role === "client" ? eq(supportRequestsTable.entityId, who.entityId!) : who.role === "pro" ? inArray(supportRequestsTable.entityId, proEntityIds) : undefined)
    .orderBy(desc(supportRequestsTable.createdAt));
  res.json(rows);
});

router.post("/portal/support-requests", requirePortalRoles(...staffRoles), async (req, res) => {
  const parsed = supportInput.safeParse(req.body);
  if (issueResult(res, parsed)) return;
  const who = actor(req);
  const entityId = who.role === "client" ? who.entityId! : parsed.data.entityId;
  if (!entityId || !(await canAccessEntity(who, entityId))) {
    res.status(400).json({ error: "حدد منشأة صالحة للطلب." });
    return;
  }
  const [created] = await db.transaction(async (tx) => {
    const [request] = await tx.insert(supportRequestsTable).values({
      ...parsed.data,
      entityId,
      createdBy: who.userId,
    }).returning();
    if (request) await recordAudit(tx, who, "created", "support_request", request.id, entityId);
    return [request];
  });
  res.status(201).json(created);
});

router.patch("/portal/support-requests/:id", requirePortalRoles("ceo", "pro", "finance_ops", "inspector"), async (req, res) => {
  const id = Number(req.params.id);
  const parsed = z.object({
    status: z.enum(["new", "in_progress", "completed", "closed"]).optional(),
    response: z.string().trim().max(3000).optional(),
  }).safeParse(req.body);
  if (!Number.isSafeInteger(id) || id < 1 || issueResult(res, parsed)) {
    if (!res.headersSent) res.status(400).json({ error: "بيانات الطلب غير صالحة." });
    return;
  }
  const who = actor(req);
  if (who.role === "pro") {
    const [existing] = await db.select({ entityId: supportRequestsTable.entityId })
      .from(supportRequestsTable).where(eq(supportRequestsTable.id, id)).limit(1);
    if (!existing || !(await canAccessEntity(who, existing.entityId))) {
      res.status(404).json({ error: "طلب الدعم غير موجود." });
      return;
    }
  }
  const [updated] = await db.transaction(async (tx) => {
    const [request] = await tx.update(supportRequestsTable).set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(supportRequestsTable.id, id)).returning();
    if (request) await recordAudit(tx, who, "updated", "support_request", id, request.entityId);
    return [request];
  });
  if (!updated) {
    res.status(404).json({ error: "طلب الدعم غير موجود." });
    return;
  }
  res.json(updated);
});

router.get("/portal/audit-log", requirePortalRoles("ceo"), async (_req, res) => {
  const rows = await db.select().from(portalAuditLogTable).orderBy(desc(portalAuditLogTable.createdAt)).limit(1000);
  res.json(rows);
});

router.post("/portal/notifications/:id/read", requirePortalRoles(...staffRoles), async (req, res) => {
  const who = actor(req);
  const id = Number(req.params.id);
  if (!who.userId || !Number.isSafeInteger(id) || id < 1) {
    res.status(400).json({ error: "الإشعار غير صالح." });
    return;
  }
  const [updated] = await db.update(portalNotificationsTable).set({ readAt: new Date() })
    .where(and(eq(portalNotificationsTable.id, id), eq(portalNotificationsTable.userId, who.userId))).returning();
  if (!updated) {
    res.status(404).json({ error: "الإشعار غير موجود." });
    return;
  }
  res.json(updated);
});

export async function processRenewalAlerts(now = new Date()) {
  const today = todayInRiyadh(now);
  const horizon = new Date(`${today}T00:00:00.000Z`);
  horizon.setUTCDate(horizon.getUTCDate() + 45);
  const latest = horizon.toISOString().slice(0, 10);
  const dueLicenses = await db.select().from(licensesTable)
    .where(and(lte(licensesTable.expiryDate, latest), ne(licensesTable.proStatus, "completed")));
  for (const license of dueLicenses) {
    const days = dayDifference(license.expiryDate, today);
    const alertTypes = [
      ...(days >= 0 && days <= 45 && !license.alert45Sent ? ["45_day"] : []),
      ...(days >= 0 && days <= 15 && !license.alert15Sent ? ["15_day"] : []),
    ];
    if (!alertTypes.length) continue;
    const recipients = license.assignedProId
      ? await db.select({ id: portalUsersTable.id }).from(portalUsersTable)
        .where(and(eq(portalUsersTable.id, license.assignedProId), eq(portalUsersTable.isActive, true)))
      : await db.select({ id: portalUsersTable.id }).from(portalUsersTable)
        .where(and(eq(portalUsersTable.role, "pro"), eq(portalUsersTable.isActive, true)));
    if (!recipients.length) continue;
    const [entity] = await db.select({ name: entitiesTable.name }).from(entitiesTable)
      .where(eq(entitiesTable.id, license.entityId)).limit(1);
    for (const recipient of recipients) {
      for (const type of alertTypes) {
        const label = type === "15_day" ? "15 يومًا" : "45 يومًا";
        const state = days < 0 ? `منتهي منذ ${Math.abs(days)} يوم` : `متبقي ${days} يوم`;
        await db.insert(portalNotificationsTable).values({
          userId: recipient.id,
          entityId: license.entityId,
          licenseId: license.id,
          notificationType: type,
          message: `تنبيه تجديد (${label}): ${license.title} لمنشأة ${entity?.name ?? ""} — ${state}. الرسوم الحكومية على العميل.`,
        }).onConflictDoNothing();
      }
    }
    await db.update(licensesTable).set({
      ...(alertTypes.includes("45_day") ? { alert45Sent: true } : {}),
      ...(alertTypes.includes("15_day") ? { alert15Sent: true } : {}),
      updatedAt: now,
    }).where(eq(licensesTable.id, license.id));
  }
}

export function startRenewalAlertScheduler() {
  const run = () => {
    void processRenewalAlerts().catch((error: unknown) => {
      logger.error({ err: error }, "Failed to process license renewal alerts");
    });
  };
  run();
  const timer = setInterval(run, 24 * 60 * 60 * 1000);
  timer.unref();
}

export default router;
