import {
  ArrowLeft, ArrowUpLeft, Building2, Check, Compass, DraftingCompass, HardHat,
  Layers3, MapPin, Menu, MoveUpLeft, Network, Phone, ShieldCheck, Sparkles,
  Target, Telescope, Truck, X,
} from "lucide-react";
import { Children, isValidElement, useState, type FormEvent, type ReactNode } from "react";
import { serviceRequestInputSchema, type ServiceRequestInput, type UnderScopeContent } from "../../../../lib/api-zod/src";
import "./underscope-site.css";

type Props = {
  content: UnderScopeContent | null;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  onSubmitRequest: (input: ServiceRequestInput) => Promise<void>;
};

const sectorIcons = { HardHat, Sparkles, Truck, Network };
const processIcons = [Compass, Layers3, DraftingCompass, Building2];

function SiteSections({ children, layout }: { children: ReactNode; layout: UnderScopeContent["layout"] }) {
  const sections = Children.toArray(children);
  return <>{[...layout].sort((a, b) => a.sortOrder - b.sortOrder).filter((section) => section.isVisible)
    .map((section) => sections.find((node) => isValidElement<{ id?: string }>(node) && node.props.id === section.id))}</>;
}

function WhatsAppMark() {
  return <svg className="us-whatsapp" viewBox="0 0 32 32" aria-hidden="true" fill="currentColor"><path d="M16 3A13 13 0 0 0 4.8 22.6L3 29l6.6-1.8A13 13 0 1 0 16 3Zm0 2.5a10.5 10.5 0 0 1 9 16 10.4 10.4 0 0 1-14.5 3.2l-.5-.3-3.8 1.1 1.2-3.7-.3-.5A10.5 10.5 0 0 1 16 5.5Zm-5 4.2c-.3 0-.7.1-1 .5-.4.4-1.3 1.3-1.3 3.1s1.3 3.6 1.5 3.9c.2.2 2.6 4 6.4 5.6.9.4 1.6.6 2.1.8.9.2 1.7.2 2.4.1.7-.1 2.2-.9 2.5-1.8.3-.8.3-1.6.2-1.7-.1-.2-.4-.3-.7-.4-.4-.2-2.2-1.1-2.6-1.2-.3-.2-.6-.2-.8.2-.3.3-1 1.2-1.2 1.4-.2.3-.4.3-.8.1-.4-.2-1.6-.6-3-1.9a11 11 0 0 1-2.1-2.6c-.2-.4 0-.6.2-.8l.5-.6c.2-.2.3-.4.4-.6.1-.3.1-.5 0-.7-.1-.2-.8-2-1.1-2.7-.3-.7-.6-.6-.9-.6h-.7Z"/></svg>;
}

function Field({ label, name, type = "text", required = true, wide = false, options, placeholder, maxLength, min, max, inputMode, error }: {
  label: string; name: keyof ServiceRequestInput & string; type?: string; required?: boolean; wide?: boolean;
  options?: string[]; placeholder?: string; maxLength?: number; min?: number; max?: number; inputMode?: "numeric" | "email" | "tel" | "text"; error?: string;
}) {
  const id = `us-request-${name}`;
  return <div className={`us-field${wide ? " wide" : ""}`}>
    <label htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
    {options ? <select id={id} name={name} required={required} defaultValue="" aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}><option value="" disabled>اختر الخدمة</option>{options.map((option) => <option key={option} value={option}>{option}</option>)}{!options.includes("خدمة أخرى") && <option value="خدمة أخرى">خدمة أخرى</option>}</select> :
      type === "textarea" ? <textarea id={id} name={name} required={required} maxLength={maxLength} placeholder={placeholder} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} /> :
        <input id={id} name={name} type={type} required={required} maxLength={maxLength} min={min} max={max} inputMode={inputMode} placeholder={placeholder} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} />}
    {error && <span className="us-field-error" id={`${id}-error`}>{error}</span>}
  </div>;
}

