import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, AlertTriangle, ArrowDownToLine, BarChart3, Bell, BriefcaseBusiness, CalendarClock,
  Check, ChevronLeft, Clock3, FileText, Globe2, LayoutDashboard, LogOut,
  Plus, RefreshCw, ShieldCheck, Upload, Users, WalletCards,
} from "lucide-react";
import "./under-scope-portal.css";

type Role = "ceo" | "inspector" | "pro" | "finance_ops" | "client";
type PortalUser = { fullName: string; email: string; role: Role; entityId: number | null };
type Entity = {
  id: number;
  name: string;
  entityType: "institution" | "company";
  packageTier: string;
  zone: string;
  commercialRegNo: string;
  municipalityLicenseNo: string;
  civilDefenseCertNo: string;
  leaseExpiryDate: string | null;
  nationalAddress: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  contractStatus: string;
  contractValue: string;
};
type License = {
  id: number;
  entityId: number;
  entityName: string;
  title: string;
  licenseType: string;
  expiryDate: string;
  proStatus: string;
  governmentFeesNote: string;
  assignedProId: number | null;
  daysUntilExpiry: number;
};
type Finding = { id: number; severity: string; description: string; status: string; closureNote: string; photoUrls: string[] };
type Audit = { id: number; entityId: number; entityName: string; auditType: string; auditDate: string; summary: string; findings: Finding[] };
type Attendance = {
  id: number; entityId: number; entityName: string; employeeName: string; logDate: string; checkIn: string | null;
  checkOut: string | null; absence: boolean; lateMinutes: number; earlyDepartureMinutes: number; overtimeMinutes: number;
  siteName: string; locationVerified: boolean;
};
type FinancialEntry = {
  id: number; entityId: number; entryType: string; category: string; description: string; amount: string;
  entryDate: string; status: string; invoiceNumber: string;
};
type FinanceSummary = { collected: number; receivables: number; expenses: number; payables: number };
type Report = { id: number; entityId: number; reportMonth: string; snapshot: Record<string, unknown>; createdAt: string };
type SupportRequest = { id: number; entityId: number; category: string; subject: string; description: string; status: string; response: string; createdAt: string };
type PortalDocument = { id: number; entityId: number; documentType: string; originalFileName: string; contentType: string; createdAt: string };
type ContractRequest = {
  id: number;
  entityId: number;
  entityName: string;
  entityType: "institution" | "company";
  commercialRegNo: string;
  nationalAddress: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  representativeName: string;
  representativeTitle: string;
  requestedService: string;
  customerNotes: string;
  contractText: string;
  packageValue: string | null;
  contractStartDate: string | null;
  contractEndDate: string | null;
  status: string;
  archivedAt: string | null;
  companyNote: string;
  clientSignatureName: string;
  clientSignedAt: string | null;
  approvedByName: string;
  approvedAt: string | null;
  createdAt: string;
};
type PortalAccount = { id: number; fullName: string; email: string; role: Role; entityId: number | null; isActive: boolean };
type AuditLog = { id: number; actorName: string; actorRole: Role; action: string; resource: string; resourceId: number | null; createdAt: string };
type Overview = {
  goal: { target: number; signedContracts: number; remaining: number };
  activeClients: number;
  totalClients: number;
  revenueCollected: number;
  alerts: { criticalFindings: number; overdueRenewals: number; upcomingRenewals: number; attendanceAnomalies: number };
  monthlyFinance: { month: string; income: number; expenses: number; net: number };
  entity: Entity | null;
  notifications: Array<{ id: number; message: string; readAt: string | null; createdAt: string }>;
};

type PortalData = {
  overview: Overview | null;
  entities: Entity[];
  licenses: License[];
  audits: Audit[];
  attendance: Attendance[];
  finance: FinancialEntry[];
  financeSummary: FinanceSummary | null;
  reports: Report[];
  support: SupportRequest[];
  documents: PortalDocument[];
  contracts: ContractRequest[];
  users: PortalAccount[];
  auditLog: AuditLog[];
};

const emptyData: PortalData = {
  overview: null, entities: [], licenses: [], audits: [], attendance: [], finance: [],
  financeSummary: null, reports: [], support: [], documents: [], contracts: [], users: [], auditLog: [],
};

const roleLabels: Record<Role, string> = {
  ceo: "الرئيس التنفيذي", inspector: "مفتش امتثال", pro: "معقب الشركة",
  finance_ops: "المالية والعمليات", client: "العميل",
};

const navFor: Record<Role, Array<{ id: string; label: string; english: string; icon: typeof LayoutDashboard }>> = {
  ceo: [
    { id: "overview", label: "لوحة المؤشرات", english: "Overview", icon: LayoutDashboard },
    { id: "entities", label: "المنشآت والعقود", english: "Clients & Contracts", icon: BriefcaseBusiness },
    { id: "contracts", label: "طلبات العقود", english: "Contract Requests", icon: FileText },
    { id: "users", label: "المستخدمون والصلاحيات", english: "Users & Roles", icon: Users },
    { id: "licenses", label: "التراخيص والتجديد", english: "Licenses & Renewals", icon: CalendarClock },
    { id: "audits", label: "تدقيق الامتثال", english: "Compliance Audits", icon: ShieldCheck },
    { id: "attendance", label: "الحضور والانصراف", english: "Attendance", icon: Clock3 },
    { id: "finance", label: "المالية", english: "Finance", icon: WalletCards },
    { id: "reports", label: "التقارير الشهرية", english: "Monthly Reports", icon: BarChart3 },
    { id: "documents", label: "الملفات والوثائق", english: "Documents", icon: FileText },
    { id: "support", label: "طلبات الدعم", english: "Support Requests", icon: Bell },
    { id: "audit-log", label: "سجل التدقيق", english: "Audit Log", icon: Activity },
  ],
  inspector: [
    { id: "overview", label: "لوحة المؤشرات", english: "Overview", icon: LayoutDashboard },
    { id: "audits", label: "تدقيق الامتثال", english: "Compliance Audits", icon: ShieldCheck },
    { id: "entities", label: "المنشآت", english: "Clients", icon: BriefcaseBusiness },
    { id: "documents", label: "الملفات والوثائق", english: "Documents", icon: FileText },
    { id: "support", label: "طلبات الدعم", english: "Support Requests", icon: Bell },
  ],
  pro: [
    { id: "overview", label: "لوحة المؤشرات", english: "Overview", icon: LayoutDashboard },
    { id: "licenses", label: "التراخيص والتجديد", english: "Licenses & Renewals", icon: CalendarClock },
    { id: "entities", label: "المنشآت", english: "Clients", icon: BriefcaseBusiness },
    { id: "documents", label: "الملفات والوثائق", english: "Documents", icon: FileText },
    { id: "support", label: "طلبات الدعم", english: "Support Requests", icon: Bell },
  ],
  finance_ops: [
    { id: "overview", label: "لوحة المؤشرات", english: "Overview", icon: LayoutDashboard },
    { id: "attendance", label: "الحضور والانصراف", english: "Attendance", icon: Clock3 },
    { id: "finance", label: "المالية", english: "Finance", icon: WalletCards },
    { id: "reports", label: "التقارير الشهرية", english: "Monthly Reports", icon: BarChart3 },
    { id: "entities", label: "المنشآت", english: "Clients", icon: BriefcaseBusiness },
    { id: "documents", label: "الملفات والوثائق", english: "Documents", icon: FileText },
    { id: "support", label: "طلبات الدعم", english: "Support Requests", icon: Bell },
  ],
  client: [
    { id: "contracts", label: "طلب العقد", english: "Contract Request", icon: FileText },
    { id: "licenses", label: "التراخيص والتنبيهات", english: "Licenses & Alerts", icon: CalendarClock },
  ],
};

async function portalApi<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const body = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(body.error ?? `تعذر تنفيذ الطلب (${response.status}).`);
  return body as T;
}

