import { useStore } from '../store-context';
import { ProductCard } from '../App';

export function WholesalePage() {
  const { wholesaleProducts, addToCart } = useStore();

  return (
    <div className="min-h-screen bg-[hsl(var(--background))] pb-24 pt-8" dir="rtl">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-12 text-center">
          <h1 className="font-arabic text-3xl font-extrabold text-[hsl(var(--primary))] sm:text-4xl">مبيعات الجملة</h1>
          <p className="mt-4 max-w-2xl mx-auto font-arabic text-sm leading-8 text-[hsl(var(--muted-foreground))]">
            منتجات وكميات مخصصة للمكاتب والمحلات والمطاعم والجهات الخدمية.
          </p>
        </div>

        {wholesaleProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-12 text-center">
            <h3 className="font-arabic text-lg font-bold text-[hsl(var(--primary))]">لا توجد منتجات جملة حالياً</h3>
            <p className="mt-2 font-arabic text-sm text-[hsl(var(--muted-foreground))]">يرجى العودة لاحقاً أو التواصل معنا للاستفسار عن الطلبات الكبيرة.</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {wholesaleProducts.map(product => (
              <ProductCard key={product.id} product={product} onAdd={addToCart} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
