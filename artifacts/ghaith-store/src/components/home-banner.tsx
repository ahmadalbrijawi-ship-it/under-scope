import { ArrowLeft, Droplets, HeartHandshake, Truck } from 'lucide-react';
import transparentBrandLogo from '@assets/ghayth-logo-transparent.png';

export function HomeBanner({ productCount }: { productCount: number }) {
  const goToCatalog = () => document.getElementById('products-catalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <section className="mx-auto max-w-7xl px-5 pt-6 sm:px-8" aria-label="عرض غيث" data-testid="section-home-banner">
      <div className="ghayth-banner relative overflow-hidden rounded-[2rem] bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))] shadow-lg" dir="rtl">
        <div className="banner-ripple absolute -left-24 -top-24 h-72 w-72 rounded-full border border-[hsl(var(--accent)/.35)]" aria-hidden="true" />
        <div className="banner-ripple banner-ripple-2 absolute -left-10 -top-10 h-44 w-44 rounded-full border border-[hsl(var(--accent)/.25)]" aria-hidden="true" />
        <div className="absolute -bottom-20 right-1/3 h-56 w-56 rounded-full bg-[hsl(var(--accent)/.12)] blur-2xl" aria-hidden="true" />
        <div className="relative grid items-center gap-6 p-7 sm:p-10 md:grid-cols-[1.4fr_1fr]">
          <div className="animate-slide-up">
            <span className="inline-flex items-center gap-2 rounded-full bg-[hsl(var(--accent))] px-3 py-1 font-arabic text-[11px] font-extrabold text-[hsl(var(--accent-foreground))]"><Droplets className="h-3.5 w-3.5" />مياه بيتك وسقياك في طلب واحد</span>
            <h2 className="mt-4 font-arabic text-2xl font-black leading-[1.6] sm:text-4xl sm:leading-[1.5]">اطلب مياهك اليوم،<br /><span className="text-[hsl(var(--accent))]">ونوصلها لباب بيتك</span></h2>
            <p className="mt-3 max-w-md font-arabic text-xs leading-7 text-[hsl(var(--primary-foreground)/.75)] sm:text-sm">كراتين المياه وباقات السقيا بأسعار واضحة قبل الضريبة، وحد أدنى معروف لكل منتج، ورسوم توصيل تظهر قبل التأكيد.</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button type="button" onClick={goToCatalog} data-testid="button-banner-shop" className="focus-ring group inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[hsl(var(--accent))] px-6 py-3.5 font-arabic text-sm font-extrabold text-[hsl(var(--accent-foreground))] shadow-md transition hover:-translate-y-0.5 hover:shadow-lg">
                تسوق المنتجات<ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-1" />
              </button>
              {productCount > 0 && <span className="font-arabic text-[11px] text-[hsl(var(--primary-foreground)/.7)]" data-testid="text-banner-product-count">{productCount.toLocaleString('ar-SA')} منتج متاح الآن</span>}
            </div>
          </div>
          <div className="relative hidden md:flex md:flex-col md:items-center md:gap-4">
            <div className="flex h-40 w-40 items-center justify-center rounded-full bg-[hsl(var(--primary-foreground))] shadow-xl ring-8 ring-[hsl(var(--accent)/.25)]">
              <img src={transparentBrandLogo} alt="" className="h-24 w-auto object-contain" />
            </div>
            <div className="flex gap-2 font-arabic text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[hsl(var(--primary-foreground)/.1)] px-3 py-1.5"><Truck className="h-3.5 w-3.5 text-[hsl(var(--accent))]" />توصيل الدمام والخبر</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[hsl(var(--primary-foreground)/.1)] px-3 py-1.5"><HeartHandshake className="h-3.5 w-3.5 text-[hsl(var(--accent))]" />باقات سقيا</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
