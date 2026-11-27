import { useMemo, useState } from "react";
import "./underscopepartnersstories.css";

const partners = [
  { name: "صندوق التنمية السياحي", src: "tourism-development-fund.png", size: "wide" },
  { name: "رتال", src: "retal.png" },
  { name: "عِلم", src: "elm.png" },
  { name: "DZRT", src: "dzrt.png" },
  { name: "المجدوعي", src: "almajdouie.png" },
  { name: "أرامكو", src: "aramco.png" },
  { name: "الهيئة العامة للترفيه", src: "gea.png" },
  { name: "بنك الرياض", src: "riyad-bank.png" },
  { name: "هلا", src: "hala.png" },
  { name: "الاتحاد السعودي للرياضات البحرية", src: "saudi-sports-federation.png", size: "wide" },
];

const disciplines = [
  { id: "all", label: "كل المسارات" },
  { id: "built", label: "الإنشاء والتجهيز" },
  { id: "events", label: "الفعاليات" },
  { id: "operations", label: "التشغيل واللوجستيات" },
  { id: "identity", label: "الهوية والاتصال" },
];

const projectPaths = [
  {
    id: "built",
    number: "01",
    category: "إنشاء وتجهيز",
    title: "من الموقع إلى مساحة جاهزة للعمل",
    summary: "مسار يجمع الأعمال الإنشائية والتشطيبات وتجهيز المنشآت ضمن نطاق واضح ومراحل مترابطة.",
    steps: ["تحديد المتطلبات", "تنسيق الأعمال", "متابعة الجودة"],
    index: "البنية والمكان",
    detail: "المقاولات · البنية التحتية · التجهيز",
    motif: "architecture",
  },
  {
    id: "events",
    number: "02",
    category: "مؤتمرات وفعاليات",
    title: "تفاصيل كثيرة. مسار واحد.",
    summary: "من بلورة الفكرة إلى تخطيط الموقع وإدارة المتطلبات التشغيلية للمعارض والمؤتمرات.",
    steps: ["تطوير الفكرة", "إعداد الموقع", "إدارة التشغيل"],
    index: "التجربة الحيّة",
    detail: "التخطيط · الأجنحة · الصوت والإضاءة",
    motif: "event",
  },
  {
    id: "operations",
    number: "03",
    category: "تشغيل ولوجستيات",
    title: "ما وراء التنفيذ: تنسيق يستمر",
    summary: "إسناد تشغيلي وإداري يربط التوريد والنقل والموارد والإجراءات المؤسسية.",
    steps: ["فهم الاحتياج", "تنظيم الموارد", "متابعة الإجراءات"],
    index: "العمليات اليومية",
    detail: "سلاسل الإمداد · الموارد · الامتثال",
    motif: "operations",
  },
  {
    id: "identity",
    number: "04",
    category: "هوية واتصال",
    title: "هوية واضحة. حضور متّسق.",
    summary: "تطوير الهوية واستراتيجيات الاتصال والحملات بما يخدم احتياج المنشأة.",
    steps: ["تحديد الملامح", "بناء الرسائل", "تنسيق الحضور"],
    index: "صوت العلامة",
    detail: "الهوية · الاتصال المؤسسي · الحملات",
    motif: "identity",
  },
];

