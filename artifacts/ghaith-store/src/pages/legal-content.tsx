import { FileText, ShieldCheck } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'wouter';

type LegalPage = 'privacy' | 'terms';

type LegalSection = {
  title: string;
  paragraphs?: string[];
  items?: string[];
};

const legalContent: Record<LegalPage, {
  title: string;
  intro: string;
  icon: typeof ShieldCheck;
  sections: LegalSection[];
}> = {
  privacy: {
    title: 'سياسة الخصوصية',
    intro: 'توضح هذه السياسة كيفية جمع غيث لبياناتك الشخصية واستخدامها وحمايتها عند استخدام المنصة وطلب منتجات المياه.',
    icon: ShieldCheck,
    sections: [
      {
        title: 'البيانات التي نجمعها',
        items: [
          'بيانات الحساب والتواصل، مثل الاسم والبريد الإلكتروني ورقم الجوال.',
          'بيانات التوصيل، مثل المدينة وإحداثيات الموقع التي تختارها على الخريطة.',
          'تفاصيل الطلبات، مثل المنتجات والكميات والأسعار وطريقة الاستلام وحالة الطلب.',
          'بيانات الاستخدام الفنية الضرورية لتشغيل المنصة وحماية الجلسات ومنع إساءة الاستخدام.',
        ],
      },
      {
        title: 'كيف نستخدم بياناتك',
        items: [
          'إنشاء حسابك وإدارته والتحقق من هويتك.',
          'تنفيذ الطلب وتجهيزه وتوصيله إلى الموقع الذي حددته.',
          'معالجة المدفوعات وإصدار الفواتير ومتابعة حالة الدفع.',
          'التواصل معك بشأن الطلب أو الدعم أو التغييرات المهمة في الخدمة.',
          'تحسين جودة المنصة وحمايتها واكتشاف الأخطاء أو الاستخدام غير المشروع.',
        ],
      },
      {
        title: 'المدفوعات',
        paragraphs: [
          'تتم معالجة الدفع الإلكتروني من خلال مزود دفع خارجي معتمد. لا تخزن غيث بيانات البطاقة البنكية الكاملة أو رمز التحقق الخاص بها. قد نتلقى من مزود الدفع حالة العملية ومعرفها والمبلغ اللازمين لتأكيد الطلب.',
        ],
      },
      {
        title: 'مشاركة البيانات',
        paragraphs: [
          'لا نبيع بياناتك الشخصية. قد نشارك الحد الأدنى اللازم منها مع مزودي الدفع والتوصيل والبريد الإلكتروني والاستضافة، أو مع الجهات المختصة عندما يوجب النظام ذلك. يقتصر استخدام هذه البيانات على تقديم الخدمة المطلوبة.',
        ],
      },
      {
        title: 'ملفات الارتباط والجلسات',
        paragraphs: [
          'تستخدم المنصة ملفات ارتباط وتقنيات مشابهة للحفاظ على تسجيل الدخول، وحماية الحساب، وتذكر حالة السلة، وتشغيل الوظائف الأساسية. قد يؤدي تعطيلها إلى توقف بعض الخصائص.',
        ],
      },
      {
        title: 'حفظ البيانات وحمايتها',
        paragraphs: [
          'نحتفظ بالبيانات للمدة اللازمة لتنفيذ الطلبات والوفاء بالالتزامات النظامية والمحاسبية وتسوية النزاعات. نطبق إجراءات تقنية وتنظيمية مناسبة، لكن لا توجد وسيلة نقل أو تخزين إلكترونية مضمونة الحماية بشكل مطلق.',
        ],
      },
      {
        title: 'حقوقك وخياراتك',
        items: [
          'طلب الاطلاع على بيانات حسابك أو تصحيحها.',
          'تحديث الاسم ورقم الجوال والمدينة وموقع التوصيل من الملف الشخصي.',
          'طلب حذف الحساب أو الاعتراض على استخدام معين للبيانات، متى سمحت الالتزامات النظامية بذلك.',
          'سحب أذونات الجهاز، مثل إذن الموقع، من إعدادات المتصفح.',
        ],
      },
      {
        title: 'التغييرات والتواصل',
        paragraphs: [
          'قد نحدّث هذه السياسة عند تطوير الخدمة أو تغير المتطلبات النظامية. يُنشر الإصدار المحدث في هذه الصفحة. لأي استفسار متعلق بالخصوصية، تواصل مع خدمة العملاء عبر صفحة تواصل معنا.',
        ],
      },
    ],
  },
  terms: {
    title: 'شروط الاستخدام',
    intro: 'تنظم هذه الشروط استخدام منصة غيث وعمليات شراء منتجات المياه والتوصيل أو الاستلام من الفرع.',
    icon: FileText,
    sections: [
      {
        title: 'قبول الشروط',
        paragraphs: [
          'باستخدام المنصة أو إنشاء طلب، فإنك تقر بقراءة هذه الشروط والموافقة عليها. إذا لم توافق عليها، يرجى عدم استخدام المنصة أو إتمام الطلب.',
        ],
      },
      {
        title: 'الحساب وبيانات العميل',
        items: [
          'يجب تقديم بيانات صحيحة ومحدثة، بما في ذلك الاسم ورقم الجوال والمدينة وموقع التوصيل.',
          'أنت مسؤول عن حماية وسيلة الدخول إلى حسابك وعن الأنشطة التي تتم من خلاله.',
          'يحق لغيث تعليق الحساب عند الاشتباه في إساءة الاستخدام أو الاحتيال أو مخالفة هذه الشروط.',
        ],
      },
      {
        title: 'المنتجات والأسعار',
        paragraphs: [
          'نعرض وصف المنتجات والأسعار والتوفر بأكبر قدر ممكن من الدقة. السعر النهائي، والخصومات، ورسوم التوصيل، ورسوم الدفع عند الاستلام تظهر في ملخص الطلب قبل التأكيد. قد يتغير السعر أو التوفر قبل إتمام الطلب دون أن يؤثر ذلك في طلب مؤكد سابقًا.',
        ],
      },
      {
        title: 'الطلبات والدفع',
        items: [
          'لا يُعد وضع المنتج في السلة حجزًا له، ويصبح الطلب قائمًا بعد تأكيده في المنصة.',
          'تخضع عمليات الدفع الإلكتروني لموافقة مزود الدفع وشروطه.',
          'قد نرفض أو نلغي الطلب عند تعذر الدفع، أو عدم توفر المنتج، أو وجود بيانات غير صحيحة، أو الاشتباه في إساءة الاستخدام، مع إعادة أي مبلغ مستحق وفق وسيلة الدفع.',
        ],
      },
      {
        title: 'التوصيل والاستلام',
        items: [
          'التوصيل متاح ضمن المدن والنطاقات المعروضة في المنصة، وقد تقتصر بعض المدن على الاستلام من الفرع.',
          'يتحمل العميل مسؤولية تحديد موقع صحيح وتوفير وسيلة تواصل متاحة وقت التسليم.',
          'مواعيد التوصيل تقديرية وقد تتأثر بالتوفر والازدحام والطقس والظروف الخارجة عن الإرادة.',
          'يجب فحص الكمية وحالة المنتجات عند الاستلام وإبلاغ خدمة العملاء عن أي مشكلة في أقرب وقت.',
        ],
      },
      {
        title: 'الإلغاء والاسترداد',
        paragraphs: [
          'يمكن طلب الإلغاء قبل بدء تجهيز الطلب أو خروجه للتوصيل. تخضع أهلية الإلغاء أو الاسترداد لحالة الطلب وطريقة الدفع وطبيعة المنتج. إذا كان الخطأ من غيث أو وصل منتج غير مطابق، يرجى التواصل مع خدمة العملاء وإرفاق تفاصيل الطلب لمعالجة الحالة.',
        ],
      },
      {
        title: 'الاستخدام المقبول والملكية الفكرية',
        items: [
          'يُمنع استخدام المنصة بطريقة مخالفة للنظام أو محاولة تعطيلها أو الوصول غير المصرح به إلى بياناتها.',
          'اسم غيث وشعارها وتصاميم المنصة ومحتواها محمية، ولا يجوز نسخها أو استغلالها تجاريًا دون إذن مكتوب.',
        ],
      },
      {
        title: 'حدود المسؤولية',
        paragraphs: [
          'نسعى لتوفير خدمة مستقرة ومعلومات دقيقة، لكن قد تتوقف المنصة مؤقتًا للصيانة أو لأسباب تقنية. في الحدود التي يسمح بها النظام، تقتصر مسؤولية غيث المتعلقة بطلب معين على قيمة ذلك الطلب، دون الإخلال بحقوق المستهلك النظامية.',
        ],
      },
      {
        title: 'النظام المعمول به والتواصل',
        paragraphs: [
          'تخضع هذه الشروط للأنظمة المعمول بها في المملكة العربية السعودية. نحاول أولًا معالجة أي ملاحظة عبر خدمة العملاء، مع احتفاظ كل طرف بحقوقه أمام الجهات المختصة. قد تُحدّث الشروط ويصبح الإصدار المنشور نافذًا من تاريخ نشره.',
        ],
      },
    ],
  },
};

