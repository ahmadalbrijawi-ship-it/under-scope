import "./servicerequestflow.css";
import { ArrowLeft, ArrowRight, Check, CircleHelp, LockKeyhole, ShieldCheck } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { DEFAULT_UNDERSCOPE_CONTENT, serviceRequestInputSchema } from "./_contract";

type FieldName =
  | "companyName"
  | "tradeName"
  | "unifiedNationalNumber"
  | "commercialRegisterNumber"
  | "entityType"
  | "businessActivity"
  | "city"
  | "employeeCount"
  | "nationalAddress"
  | "email"
  | "phone"
  | "requestedService"
  | "serviceDetails";

type FieldDefinition = {
  name: FieldName;
  label: string;
  type?: string;
  placeholder?: string;
  wide?: boolean;
  options?: string[];
  optional?: boolean;
};

const steps: { title: string; caption: string; fields: FieldDefinition[] }[] = [
  {
    title: "بيانات المنشأة",
    caption: "نبدأ بالتعرّف على منشأتك والتحقق من بياناتها الأساسية.",
    fields: [
      { name: "companyName", label: "اسم المنشأة", placeholder: "كما يظهر في السجل التجاري" },
      { name: "tradeName", label: "الاسم التجاري" },
      { name: "unifiedNationalNumber", label: "الرقم الوطني الموحد", placeholder: "١٠ أرقام", type: "text" },
      { name: "commercialRegisterNumber", label: "رقم السجل التجاري", placeholder: "أدخل رقم السجل" },
      { name: "entityType", label: "نوع المنشأة", placeholder: "مثال: شركة ذات مسؤولية محدودة" },
    ],
  },
  {
    title: "النشاط والتواصل",
    caption: "هذه التفاصيل تساعد الفريق على فهم نطاق العمل والتواصل مع الشخص المناسب.",
    fields: [
      { name: "businessActivity", label: "النشاط التجاري", placeholder: "ما المجال الرئيسي لمنشأتك؟", wide: true },
      { name: "city", label: "المدينة", placeholder: "مثال: الخبر" },
      { name: "employeeCount", label: "عدد الموظفين", type: "number", placeholder: "0" },
      { name: "nationalAddress", label: "العنوان الوطني", placeholder: "العنوان المسجل للمنشأة", wide: true },
      { name: "email", label: "البريد الإلكتروني", type: "email", placeholder: "name@company.sa" },
      { name: "phone", label: "رقم التواصل", type: "tel", placeholder: "+966 أو رقم محلي" },
    ],
  },
  {
    title: "احتياجك من أندر سكوب",
    caption: "اختر الخدمة الأقرب لاحتياجك، واترك لنا أي تفاصيل تساعد في تجهيز المحادثة.",
    fields: [
      { name: "requestedService", label: "الخدمة المطلوبة", options: DEFAULT_UNDERSCOPE_CONTENT.serviceRequest.serviceOptions, wide: true },
      { name: "serviceDetails", label: "تفاصيل إضافية", placeholder: "نطاق العمل، التوقيت، أو أي نقطة تحب أن نعرفها مسبقًا.", type: "textarea", optional: true, wide: true },
    ],
  },
];

const emptyValues: Record<FieldName, string> = {
  companyName: "",
  tradeName: "",
  unifiedNationalNumber: "",
  commercialRegisterNumber: "",
  entityType: "",
  businessActivity: "",
  city: "",
  employeeCount: "",
  nationalAddress: "",
  email: "",
  phone: "",
  requestedService: "",
  serviceDetails: "",
};

const privateNotes = [
  {
    title: "لماذا نطلب هذه البيانات؟",
    text: "بيانات المنشأة تساعدنا على فهم طبيعة الطلب وتوجيهه إلى الفريق المختص قبل التواصل معك.",
  },
  {
    title: "من يمكنه الاطلاع عليها؟",
    text: "تُحفظ بيانات الطلب في صندوق خاص داخل الموقع، ويطّلع عليها فريق أندر سكوب المخوّل بمتابعة الطلبات فقط.",
  },
  {
    title: "ماذا يصل إلى البريد؟",
    text: "تنبيه البريد يقتصر على رقم الطلب ورابط لوحة الإدارة؛ لا تُرسل تفاصيل المنشأة أو بيانات التواصل في رسالة التنبيه.",
  },
];

