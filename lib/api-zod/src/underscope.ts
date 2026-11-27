import * as z from "zod";

const shortText = z.string().trim().max(240);
const paragraph = z.string().trim().max(1600);
const publicLink = z.string().trim().max(1000).refine(
  (value) => value === "" || /^https?:\/\/[^\s]+$/i.test(value) || /^\/(?!\/)[^\s]*$/.test(value),
  "استخدم رابطًا يبدأ بـ https:// أو مسارًا داخل الموقع",
);
export const underScopeSectionIds = ["story", "sectors", "services", "purpose", "method", "values", "advantages", "partners", "future"] as const;
const defaultLayout = underScopeSectionIds.map((id, sortOrder) => ({ id, sortOrder, isVisible: true }));

const serviceSchema = z.object({
  id: z.string().trim().min(1).max(80),
  title: shortText,
  description: paragraph,
});

const sectorSchema = z.object({
  id: z.string().trim().min(1).max(80),
  number: shortText,
  title: shortText,
  description: paragraph,
  services: z.array(shortText).max(30),
  icon: z.enum(["HardHat", "Sparkles", "Truck", "Network"]),
});

const stepSchema = z.object({
  number: shortText,
  title: shortText,
  description: paragraph,
});

export const underScopeContentSchema = z.object({
  brand: z.object({
    logoUrl: publicLink,
    heroImageUrl: publicLink,
  }),
  layout: z.array(z.object({
    id: z.enum(underScopeSectionIds),
    sortOrder: z.number().int().min(0).max(1000),
    isVisible: z.boolean(),
  })).length(underScopeSectionIds.length).refine(
    (items) => new Set(items.map((item) => item.id)).size === underScopeSectionIds.length,
    "كل قسم يجب أن يظهر مرة واحدة في قائمة الأقسام",
  ).default(defaultLayout),
  navigation: z.object({
    about: shortText,
    sectors: shortText,
    methodology: shortText,
    values: shortText,
    partners: shortText,
    contact: shortText,
  }),
  hero: z.object({
    eyebrow: shortText,
    headline: z.array(shortText).length(2),
    description: paragraph,
    actionLabel: shortText,
    bottomNote: shortText,
    foundedLabel: shortText,
  }),
  profile: z.object({
    sectionLabel: shortText,
    title: z.array(shortText).length(2),
    lead: paragraph,
    description: paragraph,
    legalForm: shortText,
    foundedYear: shortText,
    headquarters: shortText,
    founderStatement: paragraph,
  }),
  sectorsSection: z.object({
    sectionLabel: shortText,
    title: z.array(shortText).length(2),
    description: paragraph,
  }),
  sectors: z.array(sectorSchema).max(12),
  serviceProcess: z.object({
    sectionLabel: shortText,
    title: z.array(shortText).length(2),
    description: paragraph,
    steps: z.array(serviceSchema).max(12),
  }),
  purpose: z.object({
    vision: z.object({
      sectionLabel: shortText,
      title: z.array(shortText).length(2),
      description: paragraph,
    }),
    mission: z.object({
      sectionLabel: shortText,
      title: z.array(shortText).length(2),
      description: paragraph,
    }),
  }),
  methodology: z.object({
    sectionLabel: shortText,
    title: z.array(shortText).length(2),
    description: paragraph,
    steps: z.array(stepSchema).max(12),
  }),
  values: z.object({
    sectionLabel: shortText,
    title: z.array(shortText).length(2),
    description: paragraph,
    items: z.array(serviceSchema).max(20),
  }),
  advantages: z.object({
    sectionLabel: shortText,
    title: z.array(shortText).length(2),
    lead: paragraph,
    items: z.array(shortText).max(20),
  }),
  partners: z.object({
    sectionLabel: shortText,
    title: shortText,
    description: paragraph,
    items: z.array(z.object({
      id: z.string().trim().min(1).max(80),
      name: shortText,
      logoUrl: publicLink,
      websiteUrl: publicLink,
      isVisible: z.boolean(),
      sortOrder: z.number().int().min(0).max(10000),
    })).max(100),
  }),
  future: z.object({
    sectionLabel: shortText,
    title: z.array(shortText).length(2),
    description: paragraph,
    location: shortText,
    ambitions: z.array(shortText).max(20),
  }),
  contact: z.object({
    sectionLabel: shortText,
    title: z.array(shortText).length(2),
    tagline: shortText,
    phoneNumbers: z.array(z.object({
      id: z.string().trim().min(1).max(80),
      number: z.string().trim().max(30),
      label: shortText,
      whatsapp: z.boolean(),
    })).max(10),
    address: paragraph,
    websiteUrl: publicLink,
    commercialRegister: z.string().trim().max(40),
    copyright: shortText,
  }),
  serviceRequest: z.object({
    sectionLabel: shortText,
    title: shortText,
    description: paragraph,
    serviceOptions: z.array(shortText).max(50),
    submitLabel: shortText,
    privacyNote: paragraph,
  }),
});

