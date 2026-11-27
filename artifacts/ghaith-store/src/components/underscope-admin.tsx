import { useMemo, useState, type ChangeEvent } from "react";
import { underScopeContentSchema, type ServiceRequestRecord, type ServiceRequestSettings, type UnderScopeContent } from "../../../../lib/api-zod/src";
import { ArrowDown, ArrowUp, BellRing, FileImage, Inbox, Plus, RefreshCw, Save, Settings2, ShieldCheck, Trash2, WandSparkles } from "lucide-react";

type Props = {
  content: UnderScopeContent | null;
  requests: ServiceRequestRecord[];
  settings: ServiceRequestSettings | null;
  contentLoading: boolean;
  inboxLoading: boolean;
  error?: string;
  onRefresh: () => void;
  onSaveContent: (value: UnderScopeContent) => Promise<void>;
  onPatchRequest: (id: number, patch: Partial<Pick<ServiceRequestRecord, "status">>) => Promise<void>;
  onSaveSettings: (value: ServiceRequestSettings) => Promise<void>;
  onNotify: (id: number) => Promise<void>;
  onUploadImage: (file: File) => Promise<string>;
  initialTab?: Tab;
  initialRequestId?: number | null;
};

type Tab = "content" | "inbox" | "settings";
type Path = (string | number)[];

function getAt(value: unknown, path: Path): unknown {
  return path.reduce<unknown>((cursor, key) => cursor && typeof cursor === "object" ? (cursor as Record<string | number, unknown>)[key] : undefined, value);
}
function setAt(value: unknown, path: Path, next: unknown): unknown {
  if (!path.length) return next;
  const [key, ...tail] = path;
  if (Array.isArray(value)) return value.map((item, index) => index === key ? setAt(item, tail, next) : item);
  if (value && typeof value === "object") return { ...(value as Record<string, unknown>), [key]: setAt((value as Record<string, unknown>)[String(key)], tail, next) };
  return value;
}
function removeAt(value: unknown, path: Path): unknown {
  if (!path.length) return value;
  const [key, ...tail] = path;
  if (Array.isArray(value) && typeof key === "number") return tail.length ? value.map((item, i) => i === key ? removeAt(item, tail) : item) : value.filter((_, i) => i !== key);
  if (value && typeof value === "object") return { ...(value as Record<string, unknown>), [String(key)]: removeAt((value as Record<string, unknown>)[String(key)], tail) };
  return value;
}
function moveAt(array: unknown[], from: number, to: number, syncPartnerOrder = false): unknown[] {
  if (to < 0 || to >= array.length) return array;
  const updated = [...array];
  const [item] = updated.splice(from, 1);
  updated.splice(to, 0, item);
  return syncPartnerOrder
    ? updated.map((entry, index) => entry && typeof entry === "object" ? { ...entry, sortOrder: index } : entry)
    : updated;
}
function addSample(items: unknown[], path: Path = []) {
  const sample = items[0];
  if (!items.length) {
    const field = path.map(String).join(".");
    if (field === "partners.items") return { id: `partner-${Date.now().toString(36)}`, name: "", logoUrl: "", websiteUrl: "", isVisible: true, sortOrder: 0 };
    if (field === "contact.phoneNumbers") return { id: `phone-${Date.now().toString(36)}`, number: "", label: "", whatsapp: true };
    if (field === "sectors") return { id: `sector-${Date.now().toString(36)}`, number: "", title: "", description: "", services: [], icon: "Truck" };
    if (field === "serviceProcess.steps") return { id: `service-${Date.now().toString(36)}`, title: "", description: "" };
    if (field === "methodology.steps") return { number: "", title: "", description: "" };
    if (field === "values.items") return { id: `value-${Date.now().toString(36)}`, title: "", description: "" };
  }
  if (typeof sample === "string") return "";
  if (typeof sample === "number") return 0;
  if (typeof sample === "boolean") return true;
  if (sample && typeof sample === "object" && !Array.isArray(sample)) {
    return Object.fromEntries(Object.entries(sample).map(([key, value]) => [key,
      key === "id" ? `item-${Date.now().toString(36)}` : key === "icon" ? value : key === "sortOrder" ? items.length : typeof value === "string" ? "" : typeof value === "boolean" ? true : typeof value === "number" ? 0 : Array.isArray(value) ? [] : value,
    ]));
  }
  return "";
}
function labelOf(key: string) {
  if (key === "0") return "السطر الأول";
  if (key === "1") return "السطر الثاني";
  const labels: Record<string, string> = {
    brand:"الهوية والصور",layout:"ترتيب الأقسام وظهورها",navigation:"التنقل",hero:"المقدمة",profile:"نبذة الشركة",sectorsSection:"عنوان القطاعات",sectors:"القطاعات والخدمات",
    serviceProcess:"مراحل الخدمة",steps:"المراحل",purpose:"الرؤية والرسالة",vision:"الرؤية",mission:"الرسالة",methodology:"منهجية العمل",
    values:"القيم",items:"العناصر",advantages:"مزايا العمل",partners:"شركاء النجاح",future:"التطلعات",contact:"التواصل والبيانات القانونية",
    serviceRequest:"نموذج طلب الخدمة",title:"العنوان",description:"الوصف",lead:"النص التمهيدي",logoUrl:"رابط الشعار",heroImageUrl:"رابط صورة الغلاف",
    phoneNumbers:"أرقام التواصل",number:"الرقم",label:"التسمية",whatsapp:"واتساب",address:"العنوان",websiteUrl:"رابط الموقع",commercialRegister:"رقم السجل التجاري",
    copyright:"حقوق النشر",serviceOptions:"خيارات الخدمات",submitLabel:"نص زر الإرسال",privacyNote:"ملاحظة الخصوصية",isVisible:"ظاهر للزوار",sortOrder:"الترتيب",name:"الاسم",
    icon:"الأيقونة",services:"الخدمات",id:"المعرّف",eyebrow:"النص العلوي",
    foundedYear:"سنة التأسيس",headquarters:"المقر",legalForm:"الكيان القانوني",founderStatement:"كلمة المؤسس",sectionLabel:"عنوان القسم",
    headline:"العنوان الرئيسي",actionLabel:"نص الرابط",bottomNote:"ملاحظة أسفل المقدمة",foundedLabel:"سنة التأسيس الظاهرة",location:"الموقع",ambitions:"التطلعات",
    title1:"السطر الأول",title2:"السطر الثاني",employeeCount:"عدد الموظفين",
  };
  return labels[key] || key;
}