export function ServiceRequestFlow() {
  const [stepIndex, setStepIndex] = useState(0);
  const [values, setValues] = useState(emptyValues);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const currentStep = steps[stepIndex];

  function updateValue(name: FieldName, value: string) {
    setValues((previous) => ({ ...previous, [name]: value }));
    setError("");
  }

  function validateVisibleFields() {
    const controls = formRef.current?.querySelectorAll("input, select, textarea");
    if (!controls) return false;
    for (const control of Array.from(controls)) {
      if (control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement) {
        if (!control.checkValidity()) {
          control.reportValidity();
          return false;
        }
      }
    }
    return true;
  }

  function nextStep() {
    if (!validateVisibleFields()) return;
    setStepIndex((index) => Math.min(index + 1, steps.length - 1));
    setError("");
  }

  function previousStep() {
    setStepIndex((index) => Math.max(index - 1, 0));
    setError("");
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validateVisibleFields()) return;
    const parsed = serviceRequestInputSchema.safeParse({
      ...values,
      employeeCount: values.employeeCount,
      website: "",
    });
    if (!parsed.success) {
      setError("راجع البيانات المدخلة وتأكد من صحة الرقم الوطني ورقم التواصل.");
      return;
    }
    setBusy(true);
    setError("");
    await new Promise((resolve) => window.setTimeout(resolve, 550));
    setBusy(false);
    setSent(true);
  }

  function resetForm() {
    setValues({ ...emptyValues });
    setStepIndex(0);
    setSent(false);
    setError("");
  }

  return (
    <main className="sr-page" dir="rtl">
      <header className="sr-topbar">
        <a className="sr-brand" href="#request" aria-label="أندر سكوب — نموذج طلب خدمة">
          <span className="sr-mark">US</span>
          <span className="sr-brand-copy"><b>UNDER SCOPE</b><small>نرى الصورة كاملة</small></span>
        </a>
        <div className="sr-top-note"><span className="sr-live-dot" /> نموذج طلب خدمة <span className="sr-top-separator">·</span> الخبر، السعودية</div>
        <a className="sr-help-link" href="tel:+966554894419"><CircleHelp /> تحتاج مساعدة؟</a>
      </header>

      <div className="sr-layout" id="request">
        <section className="sr-form-column" aria-labelledby="sr-title">
          <div className="sr-overline"><span>طلب خدمة</span><i /> <span>٠{stepIndex + 1} / ٠٣</span></div>
          <div className="sr-heading">
            <h1 id="sr-title">{sent ? "وصل طلبك." : "لنتحدث عن مشروعك."}</h1>
            <p>{sent ? "استلمنا بيانات منشأتك واحتياجك. سيتواصل معك فريقنا لمتابعة التفاصيل." : "ثلاث خطوات قصيرة لنعرف احتياج منشأتك ونوصلك بالشخص المناسب."}</p>
          </div>

          {!sent ? (
            <>
              <div className="sr-progress" aria-label={`الخطوة ${stepIndex + 1} من 3`}>
                {steps.map((step, index) => (
                  <div className={`sr-progress-step${index === stepIndex ? " active" : ""}${index < stepIndex ? " complete" : ""}`} key={step.title}>
                    <span className="sr-progress-number">{index < stepIndex ? <Check /> : `0${index + 1}`}</span>
                    <span className="sr-progress-label">{step.title}</span>
                  </div>
                ))}
                <div className="sr-progress-track"><span style={{ transform: `scaleX(${stepIndex / 2})` }} /></div>
              </div>

              <form ref={formRef} className="sr-form" onSubmit={(event) => void submitRequest(event)} noValidate>
                <div className="sr-step-heading">
                  <div><span>الخطوة ٠{stepIndex + 1}</span><h2>{currentStep.title}</h2></div>
                  <p>{currentStep.caption}</p>
                </div>

                <div className="sr-fields">
                  {currentStep.fields.map((field) => (
                    <div className={`sr-field${field.wide ? " wide" : ""}`} key={field.name}>
                      <label htmlFor={`sr-${field.name}`}>{field.label}{!field.optional && <span className="sr-required"> *</span>}</label>
                      {field.options ? (
                        <select id={`sr-${field.name}`} name={field.name} value={values[field.name]} required={!field.optional} onChange={(event) => updateValue(field.name, event.target.value)}>
                          <option value="" disabled>اختر الخدمة الأقرب لاحتياجك</option>
                          {field.options.map((option) => <option key={option}>{option}</option>)}
                        </select>
                      ) : field.type === "textarea" ? (
                        <textarea id={`sr-${field.name}`} name={field.name} value={values[field.name]} required={!field.optional} maxLength={1200} placeholder={field.placeholder} onChange={(event) => updateValue(field.name, event.target.value)} />
                      ) : (
                        <input
                          id={`sr-${field.name}`}
                          name={field.name}
                          type={field.type ?? "text"}
                          value={values[field.name]}
                          required={!field.optional}
                          maxLength={field.name === "unifiedNationalNumber" ? 10 : field.name === "commercialRegisterNumber" ? 20 : undefined}
                          min={field.name === "employeeCount" ? 0 : undefined}
                          max={field.name === "employeeCount" ? 100000 : undefined}
                          pattern={field.name === "unifiedNationalNumber" ? "[0-9]{10}" : field.name === "commercialRegisterNumber" ? "[0-9]{5,20}" : undefined}
                          inputMode={field.name === "unifiedNationalNumber" || field.name === "commercialRegisterNumber" ? "numeric" : field.name === "phone" ? "tel" : undefined}
                          placeholder={field.placeholder}
                          onChange={(event) => updateValue(field.name, event.target.value)}
                        />
                      )}
                      {field.name === "unifiedNationalNumber" && <small className="sr-field-hint">يتكوّن من ١٠ أرقام</small>}
                    </div>
                  ))}
                </div>

                <div className="sr-form-bottom">
                  <span className="sr-required-note"><span className="sr-required">*</span> الحقول المطلوبة</span>
                  <div className="sr-actions">
                    {stepIndex > 0 && <button className="sr-back" type="button" onClick={previousStep}><ArrowRight /> السابق</button>}
                    {stepIndex < steps.length - 1 ? (
                      <button className="sr-next" type="button" onClick={nextStep}>متابعة <ArrowLeft /></button>
                    ) : (
                      <button className="sr-next" type="submit" disabled={busy}>{busy ? "جارٍ تجهيز الطلب…" : "إرسال طلب الخدمة"} <ArrowLeft /></button>
                    )}
                  </div>
                </div>
                {error && <p className="sr-error" role="alert">{error}</p>}
              </form>
            </>
          ) : (
            <div className="sr-success" role="status">
              <span className="sr-success-icon"><Check /></span>
              <div><span className="sr-success-eyebrow">تم الإرسال بنجاح</span><h2>شكرًا لثقتك بأندر سكوب.</h2><p>سيعاود فريقنا التواصل معك على البيانات التي أدخلتها لمتابعة طلب «{values.requestedService}».</p></div>
              <button type="button" onClick={resetForm}>إرسال طلب آخر <ArrowLeft /></button>
            </div>
          )}

          <div className="sr-inline-privacy"><LockKeyhole /><span>بياناتك تُستخدم لمتابعة طلب الخدمة فقط، ولا تُعرض للعامة.</span></div>
        </section>

        <aside className="sr-privacy-column" aria-label="توضيح الخصوصية">
          <div className="sr-aside-top"><span className="sr-shield"><ShieldCheck /></span><span>خصوصيتك ضمن مسؤوليتنا</span></div>
          <h2>وضوح في الطلب.<br /><i>وخصوصية في التفاصيل.</i></h2>
          <p className="sr-aside-intro">نطلب الحد الأدنى اللازم لفهم احتياج منشأتك ومتابعة طلبك، ونوضح لك كيف تُستخدم المعلومات.</p>
          <div className="sr-privacy-list">
            {privateNotes.map((note, index) => (
              <article className="sr-privacy-note" key={note.title}>
                <span className="sr-note-index">٠{index + 1}</span>
                <div><h3>{note.title}</h3><p>{note.text}</p></div>
              </article>
            ))}
          </div>
          <div className="sr-assurance"><LockKeyhole /><span>لا نطلب مستندات أو كلمات مرور في هذا النموذج.</span></div>
          <div className="sr-aside-footer"><span>أندر سكوب</span><span>شريك واحد. مسؤولية متكاملة.</span></div>
        </aside>
      </div>
      <footer className="sr-footer"><span>© {new Date().getFullYear()} أندر سكوب</span><span>شركة سعودية · الخبر، المملكة العربية السعودية</span><a href="https://underscope.sa" target="_blank" rel="noreferrer">underscope.sa <ArrowLeft /></a></footer>
    </main>
  );
}