export function UnderScopePartnersStories() {
  const [active, setActive] = useState("all");
  const visiblePaths = useMemo(
    () => (active === "all" ? projectPaths : projectPaths.filter((path) => path.id === active)),
    [active],
  );

  return (
    <main className="usp-page" dir="rtl" lang="ar" id="top">
      <div className="usp-topline">
        <span>أندر سكوب <i>·</i> شراكات ومسارات عمل</span>
        <span className="usp-topline-note">الخبر، المملكة العربية السعودية</span>
      </div>

      <header className="usp-nav">
        <a className="usp-brand" href="#top" aria-label="أندر سكوب، أعلى الصفحة">
          <span className="usp-brand-mark">U</span>
          <span><b>UNDER SCOPE</b><small>حلول متكاملة · شريك واحد</small></span>
        </a>
        <nav aria-label="التنقل الرئيسي">
          <a href="#partners">شركاء النجاح</a>
          <a href="#stories">مسارات العمل</a>
          <a href="#approach">منهجيتنا</a>
        </nav>
        <a className="usp-nav-cta" href="https://underscope.sa" target="_blank" rel="noreferrer">
          تواصل مع أندر سكوب <span aria-hidden="true">↗</span>
        </a>
      </header>

      <section className="usp-hero">
        <div className="usp-hero-main">
          <p className="usp-kicker"><span /> شراكة تبدأ بالفهم</p>
          <h1>أعمالٌ تجمعها<br /><em>رؤية واحدة.</em></h1>
          <p className="usp-hero-copy">
            شراكات نعتز بها، ومسارات عمل تبدأ من فهم الاحتياج وتمتد إلى التخطيط والتنسيق والتنفيذ.
          </p>
          <div className="usp-hero-actions">
            <a className="usp-primary-link" href="#partners">تعرّف على شركائنا <span>↓</span></a>
            <a className="usp-secondary-link" href="#stories">استكشف مسارات العمل</a>
          </div>
        </div>
        <div className="usp-hero-aside">
          <div className="usp-hero-ornament" aria-hidden="true">
            <span className="usp-orbit orbit-one" /><span className="usp-orbit orbit-two" />
            <span className="usp-orbit orbit-three" /><span className="usp-orbit-core">U</span>
            <span className="usp-orbit-label">منظومة<br />متكاملة</span>
          </div>
          <p>التكامل ليس مرحلة<br />في المشروع؛ بل طريقته.</p>
          <span className="usp-aside-index">01 / 04</span>
        </div>
        <div className="usp-hero-foot">
          <span>نخطّط <b>—</b> ننسّق <b>—</b> ننجز</span>
          <span>منظومة واحدة، تخصصات متعددة</span>
        </div>
      </section>

      <section className="usp-partners" id="partners">
        <div className="usp-section-heading">
          <div>
            <p className="usp-kicker"><span /> شركاء النجاح</p>
            <h2>نعتزّ <em>بالثقة.</em></h2>
          </div>
          <p className="usp-partners-intro">
            جهات نعتز بظهورها ضمن شبكة شركاء أندر سكوب. نعرض الأسماء والعلامات الرسمية كما هي، دون نسبة مشروع محدد أو نتائج غير منشورة.
          </p>
        </div>
        <div className="usp-logo-grid" aria-label="شركاء أندر سكوب">
          {partners.map((partner, index) => (
            <div className={`usp-logo-cell ${partner.size === "wide" ? "is-wide" : ""}`} key={partner.src}>
              <span className="usp-logo-count">0{index + 1}</span>
              <img
                src={`/__mockup/images/underscope-partners/${partner.src}`}
                alt={partner.name}
                loading="lazy"
              />
            </div>
          ))}
        </div>
        <p className="usp-logo-caption"><span /> شركاء نعتز بهم <b>·</b> عرض بصري لأسماء الجهات</p>
      </section>

      <section className="usp-stories" id="stories">
        <div className="usp-stories-top">
          <div>
            <p className="usp-kicker"><span /> من نطاق خدماتنا</p>
            <h2>لكل مشروع<br /><em>مساره الخاص.</em></h2>
          </div>
          <div className="usp-stories-note">
            <span className="usp-note-mark">i</span>
            <p><b>توضيح مهم</b>المحتوى أدناه يشرح مجالات الخدمات ومسارات العمل الممكنة، وليس دراسات حالة لعملاء أو ادعاءات بنتائج مشاريع بعينها.</p>
          </div>
        </div>

        <div className="usp-filter-bar" role="group" aria-label="تصفية مسارات العمل">
          <span>استعرض حسب المجال</span>
          <div className="usp-filters">
            {disciplines.map((discipline) => (
              <button
                type="button"
                key={discipline.id}
                className={active === discipline.id ? "is-active" : ""}
                aria-pressed={active === discipline.id}
                onClick={() => setActive(discipline.id)}
              >
                {discipline.label}
              </button>
            ))}
          </div>
        </div>

        <div className={`usp-path-grid ${visiblePaths.length === 1 ? "is-filtered" : ""}`}>
          {visiblePaths.map((path) => (
            <article className={`usp-path-card motif-${path.motif}`} key={path.id}>
              <div className="usp-card-top">
                <span className="usp-card-number">{path.number}</span>
                <span className="usp-card-category">{path.category}</span>
              </div>
              <div className={`usp-card-art motif-${path.motif}`} aria-hidden="true">
                <span className="usp-art-word">{path.index}</span>
                <span className="usp-art-shape shape-a" />
                <span className="usp-art-shape shape-b" />
                <span className="usp-art-shape shape-c" />
                <span className="usp-art-line" />
              </div>
              <div className="usp-card-copy">
                <h3>{path.title}</h3>
                <p>{path.summary}</p>
                <div className="usp-card-steps">
                  {path.steps.map((step, index) => (
                    <span key={step}><i>0{index + 1}</i>{step}</span>
                  ))}
                </div>
                <div className="usp-card-footer"><span>{path.detail}</span><b aria-hidden="true">↙</b></div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="usp-method" id="approach">
        <div className="usp-method-heading">
          <p className="usp-kicker"><span /> طريقة العمل</p>
          <h2>من وضوح البداية<br />إلى <em>وضوح التسليم.</em></h2>
          <p>إطار مرن يراعي طبيعة كل مشروع، ويُبقي تفاصيله ومسؤولياته مفهومة.</p>
        </div>
        <div className="usp-method-steps">
          {[
            ["١", "نفهم", "نستمع للاحتياج ونحدد نطاق العمل."],
            ["٢", "نخطط", "نرتب الموارد والمتطلبات والمراحل."],
            ["٣", "ننسّق", "نربط الفرق والمهام ضمن مسار واضح."],
            ["٤", "نتابع", "نراجع التقدم والجودة حتى التسليم."],
          ].map(([number, title, description]) => (
            <div className="usp-method-step" key={number}>
              <span>{number}</span><h3>{title}</h3><p>{description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="usp-contact">
        <div>
          <p className="usp-kicker"><span /> الخطوة التالية</p>
          <h2>لديك مشروع<br /><em>قيد التخطيط؟</em></h2>
        </div>
        <p>ابدأ بمشاركة احتياجك، وسيتواصل معك فريق أندر سكوب لمناقشة نطاق العمل المناسب.</p>
        <a href="https://underscope.sa" target="_blank" rel="noreferrer">
          تواصل مع الفريق <span aria-hidden="true">↗</span>
        </a>
      </section>

      <footer className="usp-footer">
        <a className="usp-brand" href="#top">
          <span className="usp-brand-mark">U</span>
          <span><b>UNDER SCOPE</b><small>حلول متكاملة · شريك واحد</small></span>
        </a>
        <span>الخبر · المنطقة الشرقية · المملكة العربية السعودية</span>
        <a href="#top">العودة إلى الأعلى ↑</a>
        <small>© أندر سكوب — جميع الحقوق محفوظة</small>
      </footer>
    </main>
  );
}
