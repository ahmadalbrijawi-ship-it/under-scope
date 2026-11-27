import {
  ArrowLeft,
  ArrowUpLeft,
  Building2,
  Check,
  Compass,
  DraftingCompass,
  HardHat,
  Layers3,
  MapPin,
  Menu,
  MoveUpLeft,
  Network,
  Phone,
  ShieldCheck,
  Sparkles,
  Target,
  Telescope,
  Truck,
  X,
} from "lucide-react";
import { useState } from "react";
import "./underscope-site.css";

const sectors = [
  {
    number: "٠١",
    title: "الإنشاءات وإدارة المشاريع",
    text: "من وضوح الفكرة إلى ضبط التنفيذ، ننسّق مراحل المشروع ضمن رؤية واحدة.",
    services: [
      "التصميم المعماري والداخلي",
      "التصميم ثلاثي الأبعاد",
      "المقاولات والإنشاءات",
      "أعمال البنية التحتية",
      "التشطيبات الداخلية والخارجية",
      "التجهيزات المكتبية والسكنية",
      "ضبط الجودة",
    ],
    icon: HardHat,
  },
  {
    number: "٠٢",
    title: "المؤتمرات والمعارض والفعاليات",
    text: "تخطيط متكامل للتجارب والفعاليات، مع اهتمام بالتفاصيل من البداية حتى الختام.",
    services: [
      "تخطيط وإدارة الفعاليات",
      "تصميم وتنفيذ الأجنحة",
      "تجهيز المواقع والبنية التحتية",
      "التجهيزات السمعية والبصرية",
      "إدارة الحشود والتشغيل",
    ],
    icon: Sparkles,
  },
  {
    number: "٠٣",
    title: "الخدمات اللوجستية ودعم الأعمال",
    text: "حلول مساندة تسهّل الحركة التشغيلية وتدعم الامتثال واستمرارية الأعمال.",
    services: [
      "سلاسل الإمداد والمشتريات",
      "النقل والخدمات اللوجستية",
      "دعم الموارد البشرية",
      "الامتثال والحوكمة",
      "الإجراءات الحكومية والإدارية",
    ],
    icon: Truck,
  },
  {
    number: "٠٤",
    title: "تطوير العلامات والاتصال المؤسسي",
    text: "نبني حضوراً واضحاً ومتسقاً يعكس قيمة المنشأة ويقرّبها من جمهورها.",
    services: [
      "تطوير الهوية والعلامة",
      "الاتصال المؤسسي والتسويق",
      "إدارة السمعة والحضور",
      "الحملات والرسائل المتكاملة",
    ],
    icon: Network,
  },
];

const integratedServices = [
  ["التخطيط", "فهم الاحتياج ورسم مسار واضح للعمل.", Compass],
  ["التصميم والتجهيز", "تطوير الحلول وتجهيز متطلبات التنفيذ.", Layers3],
  ["التنفيذ والإدارة", "تنسيق الأعمال ومتابعة التقدم والجودة.", DraftingCompass],
  ["التسليم", "استكمال الأعمال وتسليم المخرجات بوضوح.", Building2],
] as const;

const stages = [
  ["١", "الفهم", "نستمع للسياق ونحدد الاحتياج الحقيقي."],
  ["٢", "التخطيط", "نرسم المسار ونرتب الأولويات."],
  ["٣", "التصميم", "نحوّل الأهداف إلى خطة قابلة للتنفيذ."],
  ["٤", "التنفيذ", "نحرّك الموارد وننسّق الأعمال."],
  ["٥", "الإدارة والمتابعة", "نحافظ على وضوح التقدم وجودة المخرجات."],
  ["٦", "التسليم", "نغلق الرحلة بمخرجات مرتبة وواضحة."],
];