export type UnderScopeContent = z.infer<typeof underScopeContentSchema>;

export const serviceRequestInputSchema = z.object({
  contactName: z.string().trim().min(2).max(160),
  companyName: z.string().trim().max(160).optional(),
  tradeName: z.string().trim().max(160).optional(),
  unifiedNationalNumber: z.string().trim().regex(/^\d{10}$/, "أدخل الرقم الوطني الموحد المكوّن من 10 أرقام").optional(),
  commercialRegisterNumber: z.string().trim().regex(/^\d{5,20}$/, "أدخل رقم سجل تجاري صحيحًا").optional(),
  entityType: z.string().trim().max(100).optional(),
  businessActivity: z.string().trim().max(240).optional(),
  city: z.string().trim().max(100).optional(),
  nationalAddress: z.string().trim().max(300).optional(),
  employeeCount: z.preprocess(
    (value) => typeof value === "string" && value.trim() === "" ? undefined : value,
    z.coerce.number().int().min(0).max(100000).optional(),
  ).optional(),
  email: z.string().trim().email().max(254).optional(),
  phone: z.string().trim()
    .regex(/^\+?[\d\s().-]+$/, "أدخل رقم تواصل صحيحًا")
    .refine((value) => {
      const digits = value.replace(/\D/g, "").length;
      return digits >= 7 && digits <= 15;
    }, "أدخل رقم تواصل من 7 إلى 15 رقمًا").optional(),
  preferredContact: z.enum(["email", "phone"]),
  contactValue: z.string().trim().min(3).max(254),
  requestedService: z.string().trim().min(2).max(160),
  serviceDetails: z.string().trim().min(2).max(1200),
  website: z.string().max(200).optional().default(""),
}).superRefine((input, context) => {
  if (input.companyName && input.companyName.length < 2) {
    context.addIssue({ code: "custom", path: ["companyName"], message: "أدخل اسم المنشأة بشكل صحيح" });
  }
  if (input.preferredContact === "email" && !z.string().email().safeParse(input.contactValue).success) {
    context.addIssue({ code: "custom", path: ["contactValue"], message: "أدخل بريدًا إلكترونيًا صحيحًا" });
  }
  if (input.preferredContact === "phone") {
    const phone = input.contactValue;
    const digits = phone.replace(/\D/g, "").length;
    if (!/^\+?[\d\s().-]+$/.test(phone) || digits < 7 || digits > 15) {
      context.addIssue({ code: "custom", path: ["contactValue"], message: "أدخل رقم تواصل من 7 إلى 15 رقمًا" });
    }
  }
  if (input.requestedService === "خدمة أخرى" && input.serviceDetails.trim().length < 2) {
    context.addIssue({ code: "custom", path: ["serviceDetails"], message: "اكتب الخدمة الأخرى المطلوبة" });
  }
});

export type ServiceRequestInput = z.infer<typeof serviceRequestInputSchema>;

export const serviceRequestStatusSchema = z.enum(["new", "in_progress", "closed"]);
export type ServiceRequestStatus = z.infer<typeof serviceRequestStatusSchema>;

