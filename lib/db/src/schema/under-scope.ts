import { boolean, customType, date, index, integer, jsonb, numeric, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

export const entitiesTable = pgTable("under_scope_entities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  entityType: text("entity_type").notNull(),
  packageTier: text("package_tier").notNull(),
  zone: text("zone").notNull().default(""),
  commercialRegNo: text("commercial_reg_no").notNull().default(""),
  municipalityLicenseNo: text("municipality_license_no").notNull().default(""),
  civilDefenseCertNo: text("civil_defense_cert_no").notNull().default(""),
  leaseExpiryDate: date("lease_expiry_date", { mode: "string" }),
  nationalAddress: text("national_address").notNull().default(""),
  contactName: text("contact_name").notNull().default(""),
  contactEmail: text("contact_email").notNull().default(""),
  contactPhone: text("contact_phone").notNull().default(""),
  contractStatus: text("contract_status").notNull().default("prospect"),
  contractValue: numeric("contract_value", { precision: 12, scale: 2 }).notNull(),
  contractStartDate: date("contract_start_date", { mode: "string" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("under_scope_entities_status_idx").on(table.contractStatus),
  index("under_scope_entities_zone_idx").on(table.zone),
]);

export const portalUsersTable = pgTable("under_scope_users", {
  id: serial("id").primaryKey(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull(),
  entityId: integer("entity_id").references(() => entitiesTable.id, { onDelete: "cascade" }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("under_scope_users_role_idx").on(table.role),
  index("under_scope_users_entity_idx").on(table.entityId),
]);

export const licensesTable = pgTable("under_scope_licenses", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").notNull().references(() => entitiesTable.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  licenseType: text("license_type").notNull(),
  issueDate: date("issue_date", { mode: "string" }),
  expiryDate: date("expiry_date", { mode: "string" }).notNull(),
  alert45Sent: boolean("alert_45_sent").notNull().default(false),
  alert15Sent: boolean("alert_15_sent").notNull().default(false),
  proStatus: text("pro_status").notNull().default("pending"),
  governmentFeesNote: text("government_fees_note").notNull().default("الرسوم الحكومية على العميل"),
  assignedProId: integer("assigned_pro_id").references(() => portalUsersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("under_scope_licenses_entity_idx").on(table.entityId),
  index("under_scope_licenses_expiry_idx").on(table.expiryDate),
  index("under_scope_licenses_pro_idx").on(table.assignedProId),
]);

export const complianceAuditsTable = pgTable("under_scope_compliance_audits", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").notNull().references(() => entitiesTable.id, { onDelete: "cascade" }),
  auditType: text("audit_type").notNull(),
  auditDate: date("audit_date", { mode: "string" }).notNull(),
  inspectorId: integer("inspector_id").references(() => portalUsersTable.id, { onDelete: "set null" }),
  summary: text("summary").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("under_scope_audits_entity_idx").on(table.entityId),
  index("under_scope_audits_date_idx").on(table.auditDate),
]);

export const auditFindingsTable = pgTable("under_scope_audit_findings", {
  id: serial("id").primaryKey(),
  auditId: integer("audit_id").notNull().references(() => complianceAuditsTable.id, { onDelete: "cascade" }),
  entityId: integer("entity_id").notNull().references(() => entitiesTable.id, { onDelete: "cascade" }),
  severity: text("severity").notNull(),
  description: text("description").notNull(),
  photoUrls: jsonb("photo_urls").$type<string[]>().notNull().default([]),
  status: text("status").notNull().default("open"),
  closureNote: text("closure_note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("under_scope_findings_entity_idx").on(table.entityId),
  index("under_scope_findings_status_idx").on(table.status),
]);

export const attendanceLogsTable = pgTable("under_scope_attendance_logs", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").notNull().references(() => entitiesTable.id, { onDelete: "cascade" }),
  employeeName: text("employee_name").notNull(),
  logDate: date("log_date", { mode: "string" }).notNull(),
  checkIn: text("check_in"),
  checkOut: text("check_out"),
  locationMethod: text("location_method").notNull().default("manual"),
  locationVerified: boolean("location_verified").notNull().default(false),
  siteName: text("site_name").notNull().default(""),
  latitude: numeric("latitude", { precision: 10, scale: 7 }),
  longitude: numeric("longitude", { precision: 10, scale: 7 }),
  lateMinutes: integer("late_minutes").notNull().default(0),
  absence: boolean("absence").notNull().default(false),
  earlyDepartureMinutes: integer("early_departure_minutes").notNull().default(0),
  overtimeMinutes: integer("overtime_minutes").notNull().default(0),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("under_scope_attendance_entity_date_idx").on(table.entityId, table.logDate),
  index("under_scope_attendance_date_idx").on(table.logDate),
]);

export const financialEntriesTable = pgTable("under_scope_financial_entries", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").notNull().references(() => entitiesTable.id, { onDelete: "cascade" }),
  entryType: text("entry_type").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  entryDate: date("entry_date", { mode: "string" }).notNull(),
  status: text("status").notNull().default("pending"),
  invoiceNumber: text("invoice_number").notNull().default(""),
  createdBy: integer("created_by").references(() => portalUsersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("under_scope_finance_entity_date_idx").on(table.entityId, table.entryDate),
  index("under_scope_finance_status_idx").on(table.status),
]);

export const portalDocumentsTable = pgTable("under_scope_documents", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").notNull().references(() => entitiesTable.id, { onDelete: "cascade" }),
  documentType: text("document_type").notNull(),
  originalFileName: text("original_file_name").notNull(),
  contentType: text("content_type").notNull(),
  objectKey: text("object_key").notNull().unique(),
  storageBackend: text("storage_backend").notNull().default("google_cloud_storage"),
  fileData: bytea("file_data"),
  uploadedBy: integer("uploaded_by").references(() => portalUsersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("under_scope_documents_entity_idx").on(table.entityId),
]);

export const contractRequestsTable = pgTable("under_scope_contract_requests", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").notNull().references(() => entitiesTable.id, { onDelete: "cascade" }),
  createdBy: integer("created_by").references(() => portalUsersTable.id, { onDelete: "set null" }),
  representativeName: text("representative_name").notNull(),
  representativeTitle: text("representative_title").notNull().default(""),
  requestedService: text("requested_service").notNull(),
  customerNotes: text("customer_notes").notNull().default(""),
  contractText: text("contract_text").notNull().default(""),
  packageValue: numeric("package_value", { precision: 12, scale: 2 }),
  contractStartDate: date("contract_start_date", { mode: "string" }),
  contractEndDate: date("contract_end_date", { mode: "string" }),
  status: text("status").notNull().default("pending_review"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  companyNote: text("company_note").notNull().default(""),
  clientSignatureName: text("client_signature_name").notNull().default(""),
  clientSignedAt: timestamp("client_signed_at", { withTimezone: true }),
  approvedByName: text("approved_by_name").notNull().default(""),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("under_scope_contract_requests_entity_idx").on(table.entityId),
  index("under_scope_contract_requests_status_idx").on(table.status),
]);

export const supportRequestsTable = pgTable("under_scope_support_requests", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").notNull().references(() => entitiesTable.id, { onDelete: "cascade" }),
  createdBy: integer("created_by").references(() => portalUsersTable.id, { onDelete: "set null" }),
  category: text("category").notNull(),
  subject: text("subject").notNull(),
  description: text("description").notNull(),
  status: text("status").notNull().default("new"),
  response: text("response").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("under_scope_support_entity_idx").on(table.entityId),
  index("under_scope_support_status_idx").on(table.status),
]);

export const monthlyReportsTable = pgTable("under_scope_monthly_reports", {
  id: serial("id").primaryKey(),
  entityId: integer("entity_id").references(() => entitiesTable.id, { onDelete: "cascade" }),
  reportMonth: text("report_month").notNull(),
  snapshot: jsonb("snapshot").notNull(),
  generatedBy: integer("generated_by").references(() => portalUsersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("under_scope_monthly_reports_entity_month_idx").on(table.entityId, table.reportMonth),
]);

export const portalAuditLogTable = pgTable("under_scope_audit_log", {
  id: serial("id").primaryKey(),
  actorUserId: integer("actor_user_id").references(() => portalUsersTable.id, { onDelete: "set null" }),
  actorName: text("actor_name").notNull(),
  actorRole: text("actor_role").notNull(),
  entityId: integer("entity_id").references(() => entitiesTable.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  resource: text("resource").notNull(),
  resourceId: integer("resource_id"),
  details: jsonb("details").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("under_scope_audit_log_created_idx").on(table.createdAt),
  index("under_scope_audit_log_entity_idx").on(table.entityId),
]);

export const portalNotificationsTable = pgTable("under_scope_notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => portalUsersTable.id, { onDelete: "cascade" }),
  entityId: integer("entity_id").notNull().references(() => entitiesTable.id, { onDelete: "cascade" }),
  licenseId: integer("license_id").notNull().references(() => licensesTable.id, { onDelete: "cascade" }),
  notificationType: text("notification_type").notNull(),
  message: text("message").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("under_scope_notifications_license_type_user_idx").on(table.licenseId, table.notificationType, table.userId),
  index("under_scope_notifications_user_idx").on(table.userId, table.createdAt),
]);
