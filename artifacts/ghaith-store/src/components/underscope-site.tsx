import {
  ArrowLeft,
  ArrowRight,
  ArrowUpLeft,
  ArrowUpRight,
  Building2,
  Check,
  Compass,
  DraftingCompass,
  HardHat,
  Layers3,
  MapPin,
  Menu,
  MoveUpLeft,
  MoveUpRight,
  Network,
  Phone,
  ShieldCheck,
  Sparkles,
  Target,
  Telescope,
  Truck,
  X,
} from "lucide-react";
import { Children, isValidElement, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { serviceRequestInputSchema, type ServiceRequestInput, type UnderScopeContent } from "../../../../lib/api-zod/src";
import "./underscope-site.css";

type Language = "ar" | "en";

type Props = {
  content: UnderScopeContent | null;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  onSubmitRequest: (input: ServiceRequestInput) => Promise<void>;
};

const copy = {
  ar: {
    title: "أندر سكوب | حلول متكاملة للمشاريع والأعمال",
    description: "أندر سكوب شركة سعودية للحلول المتكاملة في الإنشاءات وإدارة المشاريع والفعاليات والخدمات اللوجستية والاتصال المؤسسي.",
    socialDescription: "من التخطيط إلى التسليم، تجمع أندر سكوب الخبرات والخدمات تحت شريك واحد مسؤول.",
    switch: "English",
    brandHome: "أندر سكوب — الرئيسية",
    logo: "شعار أندر سكوب",
    closeMenu: "إغلاق القائمة",
    openMenu: "فتح القائمة",
    navLabel: "التنقل الرئيسي",
    nav: ["من نحن", "قطاعاتنا", "منهجيتنا", "قيمنا", "تواصل معنا"],
    heroEyebrow: "أندر سكوب · الخبر، المملكة العربية السعودية",
    heroTitle: <>نرى الصورة<br /><em>كاملة.</em></>,
    heroText: "من التخطيط إلى التسليم، نجمع إدارة المشاريع وتنفيذها تحت شريك واحد مسؤول.",
    heroLink: "اكتشف أندر سكوب",
    heroFoot: "حلول متكاملة للمشاريع والأعمال",
    established: "تأسست عام ٢٠١٩",
    storyKicker: "عن أندر سكوب",
    storyTitle: <>رؤية واحدة.<br /><span>مسؤولية واحدة.</span></>,
    storyLead: "منذ ٢٠١٩، نعمل على جمع التخطيط والإدارة والتنفيذ في مسار متكامل — لتتحرك المشاريع بثقة ووضوح.",
    storyText: "أندر سكوب شركة سعودية لخدمات المشاريع المتكاملة، مقرها الخبر. نبدأ بفهم الصورة كاملة، ثم ننسّق الخبرات والموارد لنحوّل الأهداف إلى عمل منظم ومخرجات ملموسة.",
    origin: "تأسست في المملكة العربية السعودية",
    sectorsKicker: "مجالات العمل",
    sectorsTitle: <>أربع مساحات عمل.<br /><i>منظومة واحدة.</i></>,
    sectorsIntro: "تنوع خبراتنا يتيح لنا فهم الصورة الأوسع، وربط التفاصيل التي تصنع نتيجة متماسكة.",
    serviceKicker: "ما نقدمه",
    serviceTitle: <>من التخطيط<br />إلى <span>التسليم.</span></>,
    serviceIntro: "مراحل مترابطة تبدأ بفهم الاحتياج وتمتد إلى التنفيذ ومراقبة الجودة وتسليم المخرجات.",
    purposeVisionKicker: "رؤيتنا",
    visionTitle: <>أن نقود<br />الحلول <i>المتكاملة.</i></>,
    visionText: "أن نكون من الشركات السعودية الرائدة في الحلول المتكاملة، وشريكاً موثوقاً للمشاريع الكبرى.",
    missionKicker: "رسالتنا",
    missionTitle: <>نخطط.<br />ندير. <i>ننجز.</i></>,
    missionText: "توحيد الخبرات والموارد لتقديم خدمات فعّالة عبر التخطيط المدروس، والتنفيذ المتقن، والإدارة الفاعلة.",
    methodKicker: "كيف نعمل",
    methodTitle: <>مسار واضح،<br /><i>من أول سؤال.</i></>,
    methodIntro: "لكل مشروع خصوصيته. ومنهجيتنا تمنح العمل إطاراً مرناً، متماسكاً، ومفهوماً للجميع.",
    valuesKicker: "ما نؤمن به",
    valuesTitle: <>القيمة في<br /><i>طريقة العمل.</i></>,
    valuesIntro: "مبادئ ثابتة توجه قراراتنا، وتحافظ على ثقة شركائنا في كل مرحلة.",
    advantagesKicker: "لماذا أندر سكوب",
    advantagesTitle: <>منظومة<br /><i>تعمل معاً.</i></>,
    advantagesIntro: "نربط القرارات بالعمل، ونبقي المسؤوليات واضحة في كل خطوة.",
    futureLabel: "نظرة إلى الأمام",
    futureTitle: <>المستقبل<br />يبدأ <i>بالرؤية.</i></>,
    futureIntro: "تطلعات مستقبلية توسّع نطاق الحلول المتكاملة وتواكب احتياجات المشاريع والأعمال.",
    futureLocation: "الخبر · المنطقة الشرقية · المملكة العربية السعودية",
    footerBrand: <>شريك واحد.<br />منظومة متكاملة.</>,
    contactKicker: "لنتحدث عن مشروعك",
    contactTitle: <>البداية من<br /><i>محادثة.</i></>,
    locationLabel: "مقرنا",
    address: <>الخبر، حي البندرية<br />المملكة العربية السعودية</>,
    websiteLabel: "زيارة موقع أندر سكوب",
    backToTop: "العودة إلى الأعلى",
    footerMotto: "نرى الصورة كاملة",
    sectors: [
      { title: "الإنشاءات وإدارة المشاريع", text: "من وضوح الفكرة إلى ضبط التنفيذ، ننسّق مراحل المشروع ضمن رؤية واحدة.", services: ["التصميم المعماري والداخلي", "التصميم ثلاثي الأبعاد", "المقاولات والإنشاءات", "أعمال البنية التحتية", "التشطيبات الداخلية والخارجية", "التجهيزات المكتبية والسكنية", "ضبط الجودة"], Icon: HardHat },
      { title: "المؤتمرات والمعارض والفعاليات", text: "تخطيط متكامل للتجارب والفعاليات، مع اهتمام بالتفاصيل من البداية حتى الختام.", services: ["تخطيط وإدارة الفعاليات", "تصميم وتنفيذ الأجنحة", "تجهيز المواقع والبنية التحتية", "التجهيزات السمعية والبصرية", "إدارة الحشود والتشغيل"], Icon: Sparkles },
      { title: "الخدمات اللوجستية ودعم الأعمال", text: "حلول مساندة تسهّل الحركة التشغيلية وتدعم الامتثال واستمرارية الأعمال.", services: ["سلاسل الإمداد والمشتريات", "النقل والخدمات اللوجستية", "دعم الموارد البشرية", "الامتثال والحوكمة", "الإجراءات الحكومية والإدارية"], Icon: Truck },
      { title: "تطوير العلامات والاتصال المؤسسي", text: "نبني حضوراً واضحاً ومتسقاً يعكس قيمة المنشأة ويقرّبها من جمهورها.", services: ["تطوير الهوية والعلامة", "الاتصال المؤسسي والتسويق", "إدارة السمعة والحضور", "الحملات والرسائل المتكاملة"], Icon: Network },
    ],
    integrated: [["التخطيط", "فهم الاحتياج ورسم مسار واضح للعمل.", Compass], ["التصميم والتجهيز", "تطوير الحلول وتجهيز متطلبات التنفيذ.", Layers3], ["التنفيذ والإدارة", "تنسيق الأعمال ومتابعة التقدم والجودة.", DraftingCompass], ["التسليم", "استكمال الأعمال وتسليم المخرجات بوضوح.", Building2]] as const,
    stages: [["١", "الفهم", "نستمع للسياق ونحدد الاحتياج الحقيقي."], ["٢", "التخطيط", "نرسم المسار ونرتب الأولويات."], ["٣", "التصميم", "نحوّل الأهداف إلى خطة قابلة للتنفيذ."], ["٤", "التنفيذ", "نحرّك الموارد وننسّق الأعمال."], ["٥", "الإدارة والمتابعة", "نحافظ على وضوح التقدم وجودة المخرجات."], ["٦", "التسليم", "نغلق الرحلة بمخرجات مرتبة وواضحة."]] as const,
    values: [{ title: "الجودة", detail: "معايير واضحة تواكب كل مرحلة من مراحل العمل." }, { title: "الثقة", detail: "التزام ووضوح يبنيان علاقة مهنية طويلة الأمد." }, { title: "التكامل", detail: "توحيد الخبرات والموارد ضمن مسار واحد." }, { title: "الحوكمة", detail: "مسؤوليات محددة وإدارة منضبطة." }, { title: "التطوير المستمر", detail: "تحسين أساليب العمل ومخرجاته باستمرار." }],
    advantages: ["خدمات متكاملة تحت شريك واحد", "وضوح المسؤوليات والأدوار", "كفاءة أعلى في إدارة التكاليف", "ضبط جودة المخرجات", "سرعة الإنجاز", "مسؤولية ممتدة حتى التسليم"],
    ambitions: ["حلول تقنية تفاعلية للفعاليات", "باقات سنوية للخدمات اللوجستية والامتثال", "إدارة المرافق وتشغيلها"],
  },
  en: {
    title: "Underscope | Integrated Project & Business Services",
    description: "Underscope is a Saudi company providing integrated services in construction, project management, events, logistics, and corporate communications.",
    socialDescription: "From planning to handover, Underscope brings expertise and services together under one accountable partner.",
    switch: "العربية",
    brandHome: "Underscope — home",
    logo: "Underscope logo",
    closeMenu: "Close menu",
    openMenu: "Open menu",
    navLabel: "Main navigation",
    nav: ["About", "Sectors", "Method", "Values", "Contact"],
    heroEyebrow: "Underscope · Al Khobar, Saudi Arabia",
    heroTitle: <>We see<br />the <em>whole.</em></>,
    heroText: "From planning to handover, we bring project management and delivery together under one accountable partner.",
    heroLink: "Discover Underscope",
    heroFoot: "Integrated solutions for projects and business",
    established: "Established 2019",
    storyKicker: "About Underscope",
    storyTitle: <>One vision.<br /><span>One responsibility.</span></>,
    storyLead: "Since 2019, we have brought planning, management, and delivery together in one integrated path — helping projects move forward with confidence and clarity.",
    storyText: "Underscope is a Saudi company for integrated project services, based in Al Khobar. We begin by seeing the full picture, then coordinate expertise and resources to turn objectives into organized work and tangible outcomes.",
    origin: "Established in the Kingdom of Saudi Arabia",
    sectorsKicker: "Our sectors",
    sectorsTitle: <>Four areas of work.<br /><i>One integrated system.</i></>,
    sectorsIntro: "The breadth of our expertise helps us see the bigger picture and connect the details that make a coherent result.",
    serviceKicker: "What we do",
    serviceTitle: <>From planning<br />to <span>handover.</span></>,
    serviceIntro: "Connected stages that begin with understanding the need and extend through delivery, quality oversight, and handover.",
    purposeVisionKicker: "Our vision",
    visionTitle: <>To lead<br /><i>integrated solutions.</i></>,
    visionText: "To be among Saudi Arabia’s leading integrated-solutions companies and a trusted partner for major projects.",
    missionKicker: "Our mission",
    missionTitle: <>Plan.<br />Manage. <i>Deliver.</i></>,
    missionText: "Bring expertise and resources together to provide effective services through considered planning, quality delivery, and active management.",
    methodKicker: "How we work",
    methodTitle: <>A clear path,<br /><i>from the first question.</i></>,
    methodIntro: "Every project is different. Our methodology gives the work a flexible, cohesive framework everyone can understand.",
    valuesKicker: "What we believe",
    valuesTitle: <>Value is in<br /><i>how we work.</i></>,
    valuesIntro: "Steady principles guide our decisions and sustain our partners’ confidence at every stage.",
    advantagesKicker: "Why Underscope",
    advantagesTitle: <>A system<br /><i>working as one.</i></>,
    advantagesIntro: "We connect decisions to action and keep responsibilities clear at every step.",
    futureLabel: "Looking ahead",
    futureTitle: <>The future<br />starts with <i>vision.</i></>,
    futureIntro: "Future ambitions that broaden integrated solutions and respond to the needs of projects and businesses.",
    futureLocation: "Al Khobar · Eastern Province · Kingdom of Saudi Arabia",
    footerBrand: <>One partner.<br />One integrated system.</>,
    contactKicker: "Let’s talk about your project",
    contactTitle: <>It starts<br />with a <i>conversation.</i></>,
    locationLabel: "Our office",
    address: <>Al Bandariyah District, Al Khobar<br />Kingdom of Saudi Arabia</>,
    websiteLabel: "Visit the Underscope website",
    backToTop: "Back to top",
    footerMotto: "We see the whole picture",
    sectors: [
      { title: "Construction & Project Management", text: "From a clear idea to controlled delivery, we coordinate project stages within one vision.", services: ["Architectural & interior design", "3D design", "Contracting & construction", "Infrastructure works", "Interior & exterior finishing", "Office & residential fit-outs", "Quality control"], Icon: HardHat },
      { title: "Conferences, Exhibitions & Events", text: "Integrated planning for experiences and events, with attention to detail from beginning to close.", services: ["Event planning & management", "Stand design & delivery", "Venue preparation & infrastructure", "Audio-visual equipment", "Crowd management & operations"], Icon: Sparkles },
      { title: "Logistics & Business Support", text: "Supporting solutions that simplify operations and help sustain compliance and business continuity.", services: ["Supply chains & procurement", "Transport & logistics", "Human resources support", "Compliance & governance", "Government & administrative procedures"], Icon: Truck },
      { title: "Brand Development & Corporate Communications", text: "We build a clear, consistent presence that reflects an organization’s value and brings it closer to its audience.", services: ["Brand & identity development", "Corporate communications & marketing", "Reputation & presence management", "Integrated campaigns & messaging"], Icon: Network },
    ],
    integrated: [["Planning", "Understand the need and map a clear path forward.", Compass], ["Design & preparation", "Develop solutions and prepare delivery requirements.", Layers3], ["Delivery & management", "Coordinate work and track progress and quality.", DraftingCompass], ["Handover", "Complete the work and hand over clear deliverables.", Building2]] as const,
    stages: [["1", "Understanding", "We listen to the context and identify the real need."], ["2", "Planning", "We map the route and set priorities."], ["3", "Design", "We turn objectives into an actionable plan."], ["4", "Delivery", "We mobilize resources and coordinate the work."], ["5", "Management & follow-up", "We keep progress clear and deliverable quality in view."], ["6", "Handover", "We close the journey with clear, well-organized deliverables."]] as const,
    values: [{ title: "Quality", detail: "Clear standards throughout every stage of the work." }, { title: "Trust", detail: "Commitment and clarity build lasting professional relationships." }, { title: "Integration", detail: "Expertise and resources brought together on one path." }, { title: "Governance", detail: "Defined responsibilities and disciplined management." }, { title: "Continuous development", detail: "Ongoing improvement to our ways of working and outcomes." }],
    advantages: ["Integrated services through one partner", "Clear responsibilities and roles", "Greater cost-management efficiency", "Quality control of deliverables", "Timely delivery", "Accountability through to handover"],
    ambitions: ["Interactive technology solutions for events", "Annual logistics and compliance service packages", "Facilities management and operations"],
  },
} as const;

const englishText: Record<string, string> = {
  "من نحن": "About us", "قطاعاتنا": "Our sectors", "منهجيتنا": "Our method", "قيمنا": "Our values",
  "شركاء النجاح": "Our partners", "تواصل معنا": "Contact us", "طلب خدمة": "Request a service",
  "أندر سكوب · الخبر، المملكة العربية السعودية": "Underscope · Al Khobar, Saudi Arabia",
  "نرى الصورة": "We see", "كاملة.": "the whole picture.", "من التخطيط إلى التسليم، نجمع إدارة المشاريع وتنفيذها تحت شريك واحد مسؤول.": "From planning to handover, we bring project management and delivery together under one accountable partner.",
  "اكتشف أندر سكوب": "Discover Underscope", "حلول متكاملة للمشاريع والأعمال": "Integrated solutions for projects and businesses",
  "تأسست عام ٢٠١٩": "Established in 2019", "عن أندر سكوب": "About Underscope",
  "رؤية واحدة.": "One vision.", "مسؤولية واحدة.": "One responsibility.",
  "انطلقت أندر سكوب عام 2019 من واقع الخبرة الميدانية لتجمع التخصصات والخدمات تحت مظلة واحدة، وتتولى إدارة المشروع من التخطيط حتى التسليم.": "Founded in 2019, Underscope brings together specialist expertise and services under one umbrella, managing projects from planning through handover.",
  "أندر سكوب شركة سعودية ذات مسؤولية محدودة، مقرها الرئيسي في مدينة الخبر. توحّد الخبرات والموارد لتقديم حلول متكاملة للقطاعين الحكومي والخاص وفق معايير الجودة والكفاءة والموثوقية.": "Underscope is a Saudi limited liability company headquartered in Al Khobar. It brings expertise and resources together to provide integrated solutions for the public and private sectors, guided by standards of quality, efficiency, and reliability.",
  "شركة ذات مسؤولية محدودة": "A limited liability company", "الخبر، المملكة العربية السعودية": "Al Khobar, Kingdom of Saudi Arabia",
  "كلمة المؤسسين: «في المشاريع الكبرى، لا يكمن التحدي في التنفيذ وحده، بل في إدارة التفاصيل وتكامل الجهات المسؤولة عنها». انطلقنا عام 2019 من واقع الخبرة الميدانية، حيث لمسنا التحديات الناتجة عن تعدد الجهات وتوزع المسؤوليات وما يصاحب ذلك من تأخير وتكاليف إضافية وتفاوت في الجودة. ومن هنا تأسست أندر سكوب لتجمع التخصصات والخدمات تحت مظلة واحدة وتتولى إدارة المشروع من التخطيط إلى التسليم. نؤمن بأن نجاح المشاريع يقوم على الثقة والالتزام وجودة التنفيذ، ونعمل على ترجمة هذه المبادئ إلى نتائج ملموسة في كل شراكة.": "A note from the founders: “In major projects, the challenge is not execution alone, but managing details and integrating the parties responsible for them.” Our field experience showed us the delays, additional costs, and inconsistent quality that can result when responsibilities are spread across multiple parties. Underscope was founded in 2019 to bring specialist expertise and services together under one umbrella and manage projects from planning through handover. We believe successful projects are built on trust, commitment, and quality execution, and we put these principles into practice in every partnership.",
  "مجالات العمل": "Our sectors", "أربعة قطاعات.": "Four sectors.", "منظومة واحدة.": "One integrated system.",
  "تنوع خبراتنا يتيح لنا فهم الصورة الأوسع، وربط التفاصيل التي تصنع نتيجة متماسكة.": "The breadth of our expertise helps us see the bigger picture and connect the details that create a coherent result.",
  "المقاولات وإدارة المشاريع الهندسية والتشطيبات": "Contracting, Engineering Project Management & Finishing",
  "نقدم حلولًا هندسية وتنفيذية متكاملة لإدارة المشاريع، من الدراسات والتصاميم إلى الأعمال الإنشائية والتشطيبات والتسليم.": "We provide integrated engineering and delivery solutions for project management, from studies and design through construction, finishing, and handover.",
  "التصميم المعماري والداخلي والتصميم ثلاثي الأبعاد": "Architectural, interior, and 3D design", "المقاولات العامة والأعمال الإنشائية": "General contracting and construction works",
  "أعمال البنية التحتية": "Infrastructure works", "التشطيبات الداخلية والخارجية": "Interior and exterior finishing",
  "تجهيز المنشآت التجارية والمكتبية والسكنية": "Commercial, office, and residential fit-outs", "إدارة الجودة وضمانها (QA/QC)": "Quality management and assurance (QA/QC)",
  "إدارة المؤتمرات والمعارض والفعاليات": "Conference, exhibition, and event management",
  "نتولى تخطيط وتنفيذ وإدارة الفعاليات من تطوير الفكرة والتصميم إلى التجهيز والإدارة التشغيلية.": "We plan, deliver, and manage events, from concept development and design through preparation and operations.",
  "التخطيط وإدارة الفعاليات": "Event planning and management", "تصميم وتنفيذ الأجنحة والمعارض": "Exhibition and booth design and delivery",
  "تجهيز المواقع والبنية التحتية": "Venue preparation and infrastructure", "أنظمة الصوت والإضاءة والتجهيزات التقنية": "Sound, lighting, and technical systems",
  "إدارة المراسم والحشود": "Protocol and crowd management", "الإدارة التشغيلية للمؤتمرات والمعارض": "Conference and exhibition operations",
  "الخدمات اللوجستية ودعم الأعمال والامتثال المؤسسي": "Logistics, Business Support & Corporate Compliance",
  "حلول لوجستية وإدارية تدعم العمليات اليومية للمؤسسات والمشاريع، وتسهّل إدارة الموارد والإجراءات التشغيلية والنظامية.": "Logistics and administrative solutions that support daily operations and simplify resource management and operational and regulatory procedures.",
  "إدارة سلاسل الإمداد والتوريد": "Supply chain and procurement management", "النقل والخدمات اللوجستية": "Transport and logistics",
  "الوقاية من المخالفات التجارية وتعزيز التزام المؤسسات والشركات": "Trade violation prevention and business compliance support",
  "إدارة الموارد البشرية للمؤسسات والشركات": "Human resources management", "الإدارة المالية للمؤسسات والشركات": "Financial management",
  "الحوكمة والامتثال المؤسسي": "Corporate governance and compliance", "متابعة الإجراءات الحكومية والمؤسسية": "Government and corporate procedures",
  "تطوير العلامات التجارية والاتصال المؤسسي": "Brand Development & Corporate Communications",
  "نساعد المنشآت على تطوير هويتها وتعزيز حضورها المؤسسي والتسويقي بحلول إبداعية واستراتيجيات اتصال تدعم نموها.": "We help organizations develop their identity and strengthen their corporate and market presence through creative solutions and communication strategies that support growth.",
  "تطوير الهويات البصرية والمؤسسية": "Visual and corporate identity development", "استراتيجيات التسويق والاتصال المؤسسي": "Marketing and corporate communications strategies",
  "إدارة السمعة والحضور التجاري": "Reputation and business presence management", "تخطيط وتنفيذ الحملات التسويقية المتكاملة": "Integrated marketing campaign planning and delivery",
  "ما نقدمه": "What we do", "من التخطيط": "From planning", "إلى التسليم.": "to handover.",
  "مراحل مترابطة تبدأ بفهم الاحتياج وتمتد إلى التنفيذ ومراقبة الجودة وتسليم المخرجات.": "Connected stages that begin with understanding the need and continue through delivery, quality oversight, and handover.",
  "التخطيط": "Planning", "فهم الاحتياج ورسم مسار واضح للعمل.": "Understand the need and map a clear path forward.",
  "التصميم والتجهيز": "Design and preparation", "تطوير الحلول وتجهيز متطلبات التنفيذ.": "Develop solutions and prepare delivery requirements.",
  "التنفيذ والإدارة": "Delivery and management", "تنسيق الأعمال ومتابعة التقدم والجودة.": "Coordinate work and track progress and quality.",
  "التسليم": "Handover", "استكمال الأعمال وتسليم المخرجات بوضوح.": "Complete the work and hand over clear deliverables.",
  "نخطط.": "Plan.", "تسليم المشروع وفق النطاق والمعايير المتفق عليها.": "Hand over the project according to the agreed scope and standards.",
  "رؤيتنا": "Our vision", "أن نقود": "To lead", "الحلول المتكاملة.": "integrated solutions.",
  "أن نكون من الشركات السعودية الرائدة في تقديم الحلول المتكاملة، وأن نمثل الشريك الموثوق للمشاريع الكبرى في مختلف القطاعات.": "To be among Saudi Arabia’s leading integrated-solutions companies and a trusted partner for major projects across sectors.",
  "رسالتنا": "Our mission", "ندير. ننجز.": "Manage. Deliver.",
  "تقديم حلول متكاملة تجمع بين التخطيط المدروس والتنفيذ المتقن والإدارة الفعالة، من خلال توحيد الخبرات والموارد لتحقيق قيمة مستدامة.": "Provide integrated solutions through considered planning, quality delivery, and effective management, bringing expertise and resources together to create lasting value.",
  "منهجية العمل": "How we work", "خطوات واضحة.": "Clear steps.", "ونتائج مدروسة.": "Considered results.",
  "لكل مشروع خصوصيته؛ ومنهجيتنا تمنح العمل إطارًا مرنًا ومتماسكًا ومفهومًا للجميع.": "Every project is different. Our methodology gives the work a flexible, cohesive framework everyone can understand.",
  "الفهم والتحليل": "Understanding and analysis", "دراسة احتياجات العميل ومتطلبات المشروع.": "Study client needs and project requirements.",
  "التخطيط والتصميم": "Planning and design", "إعداد الخطط والميزانيات والجداول الزمنية.": "Prepare plans, budgets, and schedules.",
  "التجهيز والتنسيق": "Preparation and coordination", "تنظيم الموارد والفرق والمتطلبات اللازمة.": "Organize the required resources, teams, and requirements.",
  "التنفيذ": "Delivery", "إدارة الأعمال والإشراف على مراحل المشروع.": "Manage the work and oversee project stages.",
  "ضبط الجودة": "Quality control", "مراجعة المخرجات والتحقق من مطابقتها للمواصفات.": "Review deliverables and verify they meet specifications.",
  "ضمان الجودة": "Quality assurance", "ما نؤمن به": "What we believe",
  "القيمة في": "Value is in", "طريقة العمل.": "how we work.",
  "مبادئ ثابتة توجه قراراتنا وتحافظ على ثقة شركائنا في كل مرحلة.": "Steady principles guide our decisions and sustain our partners’ confidence at every stage.",
  "الجودة والإتقان": "Quality and excellence", "الالتزام بمعايير الجودة في جميع مراحل العمل.": "Commitment to quality standards throughout every stage.",
  "الثقة والموثوقية": "Trust and reliability", "الشفافية والوفاء بالالتزامات والمواعيد.": "Transparency and honoring commitments and schedules.",
  "التكامل والكفاءة": "Integration and efficiency", "توحيد الجهود والخبرات لتحقيق أفضل النتائج.": "Bring efforts and expertise together for better results.",
  "الاحترافية والحوكمة": "Professionalism and governance", "وضوح الإجراءات والمسؤوليات.": "Clear procedures and responsibilities.",
  "التطوير المستمر": "Continuous development", "مواكبة تطورات السوق واحتياجات العملاء.": "Keep pace with market developments and client needs.",
  "لماذا أندر سكوب": "Why Underscope", "منظومة": "A system", "تعمل معًا.": "working as one.",
  "نجمع التخصصات والخدمات ضمن منظومة واحدة لتتكامل مراحل المشروع وتتضح المسؤوليات.": "We bring specialist expertise and services together so project stages connect and responsibilities stay clear.",
  "تكامل الخدمات تحت مظلة واحدة": "Integrated services under one umbrella", "وضوح المسؤوليات والمتابعة": "Clear responsibilities and follow-up",
  "كفاءة إدارة الموارد والتكاليف": "Efficient resource and cost management", "مسؤولية متكاملة من التخطيط إلى التسليم": "Accountability from planning through handover",
  "ضبط الجودة وفق المعايير": "Quality control to established standards", "سرعة الإنجاز وتنسيق الأعمال": "Timely delivery and coordinated work",
  "شراكات تصنع أثرًا": "Partnerships that make an impact",
  "نعتز بالجهات التي تشاركنا بناء مشاريع متكاملة ونتائج مستدامة.": "We value the organizations that partner with us to build integrated projects and lasting results.",
  "الثقة تُبنى بالشراكة": "Trust is built through partnership",
  "مساحة مخصصة لجهات النجاح التي ستشاركنا رحلة المشاريع القادمة.": "A place for the partners who will join us on future projects.",
  "تطلعاتنا المستقبلية": "Looking ahead", "المستقبل يبدأ": "The future begins", "بالرؤية.": "with vision.",
  "ينطلق عملنا من مقرنا الرئيسي في الخبر، حي البندرية، لإدارة مشاريعنا في المنطقة الشرقية، وهي نطاق تغطيتنا الحالي. ونتطلع إلى التوسع في مختلف مناطق المملكة العربية السعودية وتعزيز قدراتنا التشغيلية.": "We are based in Al Bandariyah, Al Khobar, and currently manage projects across the Eastern Province. We look forward to expanding across Saudi Arabia and strengthening our operational capabilities.",
  "الخبر · المنطقة الشرقية · المملكة العربية السعودية": "Al Khobar · Eastern Province · Kingdom of Saudi Arabia",
  "الحلول التقنية والتفاعلية للفعاليات: تطوير تجارب مبتكرة للزوار والمشاركين في المعارض والمؤتمرات.": "Interactive event technology: develop engaging experiences for exhibition and conference visitors and participants.",
  "باقات الدعم اللوجستي والامتثال السنوية: خدمات تشغيلية وإدارية مستمرة تدعم استقرار الأعمال.": "Annual logistics and compliance support packages: ongoing operational and administrative services that support business continuity.",
  "إدارة المرافق والتشغيل والصيانة: حلول متكاملة لإدارة المنشآت وتشغيلها وصيانتها.": "Facilities, operations, and maintenance management: integrated solutions for managing, operating, and maintaining facilities.",
  "لنتحدث عن مشروعك": "Let’s talk about your project", "مشروعك يبدأ": "Your project starts", "بمحادثة.": "with a conversation.",
  "شريك واحد. مسؤولية متكاملة.": "One partner. Integrated accountability.",
  "التواصل الأول": "Primary contact", "التواصل الثاني": "Additional contact",
  "الخبر، حي البندرية، المملكة العربية السعودية": "Al Bandariyah District, Al Khobar, Kingdom of Saudi Arabia",
  "جميع الحقوق محفوظة لأندر سكوب": "All rights reserved by Underscope", "مقرنا": "Our office",
  "اسم المنشأة": "Organization name", "الاسم التجاري": "Trade name", "الرقم الوطني الموحد": "Unified national number",
  "رقم السجل التجاري": "Commercial registration number", "نوع المنشأة": "Organization type", "النشاط التجاري": "Business activity",
  "المدينة": "City", "عدد الموظفين": "Number of employees", "العنوان الوطني": "National address",
  "البريد الإلكتروني": "Email address", "رقم التواصل": "Contact number", "الخدمة المطلوبة": "Requested service",
  "اسمك": "Contact person", "اسم المنشأة (اختياري)": "Organization name (optional)", "وسيلة التواصل المفضلة": "Preferred contact method",
  "اختر وسيلة التواصل": "Choose a contact method", "البريد الإلكتروني للتواصل": "Contact email", "رقم التواصل المفضل": "Preferred contact number",
  "نبذة عن المشروع": "Project description", "الهاتف": "Phone",
  "حدّثنا عن مشروعك": "Tell us about your project",
  "اختر الخدمة، واكتب نبذة عن مشروعك وطريقة التواصل المناسبة لك.": "Choose a service, tell us about your project, and select how you’d like us to contact you.",
  "تفاصيل إضافية": "Additional details", "اختر الخدمة": "Choose a service",
  "يرجى مراجعة الحقول المحددة وإكمال البيانات المطلوبة.": "Please review the highlighted fields and complete the required information.",
  "وصل طلبك بنجاح. سيتواصل معك فريق أندر سكوب لمتابعة التفاصيل.": "Your request was received. The Underscope team will contact you to discuss the details.",
  "تعذر إرسال الطلب الآن. حاول مرة أخرى.": "We couldn’t send your request. Please try again.",
  "السجل التجاري:": "Commercial registration:",
  "خدمة أخرى": "Other service",
  "الوقاية من المخالفات التجارية والامتثال": "Trade compliance and violation prevention", "الإدارة المالية": "Financial management",
  "الإجراءات الحكومية والمؤسسية": "Government and corporate procedures",
  "إرسال طلب الخدمة": "Submit service request", "تُحفظ بيانات الطلب في صندوق خاص داخل الموقع. ويقتصر تنبيه البريد على رقم الطلب ورابط لوحة الإدارة.": "Request details are stored in a private inbox on this website. Email notifications contain only the request number and an admin dashboard link.",
};

function localizeText(value: string, language: Language) {
  return language === "en"
    ? (englishText[value] ?? value).replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    : value;
}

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

function Field({ label, name, type = "text", required = true, wide = false, options, placeholder, maxLength, min, max, inputMode, error, language }: {
  label: string; name: keyof ServiceRequestInput & string; type?: string; required?: boolean; wide?: boolean;
  options?: string[]; placeholder?: string; maxLength?: number; min?: number; max?: number; inputMode?: "numeric" | "email" | "tel" | "text"; error?: string; language: Language;
}) {
  const text = (value: string) => localizeText(value, language);
  const id = `us-request-${name}`;
  return <div className={`us-field${wide ? " wide" : ""}`}>
    <label htmlFor={id}>{text(label)}{required && <span aria-hidden="true"> *</span>}</label>
    {options ? <select id={id} name={name} required={required} defaultValue="" aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}><option value="" disabled>{text(name === "preferredContact" ? "اختر وسيلة التواصل" : "اختر الخدمة")}</option>{options.map((option) => <option key={option} value={option}>{text(option)}</option>)}{name === "requestedService" && !options.includes("خدمة أخرى") && <option value="خدمة أخرى">{text("خدمة أخرى")}</option>}</select> :
      type === "textarea" ? <textarea id={id} name={name} required={required} maxLength={maxLength} placeholder={placeholder} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} /> :
        <input id={id} name={name} type={type} required={required} maxLength={maxLength} min={min} max={max} inputMode={inputMode} placeholder={placeholder} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} />}
    {error && <span className="us-field-error" id={`${id}-error`}>{error}</span>}
  </div>;
}