function ContentNode({ value, path, onChange, onRemove, onMove, onUploadImage, root = false }: {
  value: unknown; path: Path; onChange: (path: Path, value: unknown) => void;
  onRemove?: () => void; onMove?: (delta: number) => void; root?: boolean;
  onUploadImage?: (file: File) => Promise<string>;
}) {
  const [uploadError, setUploadError] = useState("");
  const [uploading, setUploading] = useState(false);
  if (Array.isArray(value)) {
    const fixedLines = ["title", "headline"].includes(String(path.at(-1)));
    if (path.join(".") === "layout") {
      const names: Record<string, string> = { story: "نبذة الشركة", sectors: "القطاعات وطلب الخدمة", services: "مراحل الخدمة", purpose: "الرؤية والرسالة", method: "منهجية العمل", values: "القيم", advantages: "المزايا", partners: "شركاء النجاح", future: "التغطية والتطلعات" };
      const sections = value as UnderScopeContent["layout"];
      return <div className="us-cms-array">{[...sections].sort((a, b) => a.sortOrder - b.sortOrder).map((section, index, sorted) => <div className="us-cms-item" key={section.id}><div className="us-cms-item-head"><b>{names[section.id]}</b><div className="us-cms-icon-actions"><button type="button" aria-label={`تحريك ${names[section.id]} لأعلى`} disabled={index === 0} onClick={() => onChange(path, moveAt(sorted, index, index - 1, true))}><ArrowUp /></button><button type="button" aria-label={`تحريك ${names[section.id]} لأسفل`} disabled={index === sorted.length - 1} onClick={() => onChange(path, moveAt(sorted, index, index + 1, true))}><ArrowDown /></button></div></div><label className="us-cms-toggle">{section.isVisible ? "ظاهر للزوار" : "مخفي"}<input type="checkbox" checked={section.isVisible} onChange={(event) => onChange(path, sections.map((item) => item.id === section.id ? { ...item, isVisible: event.target.checked } : item))} /></label></div>)}</div>;
    }
    const objectItems = value.some((item) => !!item && typeof item === "object") || path.map(String).join(".") === "partners.items" || path.map(String).join(".") === "contact.phoneNumbers";
    return <div className={`us-cms-array ${root ? "is-root" : ""}`}>
      {value.map((item, index) => <article className="us-cms-item" key={String((item as Record<string, unknown>)?.id ?? `${path.join(".")}-${index}`)}>
        <div className="us-cms-item-head"><span>{objectItems ? `${labelOf(String((item as Record<string, unknown>)?.title || (item as Record<string, unknown>)?.name || (item as Record<string, unknown>)?.id || "عنصر"))} ${index + 1}` : `عنصر ${index + 1}`}</span>{!fixedLines && <div className="us-cms-icon-actions">
          <button type="button" aria-label="تحريك لأعلى" disabled={!index} onClick={() => onChange(path, moveAt(value, index, index - 1, path.map(String).join(".") === "partners.items"))}><ArrowUp /></button><button type="button" aria-label="تحريك لأسفل" disabled={index === value.length - 1} onClick={() => onChange(path, moveAt(value, index, index + 1, path.map(String).join(".") === "partners.items"))}><ArrowDown /></button><button type="button" aria-label="حذف العنصر" className="danger" onClick={() => { if (window.confirm("هل تريد حذف هذا العنصر؟")) { const remaining = value.filter((_, itemIndex) => itemIndex !== index); onChange(path, path.map(String).join(".") === "partners.items" ? remaining.map((entry, itemIndex) => ({ ...(entry as object), sortOrder: itemIndex })) : remaining); } }}><Trash2 /></button>
        </div>}</div>
        <ContentNode value={item} path={[...path, index]} onChange={onChange} onUploadImage={onUploadImage} />
      </article>)}
      {!fixedLines && <button className="us-cms-add" type="button" onClick={() => onChange(path, [...value, addSample(value,path)])}><Plus />إضافة {objectItems ? "عنصر" : "قيمة"}</button>}
    </div>;
  }
  if (value && typeof value === "object") return <div className={`us-cms-object ${root ? "is-root" : ""}`}>{Object.entries(value as Record<string, unknown>).map(([key, child]) => {
    const childPath = [...path, key];
    const childValue = getAt(value, [key]);
    return <section className="us-cms-field-group" key={key}><h4>{labelOf(key)}</h4><ContentNode value={childValue} path={childPath} onChange={onChange} onUploadImage={onUploadImage} /></section>;
  })}</div>;
  const pathKey = String(path[path.length - 1] ?? "");
  if (pathKey === "id") return <code className="text-xs">{String(value)}</code>;
  if (typeof value === "boolean") return <label className="us-cms-toggle"><span>{value ? "مفعّل" : "مخفي / غير مفعّل"}</span><input type="checkbox" checked={value} onChange={(event)=>onChange(path,event.target.checked)} /></label>;
  if (pathKey === "icon") return <div className="us-cms-input-wrap"><select aria-label="أيقونة القطاع" value={String(value)} onChange={(event)=>onChange(path,event.target.value)}><option value="HardHat">المقاولات</option><option value="Sparkles">الفعاليات</option><option value="Truck">اللوجستيات</option><option value="Network">العلامات التجارية</option></select></div>;
  const text = String(value ?? "");
  const multiline = text.length > 90 || ["description","lead","founderStatement","address"].includes(pathKey);
  const uploadable = ["logoUrl","heroImageUrl"].includes(pathKey) || pathKey === "logoUrl";
  const updateUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setUploadError("اختر JPG أو PNG أو WebP بحجم أقل من 5 ميجابايت.");
      event.target.value = "";
      return;
    }
    setUploading(true);setUploadError("");
    try { const imageUrl = await onUploadImage?.(file); if (imageUrl) onChange(path,imageUrl); }
    catch(cause) { setUploadError(cause instanceof Error?cause.message:"تعذر رفع الصورة."); }
    finally { setUploading(false);event.target.value = ""; }
  };
  return <div className="us-cms-input-wrap">
    {typeof value === "number" ? <input type="number" value={value} onChange={(event)=>onChange(path,Number(event.target.value))} /> :
      multiline ? <textarea rows={3} value={text} onChange={(event)=>onChange(path,event.target.value)} /> :
      <input value={text} onChange={(event)=>onChange(path,event.target.value)} />}
    {uploadable && <label className={`us-cms-upload ${uploading?"is-uploading":""}`}><FileImage />{uploading?"جارٍ الرفع...":"رفع صورة"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading||!onUploadImage} onChange={(event)=>void updateUpload(event)} /></label>}
    {uploadError&&<span className="us-cms-upload-error" role="alert">{uploadError}</span>}
  </div>;
}