export const serviceRequestNotificationStatusSchema = z.enum(["pending", "sent", "failed"]);
export type ServiceRequestNotificationStatus = z.infer<typeof serviceRequestNotificationStatusSchema>;

export type ServiceRequestRecord = Omit<ServiceRequestInput, "website"> & {
  id: number;
  contactName: string | null;
  preferredContact: "email" | "phone" | null;
  contactValue: string | null;
  companyName: string | null;
  tradeName: string | null;
  unifiedNationalNumber: string | null;
  commercialRegisterNumber: string | null;
  entityType: string | null;
  businessActivity: string | null;
  city: string | null;
  nationalAddress: string | null;
  employeeCount: number | null;
  email: string | null;
  phone: string | null;
  status: ServiceRequestStatus;
  notificationStatus: ServiceRequestNotificationStatus;
  notificationError: string | null;
  createdAt: string;
  updatedAt: string;
};

export const serviceRequestSettingsSchema = z.object({
  notificationEmail: z.string().trim().email().max(254).or(z.literal("")),
  fromEmail: z.string().trim().email().max(254).or(z.literal("")),
  siteUrl: z.string().trim().url().max(1000).refine((value) => /^https?:\/\//i.test(value)).or(z.literal("")).default(""),
});

export type ServiceRequestSettings = z.infer<typeof serviceRequestSettingsSchema>;

export const DEFAULT_UNDERSCOPE_CONTENT: UnderScopeContent = {
  layout: defaultLayout,
  brand: {
    logoUrl: "/underscope-logo.jpg",
    heroImageUrl: "/underscope-hero.jpg",
  },
  navigation: {
    about: "من نحن",
    sectors: "قطاعاتنا",
    methodology: "منهجيتنا",
    values: "قيمنا",
    partners: "شركاء النجاح",
    contact: "تواصل معنا",
  },
  hero: {
    eyebrow: "أندر سكوب · الخبر، المملكة العربية السعودية",
    headline: ["نرى الصورة", "كاملة."],
    description: "من التخطيط إلى التسليم، نجمع إدارة المشاريع وتنفيذها تحت شريك واحد مسؤول.",
    actionLabel: "اكتشف أندر سكوب",
    bottomNote: "حلول متكاملة للمشاريع والأعمال",
    foundedLabel: "تأسست عام ٢٠١٩",
  },
  profile: {
    sectionLabel: "عن أندر سكوب",
    title: ["رؤية واحدة.", "مسؤولية واحدة."],
    lead: "انطلقت أندر سكوب عام 2019 من واقع الخبرة الميدانية لتجمع التخصصات والخدمات تحت مظلة واحدة، وتتولى إدارة المشروع من التخطيط حتى التسليم.",
    description: "أندر سكوب شركة سعودية ذات مسؤولية محدودة، مقرها الرئيسي في مدينة الخبر. توحّد الخبرات والموارد لتقديم حلول متكاملة للقطاعين الحكومي والخاص وفق معايير الجودة والكفاءة والموثوقية.",
    legalForm: "شركة ذات مسؤولية محدودة",
    foundedYear: "2019",
    headquarters: "الخبر، المملكة العربية السعودية",
    founderStatement: "كلمة المؤسسين: «في المشاريع الكبرى، لا يكمن التحدي في التنفيذ وحده، بل في إدارة التفاصيل وتكامل الجهات المسؤولة عنها». انطلقنا عام 2019 من واقع الخبرة الميدانية، حيث لمسنا التحديات الناتجة عن تعدد الجهات وتوزع المسؤوليات وما يصاحب ذلك من تأخير وتكاليف إضافية وتفاوت في الجودة. ومن هنا تأسست أندر سكوب لتجمع التخصصات والخدمات تحت مظلة واحدة وتتولى إدارة المشروع من التخطيط إلى التسليم. نؤمن بأن نجاح المشاريع يقوم على الثقة والالتزام وجودة التنفيذ، ونعمل على ترجمة هذه المبادئ إلى نتائج ملموسة في كل شراكة.",
  },
  sectorsSection: {
    sectionLabel: "مجالات العمل",
    title: ["أربعة قطاعات.", "منظومة واحدة."],
    description: "تنوع خبراتنا يتيح لنا فهم الصورة الأوسع، وربط التفاصيل التي تصنع نتيجة متماسكة.",
  },
  sectors: [
    {
      id: "construction",
      number: "٠١",
      title: "المقاولات وإدارة المشاريع الهندسية والتشطيبات",
      description: "نقدم حلولًا هندسية وتنفيذية متكاملة لإدارة المشاريع، من الدراسات والتصاميم إلى الأعمال الإنشائية والتشطيبات والتسليم.",
      services: [
        "التصميم المعماري والداخلي والتصميم ثلاثي الأبعاد",
        "المقاولات العامة والأعمال الإنشائية",
        "أعمال البنية التحتية",
        "التشطيبات الداخلية والخارجية",
        "تجهيز المنشآت التجارية والمكتبية والسكنية",
        "إدارة الجودة وضمانها (QA/QC)",
      ],
      icon: "HardHat",
    },
    {
      id: "events",
      number: "٠٢",
      title: "إدارة المؤتمرات والمعارض والفعاليات",
      description: "نتولى تخطيط وتنفيذ وإدارة الفعاليات من تطوير الفكرة والتصميم إلى التجهيز والإدارة التشغيلية.",
      services: [
        "التخطيط وإدارة الفعاليات",
        "تصميم وتنفيذ الأجنحة والمعارض",
        "تجهيز المواقع والبنية التحتية",
        "أنظمة الصوت والإضاءة والتجهيزات التقنية",
        "إدارة المراسم والحشود",
        "الإدارة التشغيلية للمؤتمرات والمعارض",
      ],
      icon: "Sparkles",
    },
    {
      id: "logistics",
      number: "٠٣",
      title: "الخدمات اللوجستية ودعم الأعمال والامتثال المؤسسي",
      description: "حلول لوجستية وإدارية تدعم العمليات اليومية للمؤسسات والمشاريع، وتسهّل إدارة الموارد والإجراءات التشغيلية والنظامية.",
      services: [
        "إدارة سلاسل الإمداد والتوريد",
        "النقل والخدمات اللوجستية",
        "الوقاية من المخالفات التجارية وتعزيز التزام المؤسسات والشركات",
        "إدارة الموارد البشرية للمؤسسات والشركات",
        "الإدارة المالية للمؤسسات والشركات",
        "الحوكمة والامتثال المؤسسي",
        "متابعة الإجراءات الحكومية والمؤسسية",
      ],
      icon: "Truck",
    },
    {
      id: "branding",
      number: "٠٤",
      title: "تطوير العلامات التجارية والاتصال المؤسسي",
      description: "نساعد المنشآت على تطوير هويتها وتعزيز حضورها المؤسسي والتسويقي بحلول إبداعية واستراتيجيات اتصال تدعم نموها.",
      services: [
        "تطوير الهويات البصرية والمؤسسية",
        "استراتيجيات التسويق والاتصال المؤسسي",
        "إدارة السمعة والحضور التجاري",
        "تخطيط وتنفيذ الحملات التسويقية المتكاملة",
      ],
      icon: "Network",
    },
  ],
  serviceProcess: {
    sectionLabel: "ما نقدمه",
    title: ["من التخطيط", "إلى التسليم."],
    description: "مراحل مترابطة تبدأ بفهم الاحتياج وتمتد إلى التنفيذ ومراقبة الجودة وتسليم المخرجات.",
    steps: [
      { id: "planning", title: "التخطيط", description: "فهم الاحتياج ورسم مسار واضح للعمل." },
      { id: "design", title: "التصميم والتجهيز", description: "تطوير الحلول وتجهيز متطلبات التنفيذ." },
      { id: "execution", title: "التنفيذ والإدارة", description: "تنسيق الأعمال ومتابعة التقدم والجودة." },
      { id: "delivery", title: "التسليم", description: "استكمال الأعمال وتسليم المخرجات بوضوح." },
    ],
  },
  purpose: {
    vision: {
      sectionLabel: "رؤيتنا",
      title: ["أن نقود", "الحلول المتكاملة."],
      description: "أن نكون من الشركات السعودية الرائدة في تقديم الحلول المتكاملة، وأن نمثل الشريك الموثوق للمشاريع الكبرى في مختلف القطاعات.",
    },
    mission: {
      sectionLabel: "رسالتنا",
      title: ["نخطط.", "ندير. ننجز."],
      description: "تقديم حلول متكاملة تجمع بين التخطيط المدروس والتنفيذ المتقن والإدارة الفعالة، من خلال توحيد الخبرات والموارد لتحقيق قيمة مستدامة.",
    },
  },
  methodology: {
    sectionLabel: "منهجية العمل",
    title: ["خطوات واضحة.", "ونتائج مدروسة."],
    description: "لكل مشروع خصوصيته؛ ومنهجيتنا تمنح العمل إطارًا مرنًا ومتماسكًا ومفهومًا للجميع.",
    steps: [
      { number: "١", title: "الفهم والتحليل", description: "دراسة احتياجات العميل ومتطلبات المشروع." },
      { number: "٢", title: "التخطيط والتصميم", description: "إعداد الخطط والميزانيات والجداول الزمنية." },
      { number: "٣", title: "التجهيز والتنسيق", description: "تنظيم الموارد والفرق والمتطلبات اللازمة." },
      { number: "٤", title: "التنفيذ", description: "إدارة الأعمال والإشراف على مراحل المشروع." },
      { number: "٥", title: "ضبط الجودة", description: "مراجعة المخرجات والتحقق من مطابقتها للمواصفات." },
      { number: "٦", title: "التسليم", description: "تسليم المشروع وفق النطاق والمعايير المتفق عليها." },
    ],
  },
  values: {
    sectionLabel: "ما نؤمن به",
    title: ["القيمة في", "طريقة العمل."],
    description: "مبادئ ثابتة توجه قراراتنا وتحافظ على ثقة شركائنا في كل مرحلة.",
    items: [
      { id: "quality", title: "الجودة والإتقان", description: "الالتزام بمعايير الجودة في جميع مراحل العمل." },
      { id: "trust", title: "الثقة والموثوقية", description: "الشفافية والوفاء بالالتزامات والمواعيد." },
      { id: "integration", title: "التكامل والكفاءة", description: "توحيد الجهود والخبرات لتحقيق أفضل النتائج." },
      { id: "governance", title: "الاحترافية والحوكمة", description: "وضوح الإجراءات والمسؤوليات." },
      { id: "development", title: "التطوير المستمر", description: "مواكبة تطورات السوق واحتياجات العملاء." },
    ],
  },
  advantages: {
    sectionLabel: "لماذا أندر سكوب",
    title: ["منظومة", "تعمل معًا."],
    lead: "نجمع التخصصات والخدمات ضمن منظومة واحدة لتتكامل مراحل المشروع وتتضح المسؤوليات.",
    items: [
      "تكامل الخدمات تحت مظلة واحدة",
      "وضوح المسؤوليات والمتابعة",
      "كفاءة إدارة الموارد والتكاليف",
      "مسؤولية متكاملة من التخطيط إلى التسليم",
      "ضبط الجودة وفق المعايير",
      "سرعة الإنجاز وتنسيق الأعمال",
    ],
  },
  partners: {
    sectionLabel: "شركاء النجاح",
    title: "شراكات تصنع أثرًا",
    description: "نعتز بالجهات التي تشاركنا بناء مشاريع متكاملة ونتائج مستدامة.",
    items: [
      { id: "tourism-development-fund", name: "صندوق التنمية السياحي", logoUrl: "/underscope-partners/tourism-development-fund.png", websiteUrl: "", isVisible: true, sortOrder: 0 },
      { id: "retal", name: "رتال", logoUrl: "/underscope-partners/retal.png", websiteUrl: "", isVisible: true, sortOrder: 1 },
      { id: "elm", name: "عِلم", logoUrl: "/underscope-partners/elm.png", websiteUrl: "", isVisible: true, sortOrder: 2 },
      { id: "dzrt", name: "DZRT", logoUrl: "/underscope-partners/dzrt.png", websiteUrl: "", isVisible: true, sortOrder: 3 },
      { id: "almajdouie", name: "المجدوعي", logoUrl: "/underscope-partners/almajdouie.png", websiteUrl: "", isVisible: true, sortOrder: 4 },
      { id: "aramco", name: "أرامكو", logoUrl: "/underscope-partners/aramco.png", websiteUrl: "", isVisible: true, sortOrder: 5 },
      { id: "gea", name: "الهيئة العامة للترفيه", logoUrl: "/underscope-partners/gea.png", websiteUrl: "", isVisible: true, sortOrder: 6 },
      { id: "riyad-bank", name: "بنك الرياض", logoUrl: "/underscope-partners/riyad-bank.png", websiteUrl: "", isVisible: true, sortOrder: 7 },
      { id: "hala", name: "هلا", logoUrl: "/underscope-partners/hala.png", websiteUrl: "", isVisible: true, sortOrder: 8 },
      { id: "saudi-sports-federation", name: "الاتحاد السعودي للرياضات البحرية", logoUrl: "/underscope-partners/saudi-sports-federation.png", websiteUrl: "", isVisible: true, sortOrder: 9 },
    ],
  },
  future: {
    sectionLabel: "تطلعاتنا المستقبلية",
    title: ["المستقبل يبدأ", "بالرؤية."],
    description: "ينطلق عملنا من مقرنا الرئيسي في الخبر، حي البندرية، لإدارة مشاريعنا في المنطقة الشرقية، وهي نطاق تغطيتنا الحالي. ونتطلع إلى التوسع في مختلف مناطق المملكة العربية السعودية وتعزيز قدراتنا التشغيلية.",
    location: "الخبر · المنطقة الشرقية · المملكة العربية السعودية",
    ambitions: [
      "الحلول التقنية والتفاعلية للفعاليات: تطوير تجارب مبتكرة للزوار والمشاركين في المعارض والمؤتمرات.",
      "باقات الدعم اللوجستي والامتثال السنوية: خدمات تشغيلية وإدارية مستمرة تدعم استقرار الأعمال.",
      "إدارة المرافق والتشغيل والصيانة: حلول متكاملة لإدارة المنشآت وتشغيلها وصيانتها.",
    ],
  },
  contact: {
    sectionLabel: "لنتحدث عن مشروعك",
    title: ["مشروعك يبدأ", "بمحادثة."],
    tagline: "شريك واحد. مسؤولية متكاملة.",
    phoneNumbers: [
      { id: "main", number: "+966554894419", label: "التواصل الأول", whatsapp: true },
      { id: "second", number: "+966501169262", label: "التواصل الثاني", whatsapp: true },
    ],
    address: "الخبر، حي البندرية، المملكة العربية السعودية",
    websiteUrl: "https://underscope.sa",
    commercialRegister: "7055587682",
    copyright: "جميع الحقوق محفوظة لأندر سكوب",
  },
  serviceRequest: {
    sectionLabel: "طلب خدمة",
    title: "حدّثنا عن مشروعك",
    description: "اختر الخدمة، واكتب نبذة عن مشروعك وطريقة التواصل المناسبة لك.",
    serviceOptions: [
      "إدارة سلاسل الإمداد والتوريد",
      "النقل والخدمات اللوجستية",
      "الوقاية من المخالفات التجارية والامتثال",
      "إدارة الموارد البشرية",
      "الإدارة المالية",
      "الإجراءات الحكومية والمؤسسية",
      "خدمة أخرى",
    ],
    submitLabel: "إرسال طلب الخدمة",
    privacyNote: "تُحفظ بيانات الطلب في صندوق خاص داخل الموقع. ويقتصر تنبيه البريد على رقم الطلب ورابط لوحة الإدارة.",
  },
};