function ServiceRequestForm({ content, onSubmit }: { content: UnderScopeContent; onSubmit: (input: ServiceRequestInput) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const raw = Object.fromEntries(new FormData(form).entries());
    const parsed = serviceRequestInputSchema.safeParse(raw);
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      parsed.error.issues.forEach((issue) => { if (issue.path[0]) errors[String(issue.path[0])] = issue.message; });
      setFieldErrors(errors);
      setFeedback({ kind: "error", message: "يرجى مراجعة الحقول المحددة وإكمال البيانات المطلوبة." });
      return;
    }
    setFieldErrors({});
    setBusy(true);
    setFeedback(null);
    try {
      await onSubmit(parsed.data);
      form.reset();
      setFeedback({ kind: "success", message: "وصل طلبك بنجاح. سيتواصل معك فريق أندر سكوب لمتابعة التفاصيل." });
    } catch (cause) {
      setFeedback({ kind: "error", message: cause instanceof Error ? cause.message : "تعذر إرسال الطلب الآن. حاول مرة أخرى." });
    } finally { setBusy(false); }
  }
  return <form className="us-request-form" onSubmit={(event) => void submit(event)} noValidate>
    <div className="us-form-grid">
      <Field name="companyName" label="اسم المنشأة" maxLength={160} error={fieldErrors.companyName} />
      <Field name="tradeName" label="الاسم التجاري" maxLength={160} error={fieldErrors.tradeName} />
      <Field name="unifiedNationalNumber" label="الرقم الوطني الموحد" maxLength={10} inputMode="numeric" error={fieldErrors.unifiedNationalNumber} />
      <Field name="commercialRegisterNumber" label="رقم السجل التجاري" maxLength={20} inputMode="numeric" error={fieldErrors.commercialRegisterNumber} />
      <Field name="entityType" label="نوع المنشأة" maxLength={100} error={fieldErrors.entityType} />
      <Field name="businessActivity" label="النشاط التجاري" maxLength={240} error={fieldErrors.businessActivity} />
      <Field name="city" label="المدينة" maxLength={100} error={fieldErrors.city} />
      <Field name="employeeCount" label="عدد الموظفين" type="number" min={0} max={100000} inputMode="numeric" error={fieldErrors.employeeCount} />
      <Field name="nationalAddress" label="العنوان الوطني" maxLength={300} wide error={fieldErrors.nationalAddress} />
      <Field name="email" label="البريد الإلكتروني" type="email" maxLength={254} inputMode="email" error={fieldErrors.email} />
      <Field name="phone" label="رقم التواصل" type="tel" maxLength={24} inputMode="tel" placeholder="+966 أو رقم محلي" error={fieldErrors.phone} />
      <Field name="requestedService" label="الخدمة المطلوبة" options={content.serviceRequest.serviceOptions} wide error={fieldErrors.requestedService} />
      <Field name="serviceDetails" label="تفاصيل إضافية" type="textarea" required={false} maxLength={1200} wide placeholder="شاركنا نطاق الخدمة أو احتياج منشأتك." error={fieldErrors.serviceDetails} />
      <div className="us-field wide" aria-hidden="true" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}>
        <label htmlFor="us-website">Website</label><input id="us-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
    </div>
    <p className="us-request-privacy"><ShieldCheck aria-hidden="true" />{content.serviceRequest.privacyNote}</p>
    <button className="us-form-submit" type="submit" disabled={busy}>{busy ? "جارٍ إرسال الطلب..." : content.serviceRequest.submitLabel}<ArrowLeft aria-hidden="true" /></button>
    {feedback && <p className={`us-form-status ${feedback.kind}`} role={feedback.kind === "error" ? "alert" : "status"}>{feedback.message}</p>}
  </form>;
}