function ServiceRequestForm({ content, onSubmit, language }: { content: UnderScopeContent; onSubmit: (input: ServiceRequestInput) => Promise<void>; language: Language }) {
  const text = (value: string) => localizeText(value, language);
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
      parsed.error.issues.forEach((issue) => { if (issue.path[0]) errors[String(issue.path[0])] = language === "en" ? "Please check this field." : issue.message; });
      setFieldErrors(errors);
      setFeedback({ kind: "error", message: text("يرجى مراجعة الحقول المحددة وإكمال البيانات المطلوبة.") });
      return;
    }
    setFieldErrors({});
    setBusy(true);
    setFeedback(null);
    try {
      await onSubmit(parsed.data);
      form.reset();
      setFeedback({ kind: "success", message: text("وصل طلبك بنجاح. سيتواصل معك فريق أندر سكوب لمتابعة التفاصيل.") });
    } catch (cause) {
      setFeedback({ kind: "error", message: language === "en" ? "We couldn’t send your request. Please try again." : cause instanceof Error ? cause.message : "تعذر إرسال الطلب الآن. حاول مرة أخرى." });
    } finally { setBusy(false); }
  }
  return <form className="us-request-form" onSubmit={(event) => void submit(event)} noValidate>
    <div className="us-form-grid">
      <Field language={language} name="contactName" label="اسمك" maxLength={160} error={fieldErrors.contactName} />
      <Field language={language} name="companyName" label="اسم المنشأة" maxLength={160} error={fieldErrors.companyName} />
      <Field language={language} name="tradeName" label="الاسم التجاري" maxLength={160} error={fieldErrors.tradeName} />
      <Field language={language} name="unifiedNationalNumber" label="الرقم الوطني الموحد" maxLength={10} inputMode="numeric" error={fieldErrors.unifiedNationalNumber} />
      <Field language={language} name="commercialRegisterNumber" label="رقم السجل التجاري" maxLength={20} inputMode="numeric" error={fieldErrors.commercialRegisterNumber} />
      <Field language={language} name="entityType" label="نوع المنشأة" maxLength={100} placeholder={language === "en" ? "Example: company or establishment" : "مثال: شركة أو مؤسسة"} error={fieldErrors.entityType} />
      <Field language={language} name="businessActivity" label="النشاط التجاري" maxLength={240} error={fieldErrors.businessActivity} />
      <Field language={language} name="city" label="المدينة" maxLength={100} error={fieldErrors.city} />
      <Field language={language} name="nationalAddress" label="العنوان الوطني" maxLength={300} error={fieldErrors.nationalAddress} />
      <Field language={language} name="employeeCount" label="عدد الموظفين" type="number" min={0} max={100000} inputMode="numeric" error={fieldErrors.employeeCount} />
      <Field language={language} name="email" label="البريد الإلكتروني" type="email" maxLength={254} inputMode="email" error={fieldErrors.email} />
      <Field language={language} name="phone" label="رقم التواصل" type="tel" maxLength={30} inputMode="tel" error={fieldErrors.phone} />
      <Field language={language} name="requestedService" label="الخدمة المطلوبة" options={content.serviceRequest.serviceOptions} wide error={fieldErrors.requestedService} />
      <Field language={language} name="serviceDetails" label="نبذة عن المشروع" type="textarea" maxLength={1200} wide placeholder={language === "en" ? "Tell us what you need help with." : "عرّفنا باحتياج المشروع وأي تفاصيل تساعدنا على فهمه."} error={fieldErrors.serviceDetails} />
      <div className="us-field wide" aria-hidden="true" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)" }}>
        <label htmlFor="us-website">Website</label><input id="us-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
    </div>
    <p className="us-request-privacy"><ShieldCheck aria-hidden="true" />{text(content.serviceRequest.privacyNote)}</p>
    <button className="us-form-submit" type="submit" disabled={busy}>{busy ? (language === "en" ? "Sending request..." : "جارٍ إرسال الطلب...") : text(content.serviceRequest.submitLabel)}{language === "ar" ? <ArrowLeft aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}</button>
    {feedback && <p className={`us-form-status ${feedback.kind}`} role={feedback.kind === "error" ? "alert" : "status"}>{feedback.message}</p>}
  </form>;
}