export function UnderScopeAdmin({ content, requests, settings, contentLoading, inboxLoading, error, onRefresh, onSaveContent, onPatchRequest, onSaveSettings, onNotify, onUploadImage, initialTab = "content", initialRequestId = null }: Props) {
  const [tab,setTab] = useState<Tab>(initialTab);
  const [draft,setDraft] = useState<UnderScopeContent | null>(null);
  const [settingsDraft,setSettingsDraft] = useState<ServiceRequestSettings | null>(null);
  const [saving,setSaving] = useState(false);
  const [notice,setNotice] = useState("");
  const [filter,setFilter] = useState("all");
  const [selected,setSelected] = useState<number | null>(initialRequestId);
  const currentDraft = draft ?? content;
  const visibleRequests = useMemo(()=>requests.filter((item)=>filter==="all"||item.status===filter),[requests,filter]);
  const selectedRequest = visibleRequests.find((item)=>item.id===selected) ?? (initialRequestId === null ? visibleRequests[0] : undefined);
  async function saveContent() {
    if (!currentDraft) return;
    const parsed = underScopeContentSchema.safeParse(currentDraft);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setNotice(`تعذر الحفظ: راجع ${issue.path.map((key) => labelOf(String(key))).join(" ← ")}. ${issue.message}`);
      return;
    }
    setSaving(true);setNotice("");
    try { await onSaveContent(currentDraft);setDraft(null);setNotice("تم حفظ محتوى الموقع بنجاح."); }
    catch(cause) { setNotice(cause instanceof Error?cause.message:"تعذر حفظ المحتوى."); }
    finally { setSaving(false); }
  }
  async function saveSettings() {
    if (!settingsDraft) return;
    setSaving(true);setNotice("");
    try { await onSaveSettings(settingsDraft);setSettingsDraft(null);setNotice("تم حفظ إعدادات التنبيه."); }
    catch(cause) { setNotice(cause instanceof Error?cause.message:"تعذر حفظ الإعدادات."); }
    finally { setSaving(false); }
  }
  const nav: { id:Tab; label:string; icon:typeof WandSparkles }[] = [{id:"content",label:"محتوى الموقع",icon:WandSparkles},{id:"inbox",label:"طلبات الخدمة",icon:Inbox},{id:"settings",label:"الإشعارات",icon:Settings2}];
  return <div className="us-admin" dir="rtl">
    <aside className="us-admin-rail"><a href="/" className="us-admin-brand"><span className="us-admin-brand-mark">US</span><span><b>UNDER SCOPE</b><small>بوابة الإدارة</small></span></a>
      <div className="us-admin-rail-caption">مساحة العمل</div><nav className="us-admin-navigation">{nav.map(({id,label,icon:Icon})=><button key={id} type="button" className={`us-admin-nav ${tab===id?"active":""}`} onClick={()=>{setTab(id);setNotice("");}}><Icon />{label}{id==="inbox"&&requests.length>0&&<span>{requests.filter((r)=>r.status==="new").length}</span>}</button>)}</nav>
      <div className="us-admin-rail-bottom"><ShieldCheck /><span>جلسة خاصة وآمنة</span></div>
    </aside>
    <section className="us-admin-main"><header className="us-admin-header"><div><span className="us-admin-eyebrow">أندر سكوب · الخبر</span><h1>{nav.find((item)=>item.id===tab)?.label}</h1><p>{tab==="content"?"إدارة كل ما يظهر للزوار في الموقع العام.":tab==="inbox"?"متابعة طلبات المنشآت والخدمات من مكان واحد.":"ضبط وجهة رسائل الطلبات."}</p></div><button className="us-admin-refresh" type="button" onClick={onRefresh}><RefreshCw />تحديث البيانات</button></header>
      {error&&<div className="us-admin-alert error" role="alert">{error}<button type="button" onClick={onRefresh}>إعادة المحاولة</button></div>}
      {notice&&<div className={`us-admin-alert ${notice.startsWith("تعذر")?"error":"success"}`} role="status">{notice}</div>}
      {tab==="content"&&<section className="us-admin-pane">
        <div className="us-admin-pane-head"><div><h2>محرر المحتوى</h2><p>حرّر النصوص والصور والعناصر والترتيب والظهور. التغييرات لا تظهر للزوار قبل الحفظ.</p></div><div className="us-admin-actions"><button type="button" className="us-admin-secondary" onClick={()=>setDraft(content)} disabled={!content}>إلغاء التعديلات</button><button type="button" className="us-admin-primary" onClick={()=>void saveContent()} disabled={saving||!currentDraft}><Save />{saving?"جارٍ الحفظ...":"حفظ التغييرات"}</button></div></div>
        {contentLoading&&!currentDraft?<div className="us-admin-loading"><span/><span/><span/></div>:currentDraft?<div className="us-cms-groups"><ContentNode value={currentDraft} path={[]} root onUploadImage={onUploadImage} onChange={(path,value)=>setDraft((old)=>setAt(old??content,path,value) as UnderScopeContent)} /></div>:<div className="us-admin-empty">تعذر تحميل المحتوى. استخدم زر التحديث للمحاولة مجددًا.</div>}
      </section>}
      {tab==="inbox"&&<section className="us-admin-pane"><div className="us-admin-inbox-head"><div><h2>صندوق طلبات الخدمة</h2><p>{requests.length} طلب محفوظ · البيانات متاحة للمستخدمين المخولين فقط</p></div><div className="us-admin-filters">{[["all","الكل"],["new","جديد"],["in_progress","قيد المتابعة"],["closed","مغلق"]].map(([value,label])=><button key={value} type="button" className={filter===value?"selected":""} onClick={()=>setFilter(value)}>{label}</button>)}</div></div>
        {inboxLoading?<div className="us-admin-loading"><span/><span/><span/></div>:visibleRequests.length===0?<div className="us-admin-empty"><Inbox /><b>لا توجد طلبات في هذا العرض</b><p>ستظهر هنا الطلبات الجديدة المرسلة من نموذج الخدمات.</p></div>:<div className="us-inbox-layout"><div className="us-request-list">{visibleRequests.map((request)=><button key={request.id} type="button" className={`us-request-row ${selectedRequest?.id===request.id?"selected":""}`} onClick={()=>setSelected(request.id)}><span className={`us-status-dot ${request.status}`} /><span className="us-request-row-copy"><b>{request.companyName||request.contactName||"استفسار جديد"}</b><small>{request.requestedService}</small></span><time>{new Date(request.createdAt).toLocaleDateString("ar-SA")}</time></button>)}</div>
          {initialRequestId !== null && !selectedRequest && <div className="us-admin-empty"><Inbox /><b>تعذر العثور على الطلب #{initialRequestId}</b><p>قد يكون الطلب غير موجود أو لم يعد متاحًا.</p></div>}
          {selectedRequest&&<article className="us-request-detail"><div className="us-request-detail-top"><div><span className="us-admin-eyebrow">طلب #{selectedRequest.id}</span><h3>{selectedRequest.contactName||selectedRequest.companyName||"استفسار جديد"}</h3><p>{selectedRequest.companyName||selectedRequest.requestedService}</p></div><select value={selectedRequest.status} aria-label="حالة الطلب" onChange={(event)=>void onPatchRequest(selectedRequest.id,{status:event.target.value as ServiceRequestRecord["status"]}).catch((cause)=>setNotice(`تعذر تحديث حالة الطلب: ${cause instanceof Error?cause.message:"حاول مجددًا."}`))}><option value="new">جديد</option><option value="in_progress">قيد المتابعة</option><option value="closed">مغلق</option></select></div>
            <div className="us-request-details-grid">{[
              ["وسيلة التواصل",selectedRequest.preferredContact==="email"?"البريد الإلكتروني":selectedRequest.preferredContact==="phone"?"الهاتف":""],
              ["بيانات التواصل",selectedRequest.contactValue],
              ["الكيان",selectedRequest.entityType],["النشاط",selectedRequest.businessActivity],["الرقم الموحد",selectedRequest.unifiedNationalNumber],
              ["السجل التجاري",selectedRequest.commercialRegisterNumber],["العنوان الوطني",selectedRequest.nationalAddress],
              ["عدد الموظفين",selectedRequest.employeeCount == null ? "" : String(selectedRequest.employeeCount)],
              ["الجوال",selectedRequest.phone],["البريد",selectedRequest.email],
            ].filter(([,value])=>Boolean(value)).map(([label,value])=><div key={label}><small>{label}</small><b>{value}</b></div>)}</div>
            <div className="us-request-note"><small>تفاصيل الخدمة</small><p>{selectedRequest.serviceDetails||"لم تُضف تفاصيل إضافية."}</p></div>
            <div className="us-request-notify"><span className={`us-notification-state ${selectedRequest.notificationStatus}`}>{selectedRequest.notificationStatus==="sent"?"تم إرسال التنبيه":selectedRequest.notificationStatus==="failed"?"تعذر إرسال التنبيه":"بانتظار إرسال التنبيه"}</span>{selectedRequest.notificationError&&<p>{selectedRequest.notificationError}</p>}<button type="button" onClick={()=>void onNotify(selectedRequest.id).then(()=>setNotice("تم تنفيذ طلب الإشعار.")).catch((cause)=>setNotice(`تعذر إرسال التنبيه: ${cause instanceof Error?cause.message:"حاول مجددًا."}`))}><BellRing />إرسال تنبيه بالبريد</button></div>
          </article>}
        </div>}
      </section>}
      {tab==="settings"&&<section className="us-admin-pane"><div className="us-admin-pane-head"><div><h2>إعدادات إشعارات الطلب</h2><p>حدد صناديق البريد التي تستقبل تنبيهًا عند وصول طلب خدمة.</p></div></div>
         {settings? <form className="us-settings-form" onSubmit={(event)=>{event.preventDefault();void saveSettings();}}><label>البريد المستقبِل للتنبيهات<input required type="email" value={(settingsDraft??settings).notificationEmail} onChange={(event)=>setSettingsDraft({...settings,...settingsDraft,notificationEmail:event.target.value})} placeholder="name@company.sa" /></label><label>عنوان المرسل الموثّق في Resend<input required type="email" value={(settingsDraft??settings).fromEmail} onChange={(event)=>setSettingsDraft({...settings,...settingsDraft,fromEmail:event.target.value})} placeholder="notifications@your-domain.sa" /></label><label>رابط الموقع الذي تُفتح منه لوحة الإدارة<input required type="url" value={(settingsDraft??settings).siteUrl} onChange={(event)=>setSettingsDraft({...settings,...settingsDraft,siteUrl:event.target.value})} /></label><div className="us-admin-info"><BellRing />يجب توثيق نطاق المرسل لدى Resend. يحتوي البريد على رقم الطلب ورابط لوحة الإدارة فقط، ولا يتضمن الرقم الوطني أو العنوان.</div><button type="submit" className="us-admin-primary" disabled={saving}><Save />{saving?"جارٍ الحفظ...":"حفظ الإعدادات"}</button></form>:<div className="us-admin-empty">جارٍ تحميل الإعدادات أو تعذر الوصول إليها.<button type="button" onClick={onRefresh}>إعادة المحاولة</button></div>}
      </section>}
    </section>
  </div>;
}