function money(value: number | string) {
  return new Intl.NumberFormat("ar-SA", { style: "currency", currency: "SAR", maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="usp-field"><span>{label}</span>{children}</label>;
}

function Input({ ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className="usp-input" {...props} />;
}

function Select({ children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className="usp-input" {...props}>{children}</select>;
}

function TextArea({ ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className="usp-input usp-textarea" {...props} />;
}

function FormPanel({ title, children, onSubmit, submitLabel = "حفظ", onCancel }: {
  title: string; children: ReactNode; onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitLabel?: string; onCancel: () => void;
}) {
  return <form className="usp-form-panel" onSubmit={onSubmit}>
    <div className="usp-form-heading"><h3>{title}</h3><button type="button" className="usp-icon-button" onClick={onCancel} aria-label="إغلاق">×</button></div>
    <div className="usp-form-grid">{children}</div>
    <div className="usp-form-actions"><button className="usp-button usp-button-primary" type="submit"><Check size={16} />{submitLabel}</button><button className="usp-button usp-button-quiet" type="button" onClick={onCancel}>إلغاء</button></div>
  </form>;
}

function Empty({ children = "لا توجد بيانات بعد." }: { children?: ReactNode }) {
  return <div className="usp-empty">{children}</div>;
}

function Table({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  if (!rows.length) return <Empty />;
  return <div className="usp-table-wrap"><table className="usp-table"><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody></table></div>;
}

function Status({ value, label }: { value: string; label?: string }) {
  const negative = ["critical", "open", "overdue", "متأخر", "غائب", "cancelled"].includes(value);
  const positive = ["completed", "closed", "paid", "active"].includes(value);
  return <span className={`usp-status ${negative ? "is-danger" : positive ? "is-good" : ""}`}>{label ?? value}</span>;
}

export default function UnderScopePortal() {
  const [user, setUser] = useState<PortalUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [data, setData] = useState<PortalData>(emptyData);
  const [page, setPage] = useState("overview");
  const [language, setLanguage] = useState<"ar" | "en">("ar");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<string | null>(null);
  const [printingContractId, setPrintingContractId] = useState<number | null>(null);
  const [contractSearch, setContractSearch] = useState("");
  const [contractStatusFilter, setContractStatusFilter] = useState("all");
  const [contractArchiveFilter, setContractArchiveFilter] = useState<"active" | "archived" | "all">("active");
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("all");
  const [userStatusFilter, setUserStatusFilter] = useState("all");

  const nav = useMemo(() => user ? navFor[user.role] : [], [user]);
  const direction = language === "ar" ? "rtl" : "ltr";
  const english = language === "en";
  const tr = (arabic: string, en: string) => english ? en : arabic;
  const filteredContracts = data.contracts.filter((request) => {
    if (user?.role === "ceo" && contractArchiveFilter === "active" && request.archivedAt) return false;
    if (user?.role === "ceo" && contractArchiveFilter === "archived" && !request.archivedAt) return false;
    if (user?.role === "ceo" && contractStatusFilter !== "all" && request.status !== contractStatusFilter) return false;
    const query = contractSearch.trim().toLocaleLowerCase("ar");
    return !query || [request.entityName, request.representativeName, request.requestedService, String(request.id)]
      .some((value) => value.toLocaleLowerCase("ar").includes(query));
  });
  const filteredUsers = data.users.filter((account) => {
    if (userRoleFilter !== "all" && account.role !== userRoleFilter) return false;
    if (userStatusFilter === "active" && !account.isActive) return false;
    if (userStatusFilter === "inactive" && account.isActive) return false;
    const query = userSearch.trim().toLocaleLowerCase("ar");
    const entityName = data.entities.find((entity) => entity.id === account.entityId)?.name ?? "";
    return !query || [account.fullName, account.email, entityName]
      .some((value) => value.toLocaleLowerCase("ar").includes(query));
  });

  async function loadData(activeUser: PortalUser) {
    setLoading(true);
    setError("");
    const requests: Array<[keyof PortalData, Promise<unknown>]> = activeUser.role === "client"
      ? [
        ["licenses", portalApi<License[]>("/portal/licenses")],
        ["contracts", portalApi<ContractRequest[]>("/portal/contracts")],
      ]
      : [
        ["overview", portalApi<Overview>("/portal/overview")],
        ["entities", portalApi<Entity[]>("/portal/entities")],
        ["licenses", portalApi<License[]>("/portal/licenses")],
        ["documents", portalApi<PortalDocument[]>("/portal/documents")],
        ["support", portalApi<SupportRequest[]>("/portal/support-requests")],
      ];
    if (activeUser.role === "ceo") {
      requests.push(["contracts", portalApi<ContractRequest[]>("/portal/contracts")]);
    }
    if (activeUser.role === "ceo" || activeUser.role === "inspector" || activeUser.role === "finance_ops") {
      requests.push(["audits", portalApi<Audit[]>("/portal/audits")]);
    }
    if (activeUser.role === "ceo" || activeUser.role === "finance_ops") {
      requests.push(["attendance", portalApi<Attendance[]>("/portal/attendance")]);
      requests.push(["finance", portalApi<FinancialEntry[]>("/portal/finance")]);
    }
    if (activeUser.role === "ceo" || activeUser.role === "finance_ops") {
      requests.push(["reports", portalApi<Report[]>("/portal/reports")]);
    }
    if (activeUser.role === "ceo") {
      requests.push(["users", portalApi<PortalAccount[]>("/portal/users")]);
      requests.push(["auditLog", portalApi<AuditLog[]>("/portal/audit-log")]);
    }
    const results = await Promise.allSettled(requests.map(([, request]) => request));
    const next = { ...emptyData };
    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        const [key] = requests[index];
        (next[key] as unknown) = result.value;
      } else {
        setError((current) => current || (result.reason instanceof Error ? result.reason.message : "تعذر تحميل بيانات البوابة."));
      }
    });
    setData(next);
    setLoading(false);
  }

  useEffect(() => {
    portalApi<{ authenticated: boolean; user: PortalUser | null }>("/portal/session")
      .then(async (session) => {
        if (session.authenticated && session.user) {
          setUser(session.user);
          setPage(session.user.role === "client" ? "contracts" : "overview");
          await loadData(session.user);
        }
      })
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setLoading(true);
    setError("");
    try {
      const session = await portalApi<{ user: PortalUser }>("/portal/login", {
        method: "POST",
        body: JSON.stringify({ username: values.get("username"), password: values.get("password") }),
      });
      setUser(session.user);
      setPage(session.user.role === "client" ? "contracts" : "overview");
      await loadData(session.user);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تسجيل الدخول.");
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    try {
      await portalApi("/portal/logout", { method: "POST" });
      setUser(null);
      setData(emptyData);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر تسجيل الخروج.");
    }
  }

  async function submitJson(path: string, body: unknown, method = "POST") {
    setError("");
    setNotice("");
    try {
      await portalApi(path, { method, body: JSON.stringify(body) });
      setNotice("تم الحفظ بنجاح.");
      setForm(null);
      if (user) await loadData(user);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر حفظ البيانات.");
    }
  }

  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const values = new FormData(event.currentTarget);
    const file = values.get("file");
    const entityId = Number(values.get("entityId"));
    if (!(file instanceof File) || file.size < 1 || file.size > 10 * 1024 * 1024) {
      setError("اختر ملفًا لا يتجاوز حجمه 10 ميغابايت.");
      return;
    }
    setError("");
    setNotice("");
    try {
      const query = new URLSearchParams({
        entityId: String(entityId),
        documentType: String(values.get("documentType") ?? "مستند"),
        originalFileName: file.name,
      });
      const uploaded = await fetch(`/api/portal/documents/upload?${query}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": file.type },
        body: file,
      });
      const responseBody = await uploaded.json().catch(() => ({})) as { error?: string };
      if (!uploaded.ok) throw new Error(responseBody.error ?? "تعذر رفع الملف إلى البوابة.");
      setNotice("تم رفع الملف وحفظه داخل البوابة.");
      setForm(null);
      await loadData(user);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر رفع الملف.");
    }
  }

  async function downloadDocument(id: number) {
    try {
      const result = await portalApi<{ downloadUrl: string }>(`/portal/documents/${id}/download-url`);
      window.open(result.downloadUrl, "_blank", "noopener,noreferrer");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تعذر فتح الملف.");
    }
  }

  if (checking) return <main className="usp-loading" dir="rtl">جارٍ تجهيز بوابة أندر سكوب…</main>;
  if (!user) return <main className="usp-login-page" dir={direction}>
    <section className="usp-login-card">
      <a href="/" className="usp-brand usp-login-brand"><img className="usp-login-logo" src="/underscope-logo.jpg" alt="شعار أندر سكوب" /></a>
      <div className="usp-login-copy"><span className="usp-eyebrow">بوابة المنشآت والعمليات</span><h1>{tr("إدارة أكثر وضوحًا. امتثال أكثر أمانًا.", "Clearer operations. Safer compliance.")}</h1><p>{tr("تسجيل الدخول إلى مساحة عمل أندر سكوب الآمنة.", "Sign in to the secure UNDER SCOPE workspace.")}</p></div>
      <form className="usp-login-form" onSubmit={login}>
        <Field label={tr("البريد الإلكتروني أو اسم المستخدم", "Email or username")}><Input name="username" required autoComplete="username" /></Field>
        <Field label={tr("كلمة المرور", "Password")}><Input name="password" required type="password" autoComplete="current-password" /></Field>
        {error && <p className="usp-error" role="alert">{error}</p>}
        <button className="usp-button usp-button-primary usp-login-submit" type="submit" disabled={loading}>{loading ? tr("جارٍ التحقق…", "Signing in…") : tr("دخول آمن", "Sign in securely")}</button>
      </form>
      <footer className="usp-login-foot"><ShieldCheck size={16} />{tr("الرسوم الحكومية على العميل · متابعة التجديد عبر معقب الشركة", "Government fees are paid by the client · renewals handled by the company PRO")}</footer>
    </section>
  </main>;

  const title = nav.find((item) => item.id === page);
  return <div className="usp-app" dir={direction}>
    <aside className="usp-sidebar">
      <a href="/" className="usp-brand"><img className="usp-brand-mark" src="/underscope-logo.jpg" alt="" /><span><b>UNDER SCOPE</b><small>{tr("منصة الامتثال", "Compliance platform")}</small></span></a>
      <div className="usp-workspace-label">{tr("مساحة العمل", "WORKSPACE")}</div>
      <nav className="usp-nav">{nav.map(({ id, label, english: englishLabel, icon: Icon }) =>
        <button key={id} type="button" className={page === id ? "active" : ""} onClick={() => { setPage(id); setForm(null); setError(""); setNotice(""); }}>
          <Icon size={18} /><span>{english ? englishLabel : label}</span>{page === id && <ChevronLeft size={15} />}
        </button>)}</nav>
      <div className="usp-sidebar-bottom">
        <span className="usp-live-dot" />
        <span>{tr("جلسة آمنة ومشفرة", "Secure session")}</span>
      </div>
    </aside>
    <main className="usp-main">
      <header className="usp-topbar">
        <div className="usp-breadcrumb"><span>UNDER SCOPE</span><ChevronLeft size={14} /><b>{title ? english ? title.english : title.label : ""}</b></div>
        <div className="usp-top-actions">
          <button type="button" className="usp-language" onClick={() => setLanguage(english ? "ar" : "en")}><Globe2 size={16} />{english ? "العربية" : "EN"}</button>
          <button type="button" className="usp-refresh" onClick={() => void loadData(user)} disabled={loading} aria-label="تحديث"><RefreshCw size={17} /></button>
          <div className="usp-profile"><span className="usp-avatar">{user.fullName.trim().slice(0, 1)}</span><span><b>{user.fullName}</b><small>{roleLabels[user.role]}</small></span></div>
          <button type="button" className="usp-logout" onClick={() => void logout()} aria-label="تسجيل الخروج"><LogOut size={17} /></button>
        </div>
      </header>
      <section className="usp-content">
        <div className="usp-page-heading">
          <div><span className="usp-eyebrow">{tr("أندر سكوب · الخبر", "UNDER SCOPE · AL KHOBAR")}</span><h1>{title ? english ? title.english : title.label : ""}</h1><p>{page === "overview" ? tr("متابعة استباقية للامتثال والتجديد والعمليات في مكان واحد.", "Proactive compliance, renewals, and operations in one place.") : tr("بيانات منظمة وصلاحيات مرتبطة بدورك.", "Organized records and role-based access.")}</p></div>
          {page !== "overview" && page !== "audit-log" && page !== "users" && page !== "reports" && page !== "contracts" && !(page === "licenses" && user.role === "pro") && <button className="usp-button usp-button-primary" type="button" onClick={() => { setForm(form ? null : page); setError(""); setNotice(""); }}><Plus size={16} />{tr("إضافة سجل", "Add record")}</button>}
          {page === "reports" && user.role !== "client" && <button className="usp-button usp-button-primary" type="button" onClick={() => { setForm(form ? null : page); setError(""); setNotice(""); }}><Plus size={16} />{tr("إنشاء تقرير", "Generate report")}</button>}
          {page === "users" && <button className="usp-button usp-button-primary" type="button" onClick={() => { setForm(form ? null : page); setError(""); setNotice(""); }}><Plus size={16} />إضافة مستخدم</button>}
          {page === "contracts" && user.role === "client" && <button className="usp-button usp-button-primary" type="button" onClick={() => { setForm(form ? null : page); setError(""); setNotice(""); }}><Plus size={16} />طلب إعداد عقد</button>}
        </div>
        {error && <div className="usp-alert usp-alert-error" role="alert"><AlertTriangle size={17} />{error}</div>}
        {notice && <div className="usp-alert usp-alert-success" role="status"><Check size={17} />{notice}</div>}
        {loading && <div className="usp-loading-strip"><span /></div>}
        {page === "overview" && <OverviewPanel data={data} user={user} english={english} />}
        {page === "entities" && <>
          {form === "entities" && <FormPanel title="إضافة منشأة أو عقد" onCancel={() => setForm(null)} onSubmit={(event) => {
            event.preventDefault(); const f = new FormData(event.currentTarget);
            void submitJson("/portal/entities", {
              name: f.get("name"), entityType: f.get("entityType"), zone: f.get("zone"), commercialRegNo: f.get("commercialRegNo"),
              municipalityLicenseNo: f.get("municipalityLicenseNo"), civilDefenseCertNo: f.get("civilDefenseCertNo"),
              leaseExpiryDate: f.get("leaseExpiryDate") || null, nationalAddress: f.get("nationalAddress"), contactName: f.get("contactName"),
              contactEmail: f.get("contactEmail"), contactPhone: f.get("contactPhone"), contractStatus: f.get("contractStatus"),
              contractStartDate: f.get("contractStartDate") || null,
            });
          }}>
            <Field label="اسم المنشأة"><Input name="name" required minLength={2} /></Field><Field label="نوع المنشأة"><Select name="entityType"><option value="institution">مؤسسة · 5,000 ر.س</option><option value="company">شركة · 10,000 ر.س</option></Select></Field>
            <Field label="المنطقة / الحي"><Input name="zone" defaultValue="صناعية الثقبة" /></Field><Field label="حالة العقد"><Select name="contractStatus"><option value="prospect">فرصة محتملة</option><option value="active">نشط</option><option value="completed">مكتمل</option><option value="cancelled">ملغي</option></Select></Field>
            <Field label="السجل التجاري"><Input name="commercialRegNo" /></Field><Field label="رخصة بلدي"><Input name="municipalityLicenseNo" /></Field><Field label="شهادة الدفاع المدني"><Input name="civilDefenseCertNo" /></Field><Field label="انتهاء عقد الإيجار"><Input name="leaseExpiryDate" type="date" /></Field>
            <Field label="العنوان الوطني"><Input name="nationalAddress" /></Field><Field label="جهة التواصل"><Input name="contactName" /></Field><Field label="البريد الإلكتروني"><Input name="contactEmail" type="email" /></Field><Field label="رقم الهاتف"><Input name="contactPhone" /></Field><Field label="تاريخ بداية العقد"><Input name="contractStartDate" type="date" /></Field>
            <p className="usp-note usp-span-all">الرسوم الحكومية ورسوم البلدية والتراخيص والغرامات والإنشاءات والصيانة على العميل. قيمة الباقة تحدد حسب نوع المنشأة.</p>
          </FormPanel>}
          <Table headers={["المنشأة", "النوع / الباقة", "المنطقة", "الحالة", "قيمة العقد", "التواصل"]} rows={data.entities.map((entity) => [
            <b>{entity.name}</b>, entity.entityType === "institution" ? "مؤسسة · 5,000 ر.س" : "شركة · 10,000 ر.س", entity.zone || "—",
            <Status value={entity.contractStatus} label={contractLabel(entity.contractStatus)} />, money(entity.contractValue), entity.contactName || entity.contactEmail || "—",
          ])} />
        </>}
        {page === "contracts" && <>
          {user.role === "ceo" && <div className="usp-admin-filters">
            <Field label={tr("بحث بالعقد أو المنشأة أو العميل", "Search contracts, entities, or clients")}><Input value={contractSearch} onChange={(event) => setContractSearch(event.target.value)} placeholder={tr("اسم أو رقم الطلب أو الخدمة", "Name, request ID, or service")} /></Field>
            <Field label={tr("حالة العقد", "Contract status")}><Select value={contractStatusFilter} onChange={(event) => setContractStatusFilter(event.target.value)}>
              <option value="all">{tr("كل الحالات", "All statuses")}</option><option value="pending_review">{tr("بانتظار المراجعة", "Pending review")}</option><option value="awaiting_client_signature">{tr("بانتظار توقيع العميل", "Awaiting client signature")}</option><option value="client_signed">{tr("بانتظار اعتماد الشركة", "Awaiting company approval")}</option><option value="approved">{tr("معتمد", "Approved")}</option><option value="rejected">{tr("مرفوض", "Rejected")}</option>
            </Select></Field>
            <Field label={tr("عرض السجلات", "Records")}><Select value={contractArchiveFilter} onChange={(event) => setContractArchiveFilter(event.target.value as "active" | "archived" | "all")}>
              <option value="active">{tr("العقود الحالية", "Current contracts")}</option><option value="archived">{tr("الأرشيف", "Archived")}</option><option value="all">{tr("الكل", "All")}</option>
            </Select></Field>
          </div>}
          {form === "contracts" && user.role === "client" && <FormPanel title="طلب إعداد عقد" onCancel={() => setForm(null)} onSubmit={(event) => {
            event.preventDefault(); const f = new FormData(event.currentTarget);
            void submitJson("/portal/contracts", {
              representativeName: f.get("representativeName"),
              representativeTitle: f.get("representativeTitle"),
              requestedService: f.get("requestedService"),
              customerNotes: f.get("customerNotes"),
            });
          }}>
            <Field label="ممثل المنشأة"><Input name="representativeName" defaultValue={user.fullName} required minLength={2} /></Field>
            <Field label="صفة الممثل"><Input name="representativeTitle" required maxLength={120} placeholder="مالك، مدير، مفوض..." /></Field>
            <Field label="الخدمة المطلوبة"><TextArea name="requestedService" required minLength={5} maxLength={3000} rows={4} /></Field>
            <Field label="ملاحظات إضافية"><TextArea name="customerNotes" maxLength={2000} rows={3} /></Field>
            <p className="usp-note usp-span-all">يرتبط الطلب تلقائيًا بالمنشأة المسجلة في حسابك. بعد مراجعة الشركة ستجد العقد هنا للتوقيع، ثم تعتمده الشركة.</p>
          </FormPanel>}
          {!filteredContracts.length ? <Empty>{data.contracts.length ? tr("لا توجد عقود تطابق خيارات البحث.", "No contracts match these filters.") : tr("لا توجد طلبات عقود.", "No contract requests yet.")}</Empty> : <div className="usp-contract-list">{filteredContracts.map((request) =>
            <article className={`usp-card usp-contract-card ${request.status === "approved" ? "is-approved" : ""}`} data-contract-status={request.status} data-print-target={printingContractId === request.id ? "true" : "false"} key={request.id}>
              <div className="usp-contract-heading">
                <div><span className="usp-eyebrow">{user.role === "ceo" ? request.entityName : "طلب عقد"}</span><h2>{request.representativeName}{request.representativeTitle ? ` · ${request.representativeTitle}` : ""}</h2></div>
                <Status value={request.status} label={contractRequestStatusLabel(request.status)} />
              </div>
              {user.role === "ceo" && <div className="usp-admin-row-actions">
                {["pending_review", "client_signed"].includes(request.status) && <button type="button" className="usp-link-button" onClick={() => {
                  if (window.confirm(tr("هل تريد رفض طلب العقد؟", "Reject this contract request?"))) void submitJson(`/portal/contracts/${request.id}`, { status: "rejected" }, "PATCH");
                }}>{tr("رفض الطلب", "Reject request")}</button>}
                <button type="button" className="usp-link-button" onClick={() => {
                  const restoring = Boolean(request.archivedAt);
                  if (window.confirm(restoring ? tr("استعادة هذا العقد وإظهاره للعميل؟", "Restore this contract and show it to the client?") : tr("أرشفة العقد وإخفاؤه من حساب العميل؟ سيبقى محفوظًا في سجل الإدارة.", "Archive this contract and hide it from the client? It will remain in the admin records."))) {
                    void submitJson(`/portal/contracts/${request.id}`, { archived: !restoring }, "PATCH");
                  }
                }}>{request.archivedAt ? tr("استعادة من الأرشيف", "Restore from archive") : tr("أرشفة", "Archive")}</button>
                {!request.archivedAt && ["pending_review", "rejected"].includes(request.status) && !request.clientSignedAt && !request.approvedAt && <button type="button" className="usp-link-button is-danger" onClick={() => {
                  if (window.confirm(tr("سيُحذف طلب العقد نهائيًا لأنه لم يُوقّع. هل تريد المتابعة؟", "This unsigned contract request will be permanently deleted. Continue?"))) {
                    void submitJson(`/portal/contracts/${request.id}`, {}, "DELETE");
                  }
                }}>{tr("حذف الطلب", "Delete request")}</button>}
              </div>}
              {request.archivedAt && user.role === "ceo" && <p className="usp-note">{tr("هذا العقد مؤرشف ولن يظهر للعميل.", "This contract is archived and hidden from the client.")}</p>}
              <p><b>الخدمة المطلوبة:</b> {request.requestedService}</p>
              {request.customerNotes && <p><b>ملاحظات العميل:</b> {request.customerNotes}</p>}
              <p className="usp-muted">المنشأة: {request.entityName} · السجل التجاري: {request.commercialRegNo || "—"} · قيمة الباقة: {request.packageValue ? money(request.packageValue) : "بانتظار تحديدها"}</p>
              <p className="usp-muted">تاريخ الطلب: {new Date(request.createdAt).toLocaleDateString("ar-SA")}</p>
              {(user.role === "ceo" || request.status === "awaiting_client_signature" || request.status === "client_signed" || request.status === "approved") && request.contractText && <div className="usp-contract-document">
                <div className="usp-contract-letterhead">
                  <img src="/underscope-logo.jpg" alt="UNDER SCOPE" />
                  <div>سجل تجاري: 7055587682<br />Underscope.sa</div>
                </div>
                <h3>عقد تقديم خدمات الحماية الاستباقية والامتثال الرقابي والتعقيب الإداري</h3>
                <a className="usp-contract-source-link" href="/under-scope-contract-template.pdf" target="_blank" rel="noreferrer">فتح نموذج العقد الأصلي (PDF)</a>
                <p className="usp-muted">{request.entityType === "company" ? "شركة" : "مؤسسة"} · {request.entityName} · السجل التجاري: {request.commercialRegNo || "—"}</p>
                <p><b>قيمة الباقة:</b> {request.packageValue ? money(request.packageValue) : "غير محددة"} · <b>مدة العقد:</b> {request.contractStartDate && request.contractEndDate
                  ? `${new Date(`${request.contractStartDate}T00:00:00`).toLocaleDateString("ar-SA")} إلى ${new Date(`${request.contractEndDate}T00:00:00`).toLocaleDateString("ar-SA")}`
                  : "تحددها الشركة قبل الإرسال"}</p>
                <pre>{request.contractText}</pre>
                {request.clientSignedAt && <p className="usp-muted">توقيع العميل: {request.clientSignatureName} · {new Date(request.clientSignedAt).toLocaleString("ar-SA")}</p>}
                {request.approvedAt && <p className="usp-muted">اعتماد وتوقيع الشركة: {request.approvedByName} · {new Date(request.approvedAt).toLocaleString("ar-SA")}</p>}
              </div>}
              {request.companyNote && <p className="usp-note">ملاحظة الشركة: {request.companyNote}</p>}
              {user.role === "client" && request.status === "awaiting_client_signature" && <form className="usp-contract-update" onSubmit={(event) => {
                event.preventDefault(); const f = new FormData(event.currentTarget);
                if (!f.get("acceptContract")) return;
                void submitJson(`/portal/contracts/${request.id}/sign`, {
                  signatureName: f.get("signatureName"),
                  acceptedTerms: true,
                });
              }}>
                <Field label="اسمك الكامل للتوقيع"><Input name="signatureName" defaultValue={request.representativeName} required minLength={2} /></Field>
                <label className="usp-contract-consent"><input name="acceptContract" type="checkbox" required /> أقرّ بأنني قرأت نص العقد وأوافق على توقيعه إلكترونيًا.</label>
                <p className="usp-note">يسجل الموقع الاسم ووقت التأكيد داخل البوابة؛ لا يستخدم هذا التدفق مزود توقيع إلكتروني خارجي.</p>
                <button className="usp-button usp-button-primary" type="submit"><Check size={16} />توقيع العقد</button>
              </form>}
              {user.role === "ceo" && request.status === "pending_review" && <form className="usp-contract-update" onSubmit={(event) => {
                event.preventDefault(); const f = new FormData(event.currentTarget);
                if (!f.get("contractReviewed")) return;
                void submitJson(`/portal/contracts/${request.id}`, {
                  status: "awaiting_client_signature",
                  contractText: f.get("contractText"),
                  packageValue: Number(f.get("packageValue")),
                  contractStartDate: f.get("contractStartDate"),
                  contractEndDate: f.get("contractEndDate"),
                  contractReviewed: true,
                }, "PATCH");
              }}>
                <Field label="قيمة الباقة (ريال سعودي)"><Input name="packageValue" type="number" min="0.01" max="100000000" step="0.01" defaultValue={request.packageValue ?? ""} required /></Field>
                <Field label="تاريخ بداية العقد"><Input name="contractStartDate" type="date" defaultValue={request.contractStartDate ?? ""} required /></Field>
                <Field label="تاريخ نهاية العقد"><Input name="contractEndDate" type="date" defaultValue={request.contractEndDate ?? ""} required /></Field>
                <Field label="راجع وعدّل مسودة العقد قبل إرسالها للعميل"><TextArea name="contractText" defaultValue={request.contractText || initialContractText(request)} minLength={50} maxLength={20000} rows={10} required /></Field>
                <p className="usp-note usp-span-all">راجع النص مقابل <a href="/under-scope-contract-template.pdf" target="_blank" rel="noreferrer">نموذج العقد الأصلي</a>، ثم أكمل بياناته وراجع قيمة الباقة وفترة العقد قبل الإرسال.</p>
                <label className="usp-contract-consent usp-span-all"><input name="contractReviewed" type="checkbox" required /> أؤكد أنني راجعت النص الكامل وبيانات قيمة الباقة ومدة العقد قبل إرساله للعميل.</label>
                <button className="usp-button usp-button-primary" type="submit"><Check size={16} />إرسال للعميل للتوقيع</button>
              </form>}
              {user.role === "ceo" && request.status === "client_signed" && <form className="usp-contract-update" onSubmit={(event) => {
                event.preventDefault(); const f = new FormData(event.currentTarget);
                if (!f.get("confirmApproval")) return;
                void submitJson(`/portal/contracts/${request.id}`, {
                  status: "approved",
                  approvalName: f.get("approvalName"),
                  approvalConfirmed: true,
                }, "PATCH");
              }}>
                <Field label="اسم المفوض عن أندر سكوب للتوقيع"><Input name="approvalName" required minLength={2} /></Field>
                <label className="usp-contract-consent"><input name="confirmApproval" type="checkbox" required /> راجعت العقد وأعتمده وأوقّعه إلكترونيًا.</label>
                <p className="usp-note">يسجل الموقع الاسم ووقت الاعتماد داخل البوابة؛ لا يستخدم هذا التدفق مزود توقيع إلكتروني خارجي.</p>
                <button className="usp-button usp-button-primary" type="submit"><Check size={16} />اعتماد وتوقيع العقد</button>
              </form>}
              {user.role === "client" && request.status === "client_signed" && <p className="usp-note">تم توقيعك، والعقد بانتظار مراجعة واعتماد الشركة.</p>}
              {(user.role === "client" || user.role === "ceo") && request.status === "approved" && <button className="usp-button usp-button-primary usp-contract-print" type="button" onClick={() => {
                setPrintingContractId(request.id);
                window.addEventListener("afterprint", () => setPrintingContractId(null), { once: true });
                window.setTimeout(() => window.print(), 0);
              }}><FileText size={16} />طباعة / حفظ العقد</button>}
              {user.role === "ceo" && request.status === "approved" && <p className="usp-note">تم اعتماد العقد وتوقيعه إلكترونيًا، وأصبح ظاهرًا للعميل.</p>}
            </article>
          )}</div>}
        </>}
        {page === "users" && <>
          {form === "users" && <FormPanel title="إنشاء حساب وصلاحية" onCancel={() => setForm(null)} onSubmit={(event) => {
            event.preventDefault(); const f = new FormData(event.currentTarget);
            void submitJson("/portal/users", { fullName: f.get("fullName"), email: f.get("email"), password: f.get("password"), role: f.get("role"), entityId: f.get("entityId") ? Number(f.get("entityId")) : null });
          }}>
            <Field label="الاسم الكامل"><Input name="fullName" required /></Field><Field label="البريد الإلكتروني"><Input name="email" type="email" required /></Field><Field label="كلمة مرور مؤقتة (12 حرفًا على الأقل)"><Input name="password" type="password" minLength={12} required /></Field>
            <Field label="الدور"><Select name="role"><option value="inspector">مفتش امتثال</option><option value="pro">معقب الشركة</option><option value="finance_ops">المالية والعمليات</option><option value="client">عميل</option><option value="ceo">الرئيس التنفيذي</option></Select></Field>
            <Field label="منشأة العميل (لحساب العميل)"><Select name="entityId"><option value="">—</option>{data.entities.map((entity) => <option key={entity.id} value={entity.id}>{entity.name}</option>)}</Select></Field>
            <p className="usp-note usp-span-all">لا تشارك كلمة المرور المؤقتة عبر قناة عامة. يمكن تحديث كلمة المرور من لوحة المستخدمين.</p>
          </FormPanel>}
          <div className="usp-admin-filters">
            <Field label={tr("بحث بالاسم أو البريد أو المنشأة", "Search name, email, or entity")}><Input value={userSearch} onChange={(event) => setUserSearch(event.target.value)} placeholder={tr("اكتب للبحث", "Type to search")} /></Field>
            <Field label={tr("الدور", "Role")}><Select value={userRoleFilter} onChange={(event) => setUserRoleFilter(event.target.value)}>
              <option value="all">{tr("كل الأدوار", "All roles")}</option><option value="ceo">{tr("الرئيس التنفيذي", "CEO")}</option><option value="inspector">{tr("مفتش امتثال", "Compliance inspector")}</option><option value="pro">{tr("معقب الشركة", "Company PRO")}</option><option value="finance_ops">{tr("المالية والعمليات", "Finance and operations")}</option><option value="client">{tr("عميل", "Client")}</option>
            </Select></Field>
            <Field label={tr("حالة الحساب", "Account status")}><Select value={userStatusFilter} onChange={(event) => setUserStatusFilter(event.target.value)}>
              <option value="all">{tr("الكل", "All")}</option><option value="active">{tr("نشط", "Active")}</option><option value="inactive">{tr("موقوف", "Inactive")}</option>
            </Select></Field>
          </div>
          <p className="usp-note">{tr("لحذف حساب، أوقفه أولًا. لا يمكن حذف أو إيقاف حساب المدير.", "Deactivate an account before deleting it. CEO accounts cannot be deactivated or deleted.")}</p>
          <Table headers={["الاسم", "البريد", "الدور", "المنشأة", "الحالة", "الإجراء"]} rows={filteredUsers.map((account) => [
            <b>{account.fullName}</b>, account.email,
            <Select aria-label={`صلاحية ${account.fullName}`} value={account.role} disabled={account.role === "ceo"} onChange={(event) => void submitJson(`/portal/users/${account.id}`, { role: event.target.value }, "PATCH")}>
              <option value="ceo">{tr("الرئيس التنفيذي", "CEO")}</option><option value="inspector">{tr("مفتش امتثال", "Compliance inspector")}</option><option value="pro">{tr("معقب الشركة", "Company PRO")}</option><option value="finance_ops">{tr("المالية والعمليات", "Finance and operations")}</option><option value="client" disabled={!account.entityId}>{tr("العميل", "Client")}</option>
            </Select>,
            data.entities.find((e) => e.id === account.entityId)?.name ?? "—",
            <Status value={account.isActive ? "active" : "inactive"} label={account.isActive ? tr("نشط", "Active") : tr("موقوف", "Inactive")} />,
            <div className="usp-admin-row-actions">
              <button type="button" className="usp-link-button" disabled={account.role === "ceo"} title={account.role === "ceo" ? tr("حساب المدير محمي", "CEO account is protected") : ""} onClick={() => void submitJson(`/portal/users/${account.id}`, { isActive: !account.isActive }, "PATCH")}>{account.isActive ? tr("إيقاف", "Deactivate") : tr("تفعيل", "Activate")}</button>
              <button type="button" className="usp-link-button is-danger" disabled={account.isActive || account.role === "ceo"} title={account.isActive ? tr("أوقف الحساب أولًا", "Deactivate the account first") : account.role === "ceo" ? tr("لا يمكن حذف حساب المدير", "CEO accounts cannot be deleted") : ""} onClick={() => {
                if (window.confirm(tr(`حذف حساب ${account.fullName} نهائيًا؟`, `Permanently delete ${account.fullName}'s account?`))) void submitJson(`/portal/users/${account.id}`, {}, "DELETE");
              }}>{tr("حذف", "Delete")}</button>
            </div>,
          ])} />
        </>}
        {page === "licenses" && <>
          {form === "licenses" && <FormPanel title="إضافة ترخيص / تجديد" onCancel={() => setForm(null)} onSubmit={(event) => {
            event.preventDefault(); const f = new FormData(event.currentTarget);
            void submitJson("/portal/licenses", { entityId: Number(f.get("entityId")), title: f.get("title"), licenseType: f.get("licenseType"), issueDate: f.get("issueDate") || null, expiryDate: f.get("expiryDate"), proStatus: f.get("proStatus"), assignedProId: f.get("assignedProId") ? Number(f.get("assignedProId")) : null, governmentFeesNote: "الرسوم الحكومية على العميل" });
          }}>
            <Field label="المنشأة"><EntitySelect entities={data.entities} /></Field><Field label="اسم الترخيص"><Input name="title" required /></Field><Field label="النوع"><Select name="licenseType"><option>السجل التجاري</option><option>رخصة بلدي</option><option>شهادة الدفاع المدني</option><option>عقد الإيجار</option><option>العنوان الوطني</option><option>أخرى</option></Select></Field><Field label="تاريخ الإصدار"><Input name="issueDate" type="date" /></Field><Field label="تاريخ الانتهاء"><Input name="expiryDate" type="date" required /></Field>
            {user.role !== "client" && <Field label="حالة المعالجة"><Select name="proStatus"><option value="pending">بانتظار المتابعة</option><option value="in_progress">قيد الإجراء لدى المعقب</option><option value="awaiting_client_payment">بانتظار سداد العميل</option><option value="completed">مكتمل</option></Select></Field>}
            {user.role === "ceo" && <Field label="المعقب المسؤول"><Select name="assignedProId"><option value="">—</option>{data.users.filter((item) => item.role === "pro" && item.isActive).map((account) => <option key={account.id} value={account.id}>{account.fullName}</option>)}</Select></Field>}
            <p className="usp-note usp-span-all">متابعة ما بعد التعاقد ومعالجة التجديد عبر معقب الشركة. الرسوم الحكومية على العميل.</p>
          </FormPanel>}
          <Table headers={["المنشأة", "الترخيص", "تاريخ الانتهاء", "التنبيه", "حالة المعقب", "الرسوم", ...(user.role === "pro" || user.role === "ceo" ? ["الإجراء"] : [])]} rows={data.licenses.map((license) => [
            license.entityName, <b>{license.title}</b>, license.expiryDate,
            <Status value={license.daysUntilExpiry < 0 ? "overdue" : license.daysUntilExpiry <= 15 ? "critical" : license.daysUntilExpiry <= 45 ? "warning" : "active"} label={license.daysUntilExpiry < 0 ? `متأخر ${Math.abs(license.daysUntilExpiry)} يوم` : `متبقي ${license.daysUntilExpiry} يوم`} />,
            proStatusLabel(license.proStatus), "على العميل",
            ...(user.role === "pro" || user.role === "ceo" ? [<Select aria-label={`حالة ${license.title}`} value={license.proStatus} onChange={(event) => void submitJson(`/portal/licenses/${license.id}`, { proStatus: event.target.value }, "PATCH")}><option value="pending">بانتظار المتابعة</option><option value="in_progress">قيد الإجراء</option><option value="awaiting_client_payment">بانتظار سداد العميل</option><option value="completed">مكتمل</option></Select>] : []),
          ])} />
        </>}
        {page === "audits" && <>
          {form === "audits" && <FormPanel title="تسجيل تدقيق امتثال" onCancel={() => setForm(null)} onSubmit={(event) => {
            event.preventDefault(); const f = new FormData(event.currentTarget); const photoUrls = String(f.get("photoUrls") ?? "").split(",").map((id) => id.trim()).filter(Boolean);
            const description = String(f.get("finding") ?? "").trim();
            void submitJson("/portal/audits", { entityId: Number(f.get("entityId")), auditType: f.get("auditType"), auditDate: f.get("auditDate"), summary: f.get("summary"), findings: description ? [{ severity: f.get("severity"), description, photoUrls }] : [] });
          }}>
            <Field label="المنشأة"><EntitySelect entities={data.entities} /></Field><Field label="نوع التدقيق"><Select name="auditType"><option value="field">ميداني</option><option value="desk">مكتبي</option></Select></Field><Field label="تاريخ التدقيق"><Input name="auditDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} /></Field><Field label="ملخص التدقيق"><TextArea name="summary" /></Field>
            <Field label="الملاحظة / النتيجة"><TextArea name="finding" /></Field><Field label="الخطورة"><Select name="severity"><option value="critical">حرج</option><option value="medium">متوسط</option><option value="minor">بسيط</option></Select></Field>
            <Field label="أرقام ملفات الصور المرفوعة (مفصولة بفواصل)"><Input name="photoUrls" placeholder="ارفع الصور من تبويب الملفات ثم أدخل أرقامها" /></Field>
          </FormPanel>}
          {!data.audits.length ? <Empty /> : <div className="usp-audit-list">{data.audits.map((audit) => <article className="usp-audit-card" key={audit.id}>
            <div className="usp-audit-top"><div><span className="usp-eyebrow">{audit.auditType === "field" ? "تدقيق ميداني" : "تدقيق مكتبي"} · {audit.auditDate}</span><h3>{audit.entityName}</h3></div><span className="usp-avatar usp-avatar-gold"><ShieldCheck size={18} /></span></div>
            {audit.summary && <p>{audit.summary}</p>}
            {audit.findings.map((finding) => <div className="usp-finding" key={finding.id}><div><Status value={finding.severity} label={severityLabel(finding.severity)} /><Status value={finding.status} label={findingStatusLabel(finding.status)} /></div><p>{finding.description}</p>{finding.photoUrls.length > 0 && <div className="usp-finding-files">{finding.photoUrls.map((documentId) => <button key={documentId} type="button" className="usp-link-button" onClick={() => void downloadDocument(Number(documentId))}>فتح مرفق التدقيق #{documentId}</button>)}</div>}{finding.closureNote && <small>{finding.closureNote}</small>}{user.role !== "client" && finding.status !== "closed" && <button className="usp-link-button" type="button" onClick={() => void submitJson(`/portal/audit-findings/${finding.id}`, { status: finding.status === "open" ? "in_progress" : "closed", closureNote: finding.status === "in_progress" ? "تمت معالجة الملاحظة" : finding.closureNote }, "PATCH")}>{finding.status === "open" ? "بدء المعالجة" : "إغلاق الملاحظة"}</button>}</div>)}
          </article>)}</div>}
        </>}
        {page === "attendance" && <>
          {form === "attendance" && user.role !== "client" && <FormPanel title="تسجيل حضور وانصراف" onCancel={() => setForm(null)} onSubmit={(event) => {
            event.preventDefault(); const f = new FormData(event.currentTarget);
            void submitJson("/portal/attendance", { entityId: Number(f.get("entityId")), employeeName: f.get("employeeName"), logDate: f.get("logDate"), checkIn: f.get("checkIn") || null, checkOut: f.get("checkOut") || null, locationMethod: f.get("locationMethod"), locationVerified: f.get("locationVerified") === "on", siteName: f.get("siteName"), lateMinutes: Number(f.get("lateMinutes") || 0), absence: f.get("absence") === "on", earlyDepartureMinutes: Number(f.get("earlyDepartureMinutes") || 0), overtimeMinutes: Number(f.get("overtimeMinutes") || 0), notes: f.get("notes") });
          }}>
            <Field label="المنشأة"><EntitySelect entities={data.entities} /></Field><Field label="اسم الموظف"><Input name="employeeName" required /></Field><Field label="التاريخ"><Input name="logDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} /></Field><Field label="وقت الحضور"><Input name="checkIn" type="time" /></Field><Field label="وقت الانصراف"><Input name="checkOut" type="time" /></Field><Field label="طريقة التحقق"><Select name="locationMethod"><option value="gps">GPS</option><option value="site">تسجيل في الموقع</option><option value="manual">يدوي</option></Select></Field><Field label="اسم الموقع"><Input name="siteName" /></Field><Field label="دقائق التأخير"><Input name="lateMinutes" type="number" min="0" defaultValue="0" /></Field><Field label="دقائق الانصراف المبكر"><Input name="earlyDepartureMinutes" type="number" min="0" defaultValue="0" /></Field><Field label="دقائق العمل الإضافي"><Input name="overtimeMinutes" type="number" min="0" defaultValue="0" /></Field>
            <label className="usp-check"><input name="locationVerified" type="checkbox" />تم التحقق من الموقع</label><label className="usp-check"><input name="absence" type="checkbox" />غياب</label>
            <Field label="ملاحظات"><TextArea name="notes" /></Field>
          </FormPanel>}
          <Table headers={["المنشأة", "الموظف", "التاريخ", "الحضور", "الانصراف", "الملاحظات"]} rows={data.attendance.map((item) => [
            item.entityName, item.employeeName, item.logDate, item.absence ? <Status value="غائب" /> : item.checkIn ?? "—",
            item.checkOut ?? "—", item.absence ? "غياب" : item.lateMinutes ? `تأخر ${item.lateMinutes} د` : item.earlyDepartureMinutes ? `انصراف مبكر ${item.earlyDepartureMinutes} د` : item.overtimeMinutes ? `إضافي ${item.overtimeMinutes} د` : "منتظم",
          ])} />
        </>}
        {page === "finance" && <>
          {form === "finance" && user.role !== "client" && <FormPanel title="إضافة قيد مالي" onCancel={() => setForm(null)} onSubmit={(event) => {
            event.preventDefault(); const f = new FormData(event.currentTarget);
            void submitJson("/portal/finance", { entityId: Number(f.get("entityId")), entryType: f.get("entryType"), category: f.get("category"), description: f.get("description"), amount: Number(f.get("amount")), entryDate: f.get("entryDate"), status: f.get("status"), invoiceNumber: f.get("invoiceNumber") });
          }}>
            <Field label="المنشأة"><EntitySelect entities={data.entities} /></Field><Field label="نوع القيد"><Select name="entryType"><option value="income">إيراد / مستحق</option><option value="expense">مصروف / مستحق دفع</option></Select></Field><Field label="التصنيف"><Select name="category"><option>باقة الخدمة</option><option>رسوم حكومية</option><option>رواتب</option><option>تشغيل</option><option>أخرى</option></Select></Field><Field label="المبلغ (ر.س)"><Input name="amount" type="number" min="0.01" step="0.01" required /></Field><Field label="التاريخ"><Input name="entryDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} /></Field><Field label="الحالة"><Select name="status"><option value="paid">مدفوع / محصل</option><option value="pending">مستحق</option></Select></Field><Field label="الوصف"><Input name="description" required /></Field><Field label="رقم الفاتورة"><Input name="invoiceNumber" /></Field><p className="usp-note usp-span-all">الرسوم الحكومية ورسوم البلدية والتراخيص والغرامات على العميل.</p>
          </FormPanel>}
          {data.financeSummary && <div className="usp-stats usp-stats-four">{[
            ["المبالغ المحصلة", money(data.financeSummary.collected), "collected"], ["المستحقات", money(data.financeSummary.receivables), "pending"],
            ["المصروفات", money(data.financeSummary.expenses), "expense"], ["المبالغ المطلوب سدادها", money(data.financeSummary.payables), "payable"],
          ].map(([label, value, key]) => <StatCard key={key} label={label} value={value} icon={<WalletCards size={18} />} />)}</div>}
          {user.role !== "client" && <Table headers={["المنشأة", "التاريخ", "القيد", "التصنيف", "الوصف", "المبلغ", "الحالة"]} rows={data.finance.map((entry) => [
            data.entities.find((entity) => entity.id === entry.entityId)?.name ?? "—", entry.entryDate, entry.entryType === "income" ? "إيراد" : "مصروف", entry.category, entry.description, money(entry.amount),
            <Status value={entry.status} label={entry.status === "paid" ? "مسدد" : "مستحق"} />,
          ])} />}
        </>}
        {page === "reports" && <>
          {form === "reports" && user.role !== "client" && <FormPanel title="إنشاء التقرير الشهري الموحد" onCancel={() => setForm(null)} onSubmit={(event) => {
            event.preventDefault(); const f = new FormData(event.currentTarget);
            void submitJson("/portal/reports", { entityId: Number(f.get("entityId")), month: f.get("month") });
          }}>
            <Field label="المنشأة"><EntitySelect entities={data.entities} /></Field><Field label="الشهر"><Input name="month" type="month" required defaultValue={new Date().toISOString().slice(0, 7)} /></Field><p className="usp-note usp-span-all">يجمع التقرير الإيرادات والمصروفات والامتثال والتجديدات والحضور في ملخص موحد.</p>
          </FormPanel>}
          <div className="usp-report-list">{data.reports.map((report) => <article className="usp-report-card" key={report.id}><div className="usp-report-heading"><span className="usp-icon-tile"><FileText size={19} /></span><div><h3>{report.snapshot.entityName as string} · {report.reportMonth}</h3><p>تم الإنشاء {new Date(report.createdAt).toLocaleDateString("ar-SA")}</p></div><button className="usp-icon-button" type="button" title="تنزيل ملخص التقرير" onClick={() => {
              const blob = new Blob([JSON.stringify(report.snapshot, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = `under-scope-report-${report.reportMonth}.json`; anchor.click(); URL.revokeObjectURL(url);
            }}><ArrowDownToLine size={17} /></button></div><ReportSummary snapshot={report.snapshot} /></article>)}</div>
          {!data.reports.length && <Empty>لا توجد تقارير بعد.</Empty>}
        </>}
        {page === "documents" && <>
          {form === "documents" && <form className="usp-form-panel" onSubmit={uploadDocument}>
            <div className="usp-form-heading"><h3>رفع وثيقة إلى البوابة</h3><button type="button" className="usp-icon-button" onClick={() => setForm(null)}>×</button></div>
            <div className="usp-form-grid"><Field label="المنشأة"><EntitySelect entities={data.entities} /></Field><Field label="نوع الملف"><Select name="documentType"><option value="commercial_register">السجل التجاري</option><option value="municipality_license">رخصة بلدي</option><option value="civil_defense">الدفاع المدني</option><option value="lease">عقد الإيجار</option><option value="national_address">العنوان الوطني</option><option value="invoice">فاتورة</option><option value="audit_photo">صورة تدقيق</option><option value="other">أخرى</option></Select></Field><Field label="PDF أو صورة (حتى 10 ميغابايت)"><Input name="file" type="file" accept=".pdf,image/jpeg,image/png,image/webp" required /></Field><p className="usp-note usp-span-all">تُحفظ الملفات بشكل خاص داخل البوابة. التخزين المؤقت محدود بـ100 ميغابايت إجمالًا؛ انقل الملفات إلى التخزين الدائم قبل انتهاء قاعدة البيانات المجانية.</p></div><div className="usp-form-actions"><button className="usp-button usp-button-primary" type="submit"><Upload size={16} />رفع</button><button className="usp-button usp-button-quiet" type="button" onClick={() => setForm(null)}>إلغاء</button></div>
          </form>}
          <Table headers={["المنشأة", "المعرف", "الملف", "النوع", "تاريخ الرفع", "الوصول"]} rows={data.documents.map((document) => [
            data.entities.find((entity) => entity.id === document.entityId)?.name ?? (user.role === "client" ? data.overview?.entity?.name : "—") ?? "—",
            `#${document.id}`,
            <b>{document.originalFileName}</b>, documentTypeLabel(document.documentType), new Date(document.createdAt).toLocaleDateString("ar-SA"),
            <button type="button" className="usp-link-button" onClick={() => void downloadDocument(document.id)}>فتح مؤقت وآمن</button>,
          ])} />
        </>}
        {page === "support" && <>
          {form === "support" && <FormPanel title="طلب تجديد أو مساعدة" onCancel={() => setForm(null)} onSubmit={(event) => {
            event.preventDefault(); const f = new FormData(event.currentTarget);
            void submitJson("/portal/support-requests", { entityId: user.role === "client" ? user.entityId : Number(f.get("entityId")), category: f.get("category"), subject: f.get("subject"), description: f.get("description") });
          }}>
            {user.role !== "client" && <Field label="المنشأة"><EntitySelect entities={data.entities} /></Field>}<Field label="نوع الطلب"><Select name="category"><option value="renewal">تجديد ترخيص</option><option value="document">مستندات</option><option value="audit">امتثال وتدقيق</option><option value="attendance">حضور وانصراف</option><option value="finance">مالية وفواتير</option><option value="other">أخرى</option></Select></Field><Field label="عنوان الطلب"><Input name="subject" required /></Field><Field label="التفاصيل"><TextArea name="description" required /></Field>
          </FormPanel>}
          <div className="usp-support-list">{data.support.map((request) => <article className="usp-support-card" key={request.id}><div><Status value={request.status} label={supportStatusLabel(request.status)} /><span className="usp-muted">{new Date(request.createdAt).toLocaleDateString("ar-SA")}</span></div><h3>{request.subject}</h3><p>{request.description}</p>{request.response && <div className="usp-response"><b>رد الفريق</b><p>{request.response}</p></div>}{user.role !== "client" && <button className="usp-link-button" type="button" onClick={() => void submitJson(`/portal/support-requests/${request.id}`, { status: request.status === "new" ? "in_progress" : "completed", response: request.response || "نعمل على متابعة طلبك." }, "PATCH")}>تحديث حالة الطلب</button>}</article>)}</div>
          {!data.support.length && <Empty>لا توجد طلبات دعم.</Empty>}
        </>}
        {page === "audit-log" && <Table headers={["المستخدم", "الدور", "الإجراء", "السجل", "المعرّف", "الوقت"]} rows={data.auditLog.map((row) => [
          row.actorName, roleLabels[row.actorRole], row.action === "created" ? "إنشاء" : row.action === "updated" ? "تحديث" : row.action === "generated" ? "توليد" : row.action,
          row.resource, row.resourceId ?? "—", new Date(row.createdAt).toLocaleString("ar-SA"),
        ])} />}
      </section>
    </main>
  </div>;
}

function EntitySelect({ entities }: { entities: Entity[] }) {
  return <Select name="entityId" required><option value="">اختر المنشأة</option>{entities.map((entity) => <option key={entity.id} value={entity.id}>{entity.name}</option>)}</Select>;
}

function StatCard({ label, value, icon }: { label: string; value: ReactNode; icon: ReactNode }) {
  return <article className="usp-stat-card"><span className="usp-icon-tile">{icon}</span><div><small>{label}</small><strong>{value}</strong></div></article>;
}

function OverviewPanel({ data, user, english }: { data: PortalData; user: PortalUser; english: boolean }) {
  const overview = data.overview;
  if (!overview) return <Empty>تعذر تحميل مؤشرات لوحة التحكم.</Empty>;
  if (user.role === "client") return <ClientOverview overview={overview} licenses={data.licenses} audits={data.audits} />;
  return <>
    <section className="usp-goal-banner"><div className="usp-goal-mark"><BarChart3 size={22} /></div><div className="usp-goal-copy"><span>{english ? "90-DAY CONTRACT GOAL" : "هدف العقود خلال 90 يومًا"}</span><h2>{english ? "A focused path to 40 contracts" : "مسار واضح نحو 40 عقدًا"}</h2><p>{english ? "Start with workshops in Thuqbah Industrial Area." : "البداية من ورش صناعية الثقبة، ثم التوسع إلى المؤسسات والشركات."}</p></div><div className="usp-goal-number"><b>{overview.goal.signedContracts}<small> / {overview.goal.target}</small></b><span>{english ? "signed contracts" : "عقدًا موقعًا"}</span></div><div className="usp-goal-track"><span style={{ width: `${Math.min(100, overview.goal.signedContracts / overview.goal.target * 100)}%` }} /></div></section>
    <div className="usp-stats usp-stats-four">
      <StatCard label={english ? "Active clients" : "العملاء النشطون"} value={overview.activeClients} icon={<BriefcaseBusiness size={19} />} />
      <StatCard label={english ? "Collected revenue" : "الإيرادات المحصلة"} value={money(overview.revenueCollected)} icon={<WalletCards size={19} />} />
      <StatCard label={english ? "Critical findings" : "ملاحظات حرجة مفتوحة"} value={overview.alerts.criticalFindings} icon={<ShieldCheck size={19} />} />
      <StatCard label={english ? "Overdue renewals" : "تجديدات متأخرة"} value={overview.alerts.overdueRenewals} icon={<CalendarClock size={19} />} />
    </div>
    <div className="usp-overview-grid">
      <section className="usp-card"><div className="usp-card-head"><div><span className="usp-eyebrow">{english ? "MONTHLY FINANCE" : "الملخص المالي الشهري"}</span><h2>{overview.monthlyFinance.month}</h2></div><WalletCards size={20} /></div><div className="usp-finance-lines"><div><span>الإيرادات المحصلة</span><b>{money(overview.monthlyFinance.income)}</b></div><div><span>المصروفات</span><b>{money(overview.monthlyFinance.expenses)}</b></div><div className="usp-net"><span>صافي الشهر</span><b>{money(overview.monthlyFinance.net)}</b></div></div></section>
      <section className="usp-card"><div className="usp-card-head"><div><span className="usp-eyebrow">{english ? "OPERATIONAL ALERTS" : "تنبيهات تشغيلية"}</span><h2>ما يحتاج متابعة</h2></div><AlertTriangle size={20} /></div><div className="usp-alert-list"><AlertLine label="تجديدات خلال 45 يومًا" count={overview.alerts.upcomingRenewals} /><AlertLine label="حالات شاذة في الحضور" count={overview.alerts.attendanceAnomalies} /><AlertLine label="العقود المتبقية للهدف" count={overview.goal.remaining} /></div></section>
    </div>
    {overview.notifications.length > 0 && <section className="usp-card usp-notifications"><div className="usp-card-head"><div><span className="usp-eyebrow">التنبيهات</span><h2>آخر إشعارات التجديد</h2></div><Bell size={20} /></div>{overview.notifications.slice(0, 4).map((item) => <p key={item.id}><span className="usp-live-dot" />{item.message}</p>)}</section>}
    <p className="usp-note">الرسوم الحكومية ورسوم البلدية والتراخيص والغرامات والإنشاءات والصيانة على العميل. متابعة التجديد بعد التعاقد عبر معقب الشركة.</p>
  </>;
}

function ClientOverview({ overview, licenses, audits }: { overview: Overview; licenses: License[]; audits: Audit[] }) {
  const entity = overview.entity;
  return <>
    <section className="usp-client-hero"><span className="usp-eyebrow">مساحة العميل</span><h2>{entity?.name ?? "منشأتك"}</h2><p>{entity?.zone || "أندر سكوب تتابع الالتزام والتجديدات نيابة عنك."}</p><div className="usp-client-facts"><span>{entity?.entityType === "company" ? "شركة" : "مؤسسة"}</span><span>{entity?.contractStatus === "active" ? "عقد نشط" : contractLabel(entity?.contractStatus ?? "")}</span><span>قيمة الباقة {money(entity?.contractValue ?? 0)}</span></div></section>
    <div className="usp-stats usp-stats-four">
      <StatCard label="تنبيهات التجديد" value={overview.alerts.upcomingRenewals + overview.alerts.overdueRenewals} icon={<CalendarClock size={19} />} />
      <StatCard label="ملاحظات حرجة" value={overview.alerts.criticalFindings} icon={<ShieldCheck size={19} />} />
      <StatCard label="حالات حضور تحتاج متابعة" value={overview.alerts.attendanceAnomalies} icon={<Clock3 size={19} />} />
      <StatCard label="التقارير الشهرية" value="موحدة" icon={<BarChart3 size={19} />} />
    </div>
    <div className="usp-overview-grid"><section className="usp-card"><div className="usp-card-head"><div><span className="usp-eyebrow">التراخيص</span><h2>مواعيد التجديد القادمة</h2></div></div>
      {licenses.slice(0, 5).map((item) => <div className="usp-list-row" key={item.id}><span><b>{item.title}</b><small>{item.expiryDate}</small></span><Status value={item.daysUntilExpiry <= 15 ? "critical" : item.daysUntilExpiry <= 45 ? "warning" : "active"} label={item.daysUntilExpiry < 0 ? "منتهي" : `متبقي ${item.daysUntilExpiry} يوم`} /></div>)}
      {!licenses.length && <Empty>لا توجد تراخيص مسجلة.</Empty>}
    </section><section className="usp-card"><div className="usp-card-head"><div><span className="usp-eyebrow">الامتثال</span><h2>آخر نتائج التدقيق</h2></div></div>
      {audits.slice(0, 4).map((audit) => <div className="usp-list-row" key={audit.id}><span><b>{audit.auditDate} · {audit.auditType === "field" ? "ميداني" : "مكتبي"}</b><small>{audit.findings.length} ملاحظة</small></span><Status value={audit.findings.some((f) => f.status !== "closed") ? "open" : "closed"} label={audit.findings.some((f) => f.status !== "closed") ? "قيد الإغلاق" : "مغلق"} /></div>)}
      {!audits.length && <Empty>لا توجد نتائج تدقيق.</Empty>}
    </section></div>
    <p className="usp-note">الرسوم الحكومية ورسوم البلدية والتراخيص والغرامات والإنشاءات والصيانة على العميل. يتولى معقب الشركة متابعة التجديد بعد التعاقد.</p>
  </>;
}

function AlertLine({ label, count }: { label: string; count: number }) {
  return <div className="usp-alert-line"><span>{label}</span><b className={count ? "has-alert" : ""}>{count}</b></div>;
}

function ReportSummary({ snapshot }: { snapshot: Record<string, unknown> }) {
  const finances = snapshot.finances as Record<string, number> | undefined;
  const compliance = snapshot.compliance as Record<string, number> | undefined;
  const attendance = snapshot.attendance as Record<string, number> | undefined;
  return <div className="usp-report-summary">
    <div><small>محصل</small><b>{money(finances?.collected ?? 0)}</b></div><div><small>مصروفات</small><b>{money(finances?.expenses ?? 0)}</b></div>
    <div><small>عمليات تدقيق</small><b>{compliance?.audits ?? 0}</b></div><div><small>ملاحظات مفتوحة</small><b>{compliance?.openFindings ?? 0}</b></div>
    <div><small>حالات غياب</small><b>{attendance?.absences ?? 0}</b></div><div><small>دقائق إضافية</small><b>{attendance?.overtimeMinutes ?? 0}</b></div>
  </div>;
}

function contractLabel(value: string) {
  return ({ prospect: "فرصة محتملة", active: "نشط", completed: "مكتمل", cancelled: "ملغي" } as Record<string, string>)[value] ?? value;
}
function contractRequestStatusLabel(value: string) {
  return ({
    pending_review: "بانتظار إعداد العقد",
    awaiting_client_signature: "بانتظار توقيع العميل",
    client_signed: "بانتظار اعتماد الشركة",
    approved: "معتمد وموقّع",
    rejected: "معتذر عنه",
  } as Record<string, string>)[value] ?? value;
}
function initialContractText(request: ContractRequest) {
  return [
    "عقد تقديم خدمات الحماية الاستباقية والامتثال الرقابي والتعقيب الإداري",
    "",
    `رقم العقد: US-${request.id}`,
    "حرر هذا العقد إلكترونيًا، وتثبت بياناته النهائية عند إرساله للتوقيع.",
    "",
    `الطرف الأول: شركة أندر سكوب (UNDER SCOPE)، سجل تجاري رقم 7055587682، ومقرها مدينة الخبر، المملكة العربية السعودية، ويشار إليها لاحقًا بـ«الطرف الأول» أو «الشركة».`,
    `الطرف الثاني: ${request.entityName} (${request.entityType === "company" ? "شركة" : "مؤسسة"})، سجل تجاري رقم ${request.commercialRegNo || "—"}، وعنوانها الوطني ${request.nationalAddress || "—"}، ويمثلها ${request.representativeName}${request.representativeTitle ? ` بصفته ${request.representativeTitle}` : ""}، ويشار إليها لاحقًا بـ«الطرف الثاني» أو «المنشأة».`,
    `بيانات التواصل: ${request.contactPhone || "—"} · ${request.contactEmail || "—"}.`,
    "",
    "تمهيد",
    "حيث إن الطرف الأول متخصص في تقديم خدمات الحماية الاستباقية والامتثال الرقابي والتعقيب الإداري للمنشآت، وحيث يرغب الطرف الثاني في الاستفادة من هذه الخدمات، فقد اتفق الطرفان وهما بكامل أهليتهما المعتبرة شرعًا ونظامًا على ما يأتي، ويعد هذا التمهيد جزءًا لا يتجزأ من العقد.",
    "",
    "المادة الأولى: طبيعة العقد",
    "يحدد هذا العقد نطاق الخدمات والالتزامات التي يقدمها الطرف الأول للطرف الثاني وفقًا للشروط والأحكام الواردة فيه.",
    "",
    "المادة الثانية: نطاق الخدمات المطلوبة من الطرف الأول",
    "يلتزم الطرف الأول بتقديم خدمات الحماية الاستباقية والامتثال الرقابي والتعقيب الإداري للمنشأة، وتشمل بحسب طبيعة نشاطها وحاجتها ما يأتي:",
    "1. متابعة الأنظمة والاشتراطات الرقابية والتنبيه إلى المتطلبات ذات الصلة بنشاط المنشأة.",
    "2. إعداد تقارير الامتثال وتحديد الأولويات، وتصنيف الملاحظات بحسب درجة خطورتها، وتوجيه المنشأة للإجراءات التصحيحية المناسبة.",
    "3. إدارة التنبيهات والمتابعة الدورية لمواعيد التراخيص والوثائق والالتزامات النظامية.",
    "4. تنظيم معاملات التجديد ومتابعة تحديث التراخيص والسجلات الحكومية الأساسية للمنشأة.",
    "5. متابعة الحضور والانصراف والتحقق الميداني، ورصد التأخير والغياب والخروج المبكر، وإعداد ملخصات الحضور.",
    "6. تنظيم ومتابعة أصول المنشأة وتصنيف المصروفات والالتزامات التشغيلية.",
    "7. تنظيم الوثائق والمستندات وبيانات المنشأة ومتابعة احتياجاتها الإدارية.",
    "8. متابعة خدمات تجديد ونقل التراخيص والأنشطة والطلبات ذات الصلة لدى الجهات المختصة.",
    "9. متابعة الجهات الحكومية والإجراءات المطلوبة ضمن نطاق الخدمات المتفق عليه.",
    `الخدمة أو الطلب المحدد من العميل: ${request.requestedService}`,
    "",
    "المادة الثالثة: الباقة المعتمدة والمقابل المالي والرسوم الحكومية",
    "1. اتفق الطرفان على قيمة الباقة الموضحة أدناه، وهي المقابل المالي لخدمات الطرف الأول وفق هذا العقد.",
    "قيمة الباقة: {{PACKAGE_VALUE}}.",
    "2. لا تشمل قيمة الباقة الرسوم الحكومية أو البلدية أو رسوم التراخيص أو الغرامات أو الإنشاءات أو الصيانة؛ ويتحمل الطرف الثاني هذه المبالغ.",
    "",
    "المادة الرابعة: حدود المسؤولية القانونية والتشغيلية للطرف الأول (UNDER SCOPE)",
    "1. يلتزم الطرف الأول ببذل العناية المهنية في تقديم الخدمات، ولا يضمن صدور موافقة أو نتيجة محددة من جهة حكومية أو طرف ثالث.",
    "2. لا يتحمل الطرف الأول مسؤولية تأخر الجهات الحكومية أو رفضها للطلبات أو القرارات الصادرة عنها، متى كان سبب ذلك خارجًا عن سيطرته.",
    "3. طبيعة الالتزام هي بذل العناية وليست تحقيق نتيجة؛ وتبقى القرارات النهائية للجهات المختصة.",
    "4. يتحمل الطرف الثاني مسؤولية صحة البيانات والمستندات التي يقدمها واكتمالها وتحديثها في الوقت المناسب.",
    "5. يقتصر التزام الطرف الأول على الخدمات المحددة في هذا العقد، ولا يشمل الأعمال أو الرسوم أو المتطلبات الإضافية غير المتفق عليها.",
    "6. يحافظ الطرف الأول على الوثائق والمعلومات التي يتسلمها بالقدر اللازم لتنفيذ الخدمات.",
    "7. تظل بيانات ووثائق الطرف الثاني سرية، ولا تستخدم إلا لأغراض تنفيذ العقد والمتابعة النظامية وإعداد التقارير، ولا تفصح لطرف ثالث إلا بموافقة الطرف الثاني أو بطلب رسمي من جهة حكومية مختصة.",
    "8. بعد بدء تنفيذ الخدمات أو إجراء الفحص الميداني أو إصدار التقارير، لا يحق للطرف الثاني المطالبة باسترداد قيمة الباقة عن الفترة السابقة أو المتبقية.",
    "",
    "المادة الخامسة: مدة العقد وتجديده",
    "مدة العقد من {{CONTRACT_START_DATE}} إلى {{CONTRACT_END_DATE}}. يبدأ سريان الخدمات بعد سداد قيمة الباقة واستلام المستندات الأساسية. ويجدد العقد لمدة مماثلة بموافقة كتابية أو إلكترونية بين الطرفين وسداد قيمة الباقة للفترة الجديدة.",
    "",
    "المادة السادسة: الاختصاص القضائي والمراسلات",
    "1. يخضع هذا العقد للأنظمة المعمول بها في المملكة العربية السعودية، وفي حال نشوء نزاع بين الطرفين تكون المحاكم المختصة في مدينة الخبر هي جهة الاختصاص.",
    "2. تعد المراسلات عبر البريد الإلكتروني الرسمي أو تطبيق واتساب المعتمد على بيانات التواصل المثبتة في العقد وسيلة تبليغ وإثبات بين الطرفين.",
    "",
    "حرر هذا العقد من نسختين إلكترونيتين متطابقتين، ويحتفظ كل طرف بنسخته للعمل بموجبها. والله ولي التوفيق.",
    "",
    "الطرف الأول: شركة أندر سكوب (UNDER SCOPE)                  الطرف الثاني: العميل",
    "اسم المفوض: يثبت عند اعتماد الشركة                              اسم المنشأة: " + request.entityName,
    "الصفة: المفوض عن الشركة                                           ممثل المنشأة: " + request.representativeName,
    "التوقيع الإلكتروني: يثبت في سجل العقد                            التوقيع الإلكتروني: يثبت في سجل العقد",
  ].join("\n");
}
function proStatusLabel(value: string) {
  return ({ pending: "بانتظار المتابعة", in_progress: "قيد الإجراء", completed: "مكتمل", awaiting_client_payment: "بانتظار سداد العميل" } as Record<string, string>)[value] ?? value;
}
function severityLabel(value: string) { return ({ critical: "حرج", medium: "متوسط", minor: "بسيط" } as Record<string, string>)[value] ?? value; }
function findingStatusLabel(value: string) { return ({ open: "مفتوح", in_progress: "قيد المعالجة", closed: "مغلق" } as Record<string, string>)[value] ?? value; }
function supportStatusLabel(value: string) { return ({ new: "جديد", in_progress: "قيد المتابعة", completed: "مكتمل", closed: "مغلق" } as Record<string, string>)[value] ?? value; }
function documentTypeLabel(value: string) {
  return ({ commercial_register: "السجل التجاري", municipality_license: "رخصة بلدي", civil_defense: "الدفاع المدني", lease: "عقد الإيجار", national_address: "العنوان الوطني", invoice: "فاتورة", audit_photo: "صورة تدقيق", other: "أخرى" } as Record<string, string>)[value] ?? value;
}
