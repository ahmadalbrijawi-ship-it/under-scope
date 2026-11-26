import { Clock3, Headphones, MapPin, PackageCheck, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { Link } from 'wouter';

type ContentPageProps = {
  whatsappNumber: string;
  page: 'delivery-options' | 'why-us' | 'contact' | 'shipping';
};

type PageContent = {
  eyebrow: string;
  title: string;
  intro: string;
  icon: typeof Truck;
  cards: Array<{ icon: typeof Truck; title: string; text: string }>;
  note?: ReactNode;
};

const pageContent: Record<ContentPageProps['page'], PageContent> = {
  'delivery-options': {
    eyebrow: 'طلبك بالطريقة المناسبة لك',
    title: 'خيارات التوصيل',
    intro: 'اختر منتجات المياه التي تحتاجها وحدد عنوانك عند إتمام الطلب. تظهر لك الرسوم والإجمالي بوضوح قبل التأكيد.',
    icon: Truck,
    cards: [
      { icon: MapPin, title: 'توصيل إلى عنوانك', text: 'أدخل المدينة والعنوان بالتفصيل أثناء إتمام الطلب حتى يصل المندوب إلى الموقع الصحيح.' },
      { icon: PackageCheck, title: 'طلبات مرنة', text: 'يمكنك جمع أكثر من منتج في طلب واحد، مع مراعاة الحد الأدنى المحدد لكل منتج.' },
      { icon: Clock3, title: 'متابعة الطلب', text: 'تابع حالة طلبك من صفحة طلباتي لمعرفة آخر تحديث منذ إنشاء الطلب وحتى التسليم.' },
    ],
    note: 'تظهر رسوم التوصيل الفعلية في ملخص الطلب قبل الدفع، وقد تختلف حسب محتويات السلة وسياسة الشركة.',
  },
  'why-us': {
    eyebrow: 'مياهك أقرب وأسهل',
    title: 'لماذا غيث؟',
    intro: 'نختصر خطوات طلب المياه في تجربة واضحة، من اختيار المنتج وحتى متابعة حالة التوصيل.',
    icon: Sparkles,
    cards: [
      { icon: ShieldCheck, title: 'وضوح قبل التأكيد', text: 'تفاصيل المنتجات والكميات والأسعار ورسوم التوصيل تظهر لك قبل إتمام الطلب.' },
      { icon: PackageCheck, title: 'خيارات من عدة شركات', text: 'تصفح المنتجات حسب الشركة، وقارن الخيارات، واختر الكمية المناسبة لاحتياجك.' },
      { icon: Headphones, title: 'خدمة عملاء مباشرة', text: 'يمكنك التواصل معنا عبر واتساب إذا احتجت مساعدة بخصوص منتج أو طلب قائم.' },
    ],
    note: 'هدفنا أن يكون طلب المياه بسيطًا وواضحًا، وأن تعرف تفاصيل طلبك في كل مرحلة.',
  },
  contact: {
    eyebrow: 'نحن هنا لمساعدتك',
    title: 'تواصل معنا',
    intro: 'للاستفسار عن المنتجات أو متابعة طلب قائم، تواصل مع خدمة عملاء غيث مباشرة عبر واتساب.',
    icon: Headphones,
    cards: [
      { icon: Headphones, title: 'دعم الطلبات', text: 'أرسل رقم الطلب مع وصف مختصر للاستفسار حتى نتمكن من خدمتك بشكل أسرع.' },
      { icon: PackageCheck, title: 'استفسارات المنتجات', text: 'اسأل عن توفر المنتجات والكميات والحدود الدنيا قبل إنشاء الطلب.' },
      { icon: MapPin, title: 'العنوان والتوصيل', text: 'إذا احتجت تعديل تفاصيل العنوان، تواصل معنا قبل خروج الطلب للتوصيل.' },
    ],
  },
  shipping: {
    eyebrow: 'من الطلب إلى بابك',
    title: 'الشحن والتوصيل',
    intro: 'نعالج الطلب بعد تأكيده، ثم يتم تحديث حالته لتتمكن من متابعة تقدمه من حسابك.',
    icon: PackageCheck,
    cards: [
      { icon: PackageCheck, title: 'تأكيد الطلب', text: 'بعد إنشاء الطلب تظهر تفاصيله ورقمه والإجمالي وطريقة الدفع في صفحة طلباتي.' },
      { icon: Truck, title: 'تجهيز وتوصيل', text: 'يتم تجهيز المنتجات ثم تحديث حالة الطلب عند بدء التوصيل إلى العنوان المسجل.' },
      { icon: ShieldCheck, title: 'استلام ومتابعة', text: 'راجع الكمية عند الاستلام، وتواصل مع خدمة العملاء فورًا إذا واجهت مشكلة في الطلب.' },
    ],
    note: 'نطاق التوصيل المتاح والرسوم النهائية يظهران أثناء إتمام الطلب. احرص على كتابة رقم هاتف وعنوان صحيحين.',
  },
};

export function FooterContentPage({ page, whatsappNumber }: ContentPageProps) {
  const content = pageContent[page];
  const Icon = content.icon;
  const whatsappHref = `https://wa.me/${whatsappNumber.replace(/\D/g, '').replace(/^0/, '966')}`;

  useEffect(() => {
    document.title = `${content.title} | غيث`;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [content.title]);

  return (
    <main className="min-h-[calc(100dvh-5rem)] bg-[hsl(var(--background))] px-5 pb-32 pt-10 sm:px-8 md:pb-16" dir="rtl">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="focus-ring inline-flex items-center rounded-full border border-[hsl(var(--border))] bg-white px-4 py-2 font-arabic text-xs font-bold text-[hsl(var(--primary))] shadow-sm transition hover:bg-[hsl(var(--muted))]">
          العودة إلى الرئيسية
        </Link>

        <section className="mt-7 overflow-hidden rounded-[2rem] bg-[hsl(var(--primary))] px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
            <Icon className="h-7 w-7 text-[hsl(var(--accent))]" />
          </div>
          <p className="mt-7 font-arabic text-xs font-bold text-[hsl(var(--accent))]">{content.eyebrow}</p>
          <h1 className="mt-3 font-arabic text-3xl font-extrabold sm:text-4xl">{content.title}</h1>
          <p className="mt-5 max-w-2xl font-arabic text-sm leading-8 text-white/75 sm:text-base">{content.intro}</p>
        </section>

        <section className="mt-6 grid gap-4 md:grid-cols-3">
          {content.cards.map((card) => {
            const CardIcon = card.icon;
            return (
              <article key={card.title} className="rounded-3xl border border-[hsl(var(--border))] bg-white p-6 shadow-sm">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[hsl(var(--muted))] text-[hsl(var(--primary))]">
                  <CardIcon className="h-5 w-5" />
                </div>
                <h2 className="mt-5 font-arabic text-base font-extrabold text-[hsl(var(--primary))]">{card.title}</h2>
                <p className="mt-3 font-arabic text-xs leading-7 text-[hsl(var(--muted-foreground))]">{card.text}</p>
              </article>
            );
          })}
        </section>

        {content.note && (
          <p className="mt-6 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))] px-5 py-4 font-arabic text-xs leading-7 text-[hsl(var(--primary))]">
            {content.note}
          </p>
        )}

        <section className="mt-8 flex flex-col items-start justify-between gap-5 rounded-3xl border border-[hsl(var(--border))] bg-white p-6 shadow-sm sm:flex-row sm:items-center">
          <div>
            <h2 className="font-arabic text-lg font-extrabold text-[hsl(var(--primary))]">هل تحتاج مساعدة إضافية؟</h2>
            <p className="mt-2 font-arabic text-xs text-[hsl(var(--muted-foreground))]">تواصل مع خدمة العملاء وسنساعدك في استفسارك.</p>
          </div>
          <a href={whatsappHref} target="_blank" rel="noreferrer" className="focus-ring inline-flex shrink-0 items-center rounded-xl bg-[#25D366] px-5 py-3 font-arabic text-xs font-bold text-white transition hover:bg-[#20bd5a]">
            تواصل عبر واتساب
          </a>
        </section>
      </div>
    </main>
  );
}