export function UnderScopeSite({ content, loading = false, error, onRetry, onSubmitRequest }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  if (loading && !content) return <main className="us-site-skeleton" aria-label="جارٍ تحميل الموقع"><span /><span /><span /><span /><span /></main>;
  if (!content) return <main className="us-site-error" dir="rtl"><h1>تعذر تحميل محتوى الموقع</h1><p>{error || "حدث خطأ غير متوقع."}</p><button type="button" onClick={onRetry}>إعادة المحاولة</button></main>;
  const c = content;
  const closeMenu = () => setMenuOpen(false);
  const shownPartners = [...c.partners.items].filter((partner) => partner.isVisible).sort((a, b) => a.sortOrder - b.sortOrder);
  return <main className="underscope-site" dir="rtl">
    <header className="us-header"><div className="us-header-inner">
      <a href="#home" aria-label="أندر سكوب — الرئيسية" className="us-brand"><img src={c.brand.logoUrl} alt="شعار أندر سكوب" /></a>
      <button className="us-menu-button" type="button" aria-label={menuOpen ? "إغلاق القائمة" : "فتح القائمة"} aria-expanded={menuOpen} aria-controls="underscope-navigation" onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? <X /> : <Menu />}</button>
      <nav id="underscope-navigation" className={`us-nav ${menuOpen ? "is-open" : ""}`} aria-label="التنقل الرئيسي">
        <a href="#story" onClick={closeMenu}>{c.navigation.about}</a><a href="#sectors" onClick={closeMenu}>{c.navigation.sectors}</a><a href="#service-request" onClick={() => { setRequestOpen(true); closeMenu(); }}>{c.serviceRequest.sectionLabel}</a><a href="#method" onClick={closeMenu}>{c.navigation.methodology}</a><a href="#values" onClick={closeMenu}>{c.navigation.values}</a><a href="#partners" onClick={closeMenu}>{c.navigation.partners}</a><a href="#contact" className="us-nav-contact" onClick={closeMenu}>{c.navigation.contact}<ArrowLeft /></a>
      </nav>
    </div></header>

    <section id="home" className="us-hero">
      <img className="us-hero-image" src={c.brand.heroImageUrl} alt="" aria-hidden="true" /><div className="us-hero-shade" aria-hidden="true" /><div className="us-hero-grid" aria-hidden="true" />
      <div className="us-hero-content us-reveal"><div className="us-eyebrow us-eyebrow-light"><span />{c.hero.eyebrow}</div>
        <h1>{c.hero.headline[0]}<br /><em>{c.hero.headline[1]}</em></h1><p>{c.hero.description}</p>
        <a href="#story" className="us-hero-link">{c.hero.actionLabel}<ArrowLeft /></a></div>
      <div className="us-hero-foot"><span>{c.hero.bottomNote}</span><span className="us-hero-index">{c.hero.foundedLabel}</span></div><div className="us-hero-mark" aria-hidden="true"><Telescope /></div>
    </section>

    <SiteSections layout={c.layout}>
    <section id="story" className="us-story us-section"><div className="us-section-kicker"><span>01</span>{c.profile.sectionLabel}</div>
      <div className="us-story-layout"><h2>{c.profile.title[0]}<br /><span>{c.profile.title[1]}</span></h2><div className="us-story-copy"><p className="us-lead">{c.profile.lead}</p><p>{c.profile.description}</p><p>{c.profile.founderStatement}</p>
        <div className="us-origin"><span className="us-origin-rule" />{c.profile.legalForm} · {c.profile.headquarters}<b>{c.profile.foundedYear}</b></div></div></div>
    </section>

    <section id="sectors" className="us-sectors us-section"><div className="us-sectors-head"><div><div className="us-section-kicker us-kicker-light"><span>02</span>{c.sectorsSection.sectionLabel}</div><h2>{c.sectorsSection.title[0]}<br /><i>{c.sectorsSection.title[1]}</i></h2></div><p>{c.sectorsSection.description}</p></div>
      <div className="us-sector-list">{c.sectors.map((sector) => { const Icon = sectorIcons[sector.icon]; return <article id={sector.id === "logistics" ? "logistics" : undefined} className="us-sector-row" key={sector.id}><span className="us-sector-number">{sector.number}</span><div className="us-sector-icon"><Icon aria-hidden="true" /></div><div className="us-sector-text"><h3>{sector.title}</h3><p>{sector.description}</p><ul className="us-sector-services">{sector.services.map((service, index) => <li key={`${sector.id}-${index}`}>{service}</li>)}</ul>{sector.id === "logistics" && <details id="service-request" className="us-logistics-request" open={requestOpen} onToggle={(event) => setRequestOpen(event.currentTarget.open)}><summary className="us-logistics-cta">{c.serviceRequest.sectionLabel}<ArrowLeft aria-hidden="true" /></summary><div className="us-logistics-request-body"><div className="us-request-intro"><h4>{c.serviceRequest.title}</h4><p>{c.serviceRequest.description}</p></div><ServiceRequestForm content={c} onSubmit={onSubmitRequest} /></div></details>}</div><ArrowUpLeft className="us-sector-arrow" aria-hidden="true" /></article>; })}</div>
    </section>

    <section id="services" className="us-services us-section"><div className="us-service-intro"><div className="us-section-kicker"><span>04</span>{c.serviceProcess.sectionLabel}</div><h2>{c.serviceProcess.title[0]}<br /><span>{c.serviceProcess.title[1]}</span></h2><p>{c.serviceProcess.description}</p></div>
      <div className="us-service-stack">{c.serviceProcess.steps.map((step, index) => { const Icon = processIcons[index % processIcons.length]; return <article className="us-service-item" key={step.id}><span className="us-service-icon"><Icon /></span><div><h3>{step.title}</h3><p>{step.description}</p></div><span className="us-service-plus" aria-hidden="true">＋</span></article>; })}</div>
    </section>

    <section id="purpose" className="us-purpose us-section"><div className="us-purpose-ornament" aria-hidden="true"><span /><span /><span /></div>
      <div className="us-purpose-column"><div className="us-section-kicker"><span>05</span>{c.purpose.vision.sectionLabel}</div><Target className="us-purpose-icon" aria-hidden="true" /><h2>{c.purpose.vision.title[0]}<br /><i>{c.purpose.vision.title[1]}</i></h2><p>{c.purpose.vision.description}</p></div>
      <div className="us-purpose-divider" aria-hidden="true" />
      <div className="us-purpose-column us-mission"><div className="us-section-kicker"><span>06</span>{c.purpose.mission.sectionLabel}</div><MoveUpLeft className="us-purpose-icon" aria-hidden="true" /><h2>{c.purpose.mission.title[0]}<br /><i>{c.purpose.mission.title[1]}</i></h2><p>{c.purpose.mission.description}</p></div>
    </section>

    <section id="method" className="us-method us-section"><div className="us-method-header"><div><div className="us-section-kicker"><span>06</span>{c.methodology.sectionLabel}</div><h2>{c.methodology.title[0]}<br /><i>{c.methodology.title[1]}</i></h2></div><p>{c.methodology.description}</p></div>
      <div className="us-method-grid">{c.methodology.steps.map((step,index)=><article className="us-stage" key={`${step.number}-${step.title}`}><div className="us-stage-top"><span>{step.number}</span><span className="us-stage-line" /></div><h3>{step.title}</h3><p>{step.description}</p>{index===c.methodology.steps.length-1&&<Check className="us-stage-check" />}</article>)}</div>
    </section>

    <section id="values" className="us-values us-section"><div className="us-values-copy"><div className="us-section-kicker us-kicker-light"><span>07</span>{c.values.sectionLabel}</div><h2>{c.values.title[0]}<br /><i>{c.values.title[1]}</i></h2><p>{c.values.description}</p></div><div className="us-values-pattern" aria-hidden="true">{Array.from({length:12},(_,index)=><Telescope key={index}/>)}</div>
      <div className="us-values-list">{c.values.items.map((item,index)=><div className="us-value" key={item.id}><span>٠{index+1}</span><b>{item.title}</b><span className="us-value-detail">{item.description}</span><span className="us-value-mark" aria-hidden="true">—</span></div>)}</div>
    </section>

    <section id="advantages" className="us-advantages us-section"><div className="us-adv-heading"><div className="us-section-kicker"><span>08</span>{c.advantages.sectionLabel}</div><h2>{c.advantages.title[0]}<br /><i>{c.advantages.title[1]}</i></h2></div><div className="us-adv-content"><p className="us-lead">{c.advantages.lead}</p><ul>{c.advantages.items.map((item)=><li key={item}><ShieldCheck /><span>{item}</span></li>)}</ul></div></section>

    <section id="partners" className="us-partners"><div className="us-partners-head"><div><div className="us-section-kicker"><span>09</span>{c.partners.sectionLabel}</div><h2>{c.partners.title}</h2></div><p>{c.partners.description}</p></div>
      <div className="us-partner-field">{shownPartners.length ? shownPartners.map((partner)=><a className="us-partner-node" href={partner.websiteUrl || undefined} target={partner.websiteUrl ? "_blank" : undefined} rel={partner.websiteUrl ? "noreferrer" : undefined} key={partner.id} aria-label={partner.name}>{partner.logoUrl ? <img src={partner.logoUrl} alt={partner.name} /> : <span>{partner.name}</span>}</a>) : <div className="us-partner-empty"><div><b>الثقة تُبنى بالشراكة</b><p>مساحة مخصصة لجهات النجاح التي ستشاركنا رحلة المشاريع القادمة.</p></div></div>}</div>
    </section>

    <section id="future" className="us-future us-section"><div className="us-future-top"><span className="us-future-label">{c.future.sectionLabel}</span><div className="us-future-glyph"><Telescope /></div></div><div className="us-future-body"><h2>{c.future.title[0]}<br /><i>{c.future.title[1]}</i></h2><div><p>{c.future.description}</p><ul>{c.future.ambitions.map(item=><li key={item}><span />{item}</li>)}</ul></div></div><span className="us-future-location">{c.future.location}</span></section>
    </SiteSections>

    <footer id="contact" className="us-footer"><div className="us-footer-main"><div className="us-footer-brand"><img src={c.brand.logoUrl} alt="شعار أندر سكوب" /><p>{c.contact.tagline}</p></div><div className="us-footer-contact"><div className="us-section-kicker us-kicker-light"><span>11</span>{c.contact.sectionLabel}</div><h2>{c.contact.title[0]}<br /><i>{c.contact.title[1]}</i></h2><div className="us-footer-links">{c.contact.phoneNumbers.map((phone)=><div className="us-footer-contact-row" key={phone.id}><a href={`tel:${phone.number}`} dir="ltr"><Phone aria-hidden="true" />{phone.number}</a>{phone.whatsapp&&<a className="us-whatsapp-link" href={`https://wa.me/${phone.number.replace(/\D/g,"")}`} target="_blank" rel="noopener noreferrer" aria-label={`تواصل عبر واتساب على ${phone.number}`}><WhatsAppMark /></a>}</div>)}</div><p className="us-footer-legal">السجل التجاري: {c.contact.commercialRegister}</p></div>
      <div className="us-footer-location"><span className="us-location-icon"><MapPin /></span><span>مقرنا</span><strong>{c.contact.address}</strong><a href={c.contact.websiteUrl} target="_blank" rel="noreferrer">{c.contact.websiteUrl.replace(/^https?:\/\//,"")}<ArrowLeft /></a></div></div>
      <div className="us-footer-bottom"><span>© {new Date().getFullYear()} {c.contact.copyright}</span><a href="#home">العودة إلى الأعلى <ArrowUpLeft /></a><span>نرى الصورة كاملة</span></div>
    </footer>
  </main>;
}