export function LegalContentPage({ page }: { page: LegalPage }) {
  const content = legalContent[page];
  const Icon = content.icon;

  useEffect(() => {
    document.title = `${content.title} | غيث`;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [content.title]);

  return (
    <main className="min-h-[calc(100dvh-5rem)] bg-[hsl(var(--background))] px-5 pb-32 pt-8 sm:px-8 md:pb-16" dir="rtl">
      <div className="mx-auto max-w-4xl">
        <Link href="/" data-testid="link-legal-home" className="focus-ring inline-flex items-center rounded-full border border-[hsl(var(--border))] bg-white px-4 py-2 font-arabic text-xs font-bold text-[hsl(var(--primary))] shadow-sm">
          العودة إلى الرئيسية
        </Link>

        <header className="mt-6 rounded-[2rem] bg-[hsl(var(--primary))] px-6 py-9 text-white shadow-xl sm:px-10">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
            <Icon className="h-7 w-7 text-[hsl(var(--accent))]" />
          </div>
          <h1 className="mt-6 font-arabic text-3xl font-extrabold sm:text-4xl" data-testid={`title-${page}`}>{content.title}</h1>
          <p className="mt-4 max-w-2xl font-arabic text-sm leading-8 text-white/75">{content.intro}</p>
          <p className="mt-5 font-arabic text-[10px] font-bold text-[hsl(var(--accent))]">آخر تحديث: 21 سبتمبر 2026</p>
        </header>

        <div className="mt-6 space-y-4">
          {content.sections.map((section, index) => (
            <section key={section.title} className="rounded-3xl border border-[hsl(var(--border))] bg-white p-6 shadow-sm sm:p-8" data-testid={`section-${page}-${index + 1}`}>
              <h2 className="font-arabic text-lg font-extrabold text-[hsl(var(--primary))]">{section.title}</h2>
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph} className="mt-4 font-arabic text-xs leading-8 text-[hsl(var(--muted-foreground))] sm:text-sm">{paragraph}</p>
              ))}
              {section.items && (
                <ul className="mt-4 space-y-3">
                  {section.items.map((item) => (
                    <li key={item} className="flex gap-3 font-arabic text-xs leading-7 text-[hsl(var(--muted-foreground))] sm:text-sm">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[hsl(var(--accent))]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <nav className="mt-6 flex flex-wrap gap-3 rounded-3xl border border-[hsl(var(--border))] bg-white p-5 font-arabic text-xs font-bold shadow-sm" aria-label="الصفحات القانونية">
          <Link href="/privacy" data-testid="link-legal-privacy" className="focus-ring rounded-xl bg-[hsl(var(--muted))] px-4 py-3 text-[hsl(var(--primary))]">سياسة الخصوصية</Link>
          <Link href="/terms" data-testid="link-legal-terms" className="focus-ring rounded-xl bg-[hsl(var(--muted))] px-4 py-3 text-[hsl(var(--primary))]">شروط الاستخدام</Link>
          <Link href="/contact" data-testid="link-legal-contact" className="focus-ring rounded-xl bg-[hsl(var(--muted))] px-4 py-3 text-[hsl(var(--primary))]">تواصل معنا</Link>
        </nav>
      </div>
    </main>
  );
}