export function UnderScopeSite({ content, loading = false, error, onRetry, onSubmitRequest }: Props) {
  const [language, setLanguage] = useState<Language>("ar");
  const [menuOpen, setMenuOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const t = copy[language];
  const rtl = language === "ar";
  const Arrow = rtl ? ArrowLeft : ArrowRight;
  const DiagonalArrow = rtl ? ArrowUpLeft : ArrowUpRight;
  const MissionIcon = rtl ? MoveUpLeft : MoveUpRight;
  const closeMenu = () => setMenuOpen(false);
  const translate = (value: string) => localizeText(value, language);

  useEffect(() => {
    const description = document.querySelector('meta[name="description"]');
    const ogTitle = document.querySelector('meta[property="og:title"]');
    const ogDescription = document.querySelector('meta[property="og:description"]');
    const ogLocale = document.querySelector('meta[property="og:locale"]');
    const ogSiteName = document.querySelector('meta[property="og:site_name"]');
    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    const twitterDescription = document.querySelector('meta[name="twitter:description"]');
    document.title = t.title;
    document.documentElement.lang = language;
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    if (description) description.setAttribute("content", t.description);
    if (ogTitle) ogTitle.setAttribute("content", t.title);
    if (ogDescription) ogDescription.setAttribute("content", t.socialDescription);
    if (ogLocale) ogLocale.setAttribute("content", rtl ? "ar_SA" : "en_US");
    if (ogSiteName) ogSiteName.setAttribute("content", rtl ? "أندر سكوب" : "Underscope");
    if (twitterTitle) twitterTitle.setAttribute("content", t.title);
    if (twitterDescription) twitterDescription.setAttribute("content", t.socialDescription);
  }, [language, rtl, t]);

  if (loading && !content) return <main className="us-site-skeleton" lang={language} dir={rtl ? "rtl" : "ltr"} aria-label={language === "en" ? "Loading website" : "جارٍ تحميل الموقع"}><span /><span /><span /><span /><span /></main>;
  if (!content) return <main className="us-site-error" dir={rtl ? "rtl" : "ltr"} lang={language}><h1>{language === "en" ? "Unable to load website content" : "تعذر تحميل محتوى الموقع"}</h1><p>{error || (language === "en" ? "An unexpected error occurred." : "حدث خطأ غير متوقع.")}</p><button type="button" onClick={onRetry}>{language === "en" ? "Try again" : "إعادة المحاولة"}</button></main>;
  const c = content;
  const shownPartners = [...c.partners.items].filter((partner) => partner.isVisible).sort((a, b) => a.sortOrder - b.sortOrder);
  return <main className="underscope-site" dir={rtl ? "rtl" : "ltr"} lang={language}>
    <header className="us-header"><div className="us-header-inner">
      <a href="#home" aria-label={t.brandHome} className="us-brand"><img src={c.brand.logoUrl} alt={t.logo} /></a>
      <nav id="underscope-navigation" className={`us-nav ${menuOpen ? "is-open" : ""}`} aria-label={t.navLabel}>
        <a href="#story" onClick={closeMenu}>{translate(c.navigation.about)}</a>
        <a href="#sectors" onClick={closeMenu}>{translate(c.navigation.sectors)}</a>
        <a href="#service-request" onClick={() => { setRequestOpen(true); closeMenu(); }}>{translate(c.serviceRequest.sectionLabel)}</a>
        <a href="#method" onClick={closeMenu}>{translate(c.navigation.methodology)}</a>
        <a href="#values" onClick={closeMenu}>{translate(c.navigation.values)}</a>
        <a href="#partners" onClick={closeMenu}>{translate(c.navigation.partners)}</a>
        <a href="#contact" className="us-nav-contact" onClick={closeMenu}>{translate(c.navigation.contact)}<Arrow aria-hidden="true" /></a>
      </nav>
      <div className="us-header-actions">
        <button className="us-language-button" type="button" lang={rtl ? "en" : "ar"} aria-label={rtl ? "التبديل إلى الإنجليزية" : "Switch language to Arabic"} onClick={() => { setLanguage(rtl ? "en" : "ar"); closeMenu(); }}>{t.switch}</button>
        <button className="us-menu-button" type="button" aria-label={menuOpen ? t.closeMenu : t.openMenu} aria-expanded={menuOpen} aria-controls="underscope-navigation" onClick={() => setMenuOpen((open) => !open)}>{menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}</button>
      </div>
    </div></header>

    <section id="home" className="us-hero">
      <img className="us-hero-image" src={c.brand.heroImageUrl} alt="" aria-hidden="true" /><div className="us-hero-shade" aria-hidden="true" /><div className="us-hero-grid" aria-hidden="true" />
      <div className="us-hero-content us-reveal"><div className="us-eyebrow us-eyebrow-light"><span />{translate(c.hero.eyebrow)}</div>
        <h1>{translate(c.hero.headline[0])}<br /><em>{translate(c.hero.headline[1])}</em></h1><p>{translate(c.hero.description)}</p>
        <a href="#story" className="us-hero-link">{translate(c.hero.actionLabel)}<Arrow aria-hidden="true" /></a></div>
      <div className="us-hero-foot"><span>{translate(c.hero.bottomNote)}</span><span className="us-hero-index">{translate(c.hero.foundedLabel)}</span></div><div className="us-hero-mark" aria-hidden="true"><Telescope /></div>
    </section>

    <SiteSections layout={c.layout}>
    <section id="story" className="us-story us-section"><div className="us-section-kicker"><span>01</span>{translate(c.profile.sectionLabel)}</div>
      <div className="us-story-layout"><h2>{translate(c.profile.title[0])}<br /><span>{translate(c.profile.title[1])}</span></h2><div className="us-story-copy"><p className="us-lead">{translate(c.profile.lead)}</p><p>{translate(c.profile.description)}</p><p>{translate(c.profile.founderStatement)}</p>
        <div className="us-origin"><span className="us-origin-rule" />{translate(c.profile.legalForm)} · {translate(c.profile.headquarters)}<b>{c.profile.foundedYear}</b></div></div></div>
    </section>

    <section id="sectors" className="us-sectors us-section"><div className="us-sectors-head"><div><div className="us-section-kicker us-kicker-light"><span>02</span>{translate(c.sectorsSection.sectionLabel)}</div><h2>{translate(c.sectorsSection.title[0])}<br /><i>{translate(c.sectorsSection.title[1])}</i></h2></div><p>{translate(c.sectorsSection.description)}</p></div>
      <div className="us-sector-list">{c.sectors.map((sector) => { const Icon = sectorIcons[sector.icon]; return <article id={sector.id === "logistics" ? "logistics" : undefined} className="us-sector-row" key={sector.id}><span className="us-sector-number">{translate(sector.number)}</span><div className="us-sector-icon"><Icon aria-hidden="true" /></div><div className="us-sector-text"><h3>{translate(sector.title)}</h3><p>{translate(sector.description)}</p><ul className="us-sector-services">{sector.services.map((service, index) => <li key={`${sector.id}-${index}`}>{translate(service)}</li>)}</ul>{sector.id === "logistics" && <details id="service-request" className="us-logistics-request" open={requestOpen} onToggle={(event) => setRequestOpen(event.currentTarget.open)}><summary className="us-logistics-cta">{translate(c.serviceRequest.sectionLabel)}<Arrow aria-hidden="true" /></summary><div className="us-logistics-request-body"><div className="us-request-intro"><h4>{translate(c.serviceRequest.title)}</h4><p>{translate(c.serviceRequest.description)}</p></div><ServiceRequestForm content={c} onSubmit={onSubmitRequest} language={language} /></div></details>}</div><DiagonalArrow className="us-sector-arrow" aria-hidden="true" /></article>; })}</div>
    </section>

    <section id="services" className="us-services us-section"><div className="us-service-intro"><div className="us-section-kicker"><span>04</span>{translate(c.serviceProcess.sectionLabel)}</div><h2>{translate(c.serviceProcess.title[0])}<br /><span>{translate(c.serviceProcess.title[1])}</span></h2><p>{translate(c.serviceProcess.description)}</p></div>
      <div className="us-service-stack">{c.serviceProcess.steps.map((step, index) => { const Icon = processIcons[index % processIcons.length]; return <article className="us-service-item" key={step.id}><span className="us-service-icon"><Icon aria-hidden="true" /></span><div><h3>{translate(step.title)}</h3><p>{translate(step.description)}</p></div><span className="us-service-plus" aria-hidden="true">＋</span></article>; })}</div>
    </section>

    <section id="purpose" className="us-purpose us-section"><div className="us-purpose-ornament" aria-hidden="true"><span /><span /><span /></div>
      <div className="us-purpose-column"><div className="us-section-kicker"><span>05</span>{translate(c.purpose.vision.sectionLabel)}</div><Target className="us-purpose-icon" aria-hidden="true" /><h2>{translate(c.purpose.vision.title[0])}<br /><i>{translate(c.purpose.vision.title[1])}</i></h2><p>{translate(c.purpose.vision.description)}</p></div>
      <div className="us-purpose-divider" aria-hidden="true" />
      <div className="us-purpose-column us-mission"><div className="us-section-kicker"><span>06</span>{translate(c.purpose.mission.sectionLabel)}</div><MissionIcon className="us-purpose-icon" aria-hidden="true" /><h2>{translate(c.purpose.mission.title[0])}<br /><i>{translate(c.purpose.mission.title[1])}</i></h2><p>{translate(c.purpose.mission.description)}</p></div>
    </section>

    <section id="method" className="us-method us-section"><div className="us-method-header"><div><div className="us-section-kicker"><span>06</span>{translate(c.methodology.sectionLabel)}</div><h2>{translate(c.methodology.title[0])}<br /><i>{translate(c.methodology.title[1])}</i></h2></div><p>{translate(c.methodology.description)}</p></div>
      <div className="us-method-grid">{c.methodology.steps.map((step,index)=><article className="us-stage" key={`${step.number}-${step.title}`}><div className="us-stage-top"><span>{rtl ? step.number : step.number.replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))}</span><span className="us-stage-line" /></div><h3>{translate(step.title)}</h3><p>{translate(step.description)}</p>{index===c.methodology.steps.length-1&&<Check className="us-stage-check" aria-hidden="true" />}</article>)}</div>
    </section>

    <section id="values" className="us-values us-section"><div className="us-values-copy"><div className="us-section-kicker us-kicker-light"><span>07</span>{translate(c.values.sectionLabel)}</div><h2>{translate(c.values.title[0])}<br /><i>{translate(c.values.title[1])}</i></h2><p>{translate(c.values.description)}</p></div><div className="us-values-pattern" aria-hidden="true">{Array.from({length:12},(_,index)=><Telescope key={index}/>)}</div>
      <div className="us-values-list">{c.values.items.map((item,index)=><div className="us-value" key={item.id}><span>{rtl ? `٠${index+1}` : `0${index+1}`}</span><b>{translate(item.title)}</b><span className="us-value-detail">{translate(item.description)}</span><span className="us-value-mark" aria-hidden="true">—</span></div>)}</div>
    </section>

    <section id="advantages" className="us-advantages us-section"><div className="us-adv-heading"><div className="us-section-kicker"><span>08</span>{translate(c.advantages.sectionLabel)}</div><h2>{translate(c.advantages.title[0])}<br /><i>{translate(c.advantages.title[1])}</i></h2></div><div className="us-adv-content"><p className="us-lead">{translate(c.advantages.lead)}</p><ul>{c.advantages.items.map((item)=><li key={item}><ShieldCheck aria-hidden="true" /><span>{translate(item)}</span></li>)}</ul></div></section>

    <section id="partners" className="us-partners"><div className="us-partners-head"><div><div className="us-section-kicker"><span>09</span>{translate(c.partners.sectionLabel)}</div><h2>{translate(c.partners.title)}</h2></div><p>{translate(c.partners.description)}</p></div>
      <div className="us-partner-field">{shownPartners.length ? shownPartners.map((partner)=><a className="us-partner-node" href={partner.websiteUrl || undefined} target={partner.websiteUrl ? "_blank" : undefined} rel={partner.websiteUrl ? "noreferrer" : undefined} key={partner.id} aria-label={partner.name}>{partner.logoUrl ? <img src={partner.logoUrl} alt={partner.name} /> : <span>{partner.name}</span>}</a>) : <div className="us-partner-empty"><div><b>{translate("الثقة تُبنى بالشراكة")}</b><p>{translate("مساحة مخصصة لجهات النجاح التي ستشاركنا رحلة المشاريع القادمة.")}</p></div></div>}</div>
    </section>

    <section id="future" className="us-future us-section"><div className="us-future-top"><span className="us-future-label">{translate(c.future.sectionLabel)}</span><div className="us-future-glyph"><Telescope aria-hidden="true" /></div></div><div className="us-future-body"><h2>{translate(c.future.title[0])}<br /><i>{translate(c.future.title[1])}</i></h2><div><p>{translate(c.future.description)}</p><ul>{c.future.ambitions.map(item=><li key={item}><span />{translate(item)}</li>)}</ul></div></div><span className="us-future-location">{translate(c.future.location)}</span></section>
    </SiteSections>

    <footer id="contact" className="us-footer"><div className="us-footer-main"><div className="us-footer-brand"><img src={c.brand.logoUrl} alt={t.logo} /><p>{translate(c.contact.tagline)}</p></div><div className="us-footer-contact"><div className="us-section-kicker us-kicker-light"><span>11</span>{translate(c.contact.sectionLabel)}</div><h2>{translate(c.contact.title[0])}<br /><i>{translate(c.contact.title[1])}</i></h2><div className="us-footer-links">{c.contact.phoneNumbers.map((phone)=><div className="us-footer-contact-row" key={phone.id}><a href={`tel:${phone.number}`} dir="ltr" aria-label={`${translate("اتصل على")} ${phone.number}`}><Phone aria-hidden="true" />{phone.number}</a>{phone.whatsapp&&<a className="us-whatsapp-link" href={`https://wa.me/${phone.number.replace(/\D/g,"")}`} target="_blank" rel="noopener noreferrer" aria-label={`${translate("تواصل عبر واتساب على")} ${phone.number}`}><WhatsAppMark /></a>}</div>)}</div><p className="us-footer-legal">{translate("السجل التجاري:")} {c.contact.commercialRegister}</p></div>
      <div className="us-footer-location"><span className="us-location-icon"><MapPin aria-hidden="true" /></span><span>{translate("مقرنا")}</span><strong>{translate(c.contact.address)}</strong><a href={c.contact.websiteUrl} target="_blank" rel="noreferrer" aria-label={t.websiteLabel}>{c.contact.websiteUrl.replace(/^https?:\/\//,"")}<Arrow aria-hidden="true" /></a></div></div>
      <div className="us-footer-bottom"><span>© {new Date().getFullYear()} {translate(c.contact.copyright)}</span><a href="#home">{t.backToTop} <DiagonalArrow aria-hidden="true" /></a><span>{t.footerMotto}</span></div>
    </footer>
  </main>;
}