const values = [
  { title: "الجودة", detail: "معايير واضحة تواكب كل مرحلة من مراحل العمل." },
  { title: "الثقة", detail: "التزام ووضوح يبنيان علاقة مهنية طويلة الأمد." },
  { title: "التكامل", detail: "توحيد الخبرات والموارد ضمن مسار واحد." },
  { title: "الحوكمة", detail: "مسؤوليات محددة وإدارة منضبطة." },
  { title: "التطوير المستمر", detail: "تحسين أساليب العمل ومخرجاته باستمرار." },
];

const advantages = [
  "خدمات متكاملة تحت شريك واحد",
  "وضوح المسؤوليات والأدوار",
  "كفاءة أعلى في إدارة التكاليف",
  "ضبط جودة المخرجات",
  "سرعة الإنجاز",
  "مسؤولية ممتدة حتى التسليم",
];

const ambitions = [
  "حلول تقنية تفاعلية للفعاليات",
  "باقات سنوية للخدمات اللوجستية والامتثال",
  "إدارة المرافق وتشغيلها",
];

export function UnderScopeSite() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <main className="underscope-site" dir="rtl">
      <header className="us-header">
        <div className="us-header-inner">
          <a href="#home" aria-label="أندر سكوب — الرئيسية" className="us-brand">
            <img src="/underscope-logo.jpg" alt="شعار أندر سكوب" />
          </a>
          <button
            className="us-menu-button"
            type="button"
            aria-label={menuOpen ? "إغلاق القائمة" : "فتح القائمة"}
            aria-expanded={menuOpen}
            aria-controls="underscope-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
          <nav
            id="underscope-navigation"
            className={`us-nav ${menuOpen ? "is-open" : ""}`}
            aria-label="التنقل الرئيسي"
          >
            <a href="#story" onClick={closeMenu}>من نحن</a>
            <a href="#sectors" onClick={closeMenu}>قطاعاتنا</a>
            <a href="#method" onClick={closeMenu}>منهجيتنا</a>
            <a href="#values" onClick={closeMenu}>قيمنا</a>
            <a href="#contact" onClick={closeMenu} className="us-nav-contact">
              تواصل معنا <ArrowLeft aria-hidden="true" />
            </a>
          </nav>
        </div>
      </header>

      <section id="home" className="us-hero">
        <img
          className="us-hero-image"
          src="/underscope-hero.jpg"
          alt=""
          aria-hidden="true"
        />
        <div className="us-hero-shade" aria-hidden="true" />
        <div className="us-hero-grid" aria-hidden="true" />
        <div className="us-hero-content">
          <div className="us-eyebrow us-eyebrow-light">
            <span /> أندر سكوب · الخبر، المملكة العربية السعودية
          </div>
          <h1>نرى الصورة<br /><em>كاملة.</em></h1>
          <p>من التخطيط إلى التسليم، نجمع إدارة المشاريع وتنفيذها تحت شريك واحد مسؤول.</p>
          <a href="#story" className="us-hero-link">
            اكتشف أندر سكوب <ArrowLeft aria-hidden="true" />
          </a>
        </div>
        <div className="us-hero-foot">
          <span>حلول متكاملة للمشاريع والأعمال</span>
          <span className="us-hero-index">تأسست عام ٢٠١٩</span>
        </div>
        <div className="us-hero-mark" aria-hidden="true"><Telescope /></div>
      </section>

      <section id="story" className="us-story us-section">
        <div className="us-section-kicker"><span>01</span> عن أندر سكوب</div>
        <div className="us-story-layout">
          <h2>رؤية واحدة.<br /><span>مسؤولية واحدة.</span></h2>
          <div className="us-story-copy">
            <p className="us-lead">
              منذ ٢٠١٩، نعمل على جمع التخطيط والإدارة والتنفيذ في مسار متكامل
              — لتتحرك المشاريع بثقة ووضوح.
            </p>
            <p>
              أندر سكوب شركة سعودية لخدمات المشاريع المتكاملة، مقرها الخبر.
              نبدأ بفهم الصورة كاملة، ثم ننسّق الخبرات والموارد لنحوّل الأهداف
              إلى عمل منظم ومخرجات ملموسة.
            </p>
            <div className="us-origin">
              <span className="us-origin-rule" />
              تأسست في المملكة العربية السعودية <b>٢٠١٩</b>
            </div>
          </div>
        </div>
      </section>

      <section id="sectors" className="us-sectors us-section">
        <div className="us-sectors-head">
          <div>
            <div className="us-section-kicker us-kicker-light">
              <span>02</span> مجالات العمل
            </div>
            <h2>أربع مساحات عمل.<br /><i>منظومة واحدة.</i></h2>
          </div>
          <p>تنوع خبراتنا يتيح لنا فهم الصورة الأوسع، وربط التفاصيل التي تصنع نتيجة متماسكة.</p>
        </div>
        <div className="us-sector-list">
          {sectors.map(({ number, title, text, services, icon: Icon }) => (
            <article className="us-sector-row" key={number}>
              <span className="us-sector-number">{number}</span>
              <div className="us-sector-icon"><Icon aria-hidden="true" /></div>
              <div className="us-sector-text">
                <h3>{title}</h3>
                <p>{text}</p>
                <ul className="us-sector-services">
                  {services.map((service) => <li key={service}>{service}</li>)}
                </ul>
              </div>
              <ArrowUpLeft className="us-sector-arrow" aria-hidden="true" />
            </article>
          ))}
        </div>
      </section>

      <section className="us-services us-section">
        <div className="us-service-intro">
          <div className="us-section-kicker"><span>03</span> ما نقدمه</div>
          <h2>من التخطيط<br />إلى <span>التسليم.</span></h2>
          <p>
            مراحل مترابطة تبدأ بفهم الاحتياج وتمتد إلى التنفيذ ومراقبة الجودة
            وتسليم المخرجات.
          </p>
        </div>
        <div className="us-service-stack">
          {integratedServices.map(([title, description, Icon]) => (
            <article className="us-service-item" key={title}>
              <span className="us-service-icon"><Icon aria-hidden="true" /></span>
              <div><h3>{title}</h3><p>{description}</p></div>
              <span className="us-service-plus" aria-hidden="true">＋</span>
            </article>
          ))}
        </div>
      </section>

      <section className="us-purpose us-section">
        <div className="us-purpose-ornament" aria-hidden="true"><span /><span /><span /></div>
        <div className="us-purpose-column">
          <div className="us-section-kicker"><span>04</span> رؤيتنا</div>
          <Target className="us-purpose-icon" aria-hidden="true" />
          <h2>أن نقود<br />الحلول <i>المتكاملة.</i></h2>
          <p>
            أن نكون من الشركات السعودية الرائدة في الحلول المتكاملة، وشريكاً
            موثوقاً للمشاريع الكبرى.
          </p>
        </div>
        <div className="us-purpose-divider" aria-hidden="true" />
        <div className="us-purpose-column us-mission">
          <div className="us-section-kicker"><span>05</span> رسالتنا</div>
          <MoveUpLeft className="us-purpose-icon" aria-hidden="true" />
          <h2>نخطط.<br />ندير. <i>ننجز.</i></h2>
          <p>
            توحيد الخبرات والموارد لتقديم خدمات فعّالة عبر التخطيط المدروس،
            والتنفيذ المتقن، والإدارة الفاعلة.
          </p>
        </div>
      </section>

      <section id="method" className="us-method us-section">
        <div className="us-method-header">
          <div>
            <div className="us-section-kicker"><span>06</span> كيف نعمل</div>
            <h2>مسار واضح،<br /><i>من أول سؤال.</i></h2>
          </div>
          <p>لكل مشروع خصوصيته. ومنهجيتنا تمنح العمل إطاراً مرناً، متماسكاً، ومفهوماً للجميع.</p>
        </div>
        <div className="us-method-grid">
          {stages.map(([num, title, text], index) => (
            <article className="us-stage" key={num}>
              <div className="us-stage-top"><span>{num}</span><span className="us-stage-line" /></div>
              <h3>{title}</h3>
              <p>{text}</p>
              {index === 5 && <Check className="us-stage-check" aria-hidden="true" />}
            </article>
          ))}
        </div>
      </section>

      <section id="values" className="us-values us-section">
        <div className="us-values-copy">
          <div className="us-section-kicker us-kicker-light"><span>07</span> ما نؤمن به</div>
          <h2>القيمة في<br /><i>طريقة العمل.</i></h2>
          <p>مبادئ ثابتة توجه قراراتنا، وتحافظ على ثقة شركائنا في كل مرحلة.</p>
        </div>
        <div className="us-values-pattern" aria-hidden="true">
          {Array.from({ length: 12 }, (_, index) => <Telescope key={index} />)}
        </div>
        <div className="us-values-list">
          {values.map(({ title, detail }, index) => (
            <div className="us-value" key={title}>
              <span>٠{index + 1}</span>
              <b>{title}</b>
              <span className="us-value-detail">{detail}</span>
              <span className="us-value-mark" aria-hidden="true">—</span>
            </div>
          ))}
        </div>
      </section>

      <section className="us-advantages us-section">
        <div className="us-adv-heading">
          <div className="us-section-kicker"><span>08</span> لماذا أندر سكوب</div>
          <h2>منظومة<br /><i>تعمل معاً.</i></h2>
        </div>
        <div className="us-adv-content">
          <p className="us-lead">
            نربط القرارات بالعمل، ونبقي المسؤوليات واضحة في كل خطوة.
          </p>
          <ul>
            {advantages.map((item) => (
              <li key={item}><ShieldCheck aria-hidden="true" /><span>{item}</span></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="us-future us-section">
        <div className="us-future-top">
          <span className="us-future-label">نظرة إلى الأمام</span>
          <div className="us-future-glyph"><Telescope aria-hidden="true" /></div>
        </div>
        <div className="us-future-body">
          <h2>المستقبل<br />يبدأ <i>بالرؤية.</i></h2>
          <div>
            <p>تطلعات مستقبلية توسّع نطاق الحلول المتكاملة وتواكب احتياجات المشاريع والأعمال.</p>
            <ul>
              {ambitions.map((item) => <li key={item}><span aria-hidden="true" />{item}</li>)}
            </ul>
          </div>
        </div>
        <span className="us-future-location">الخبر · المنطقة الشرقية · المملكة العربية السعودية</span>
      </section>

      <footer id="contact" className="us-footer">
        <div className="us-footer-main">
          <div className="us-footer-brand">
            <img src="/underscope-logo.jpg" alt="شعار أندر سكوب" />
            <p>شريك واحد.<br />منظومة متكاملة.</p>
          </div>
          <div className="us-footer-contact">
            <div className="us-section-kicker us-kicker-light"><span>09</span> لنتحدث عن مشروعك</div>
            <h2>البداية من<br /><i>محادثة.</i></h2>
            <div className="us-footer-links">
              <a href="tel:+966554894419" dir="ltr">
                <Phone aria-hidden="true" /> +966 55 489 4419
              </a>
              <a href="tel:+966501169262" dir="ltr">
                <Phone aria-hidden="true" /> +966 50 116 9262
              </a>
            </div>
          </div>
          <div className="us-footer-location">
            <span className="us-location-icon"><MapPin aria-hidden="true" /></span>
            <span>مقرنا</span>
            <strong>الخبر، حي البندرية<br />المملكة العربية السعودية</strong>
            <a href="https://underscope.sa" target="_blank" rel="noreferrer">
              Underscope.sa <ArrowLeft aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="us-footer-bottom">
          <span>© أندر سكوب · {new Date().getFullYear()}</span>
          <a href="#home">العودة إلى الأعلى <ArrowUpLeft aria-hidden="true" /></a>
          <span>نرى الصورة كاملة</span>
        </div>
      </footer>
    </main>
  );
}
