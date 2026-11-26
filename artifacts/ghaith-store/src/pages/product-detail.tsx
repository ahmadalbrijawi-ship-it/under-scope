import { useEffect, useState } from 'react';
import { Link, useRoute } from 'wouter';
import { ArrowRight, PackageCheck, Plus, RefreshCw, ShoppingBag, Truck } from 'lucide-react';
import { formatPrice, ProductVisual, type Product } from '../App';
import { useStore } from '../store-context';

export function ProductDetailPage() {
  const [, params] = useRoute('/products/:id');
  const id = params?.id ?? '';
  const { addToCart, openCart, storeProducts, wholesaleProducts } = useStore();
  const [product, setProduct] = useState<Product | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    fetch(`/api/products/${encodeURIComponent(id)}`, { credentials: 'include', cache: 'no-store' })
      .then(async (response) => {
        if (cancelled) return;
        if (response.status === 404) { setState('missing'); return; }
        if (!response.ok) throw new Error('تعذر تحميل المنتج');
        setProduct(await response.json() as Product);
        setState('ready');
      })
      .catch((cause) => { if (!cancelled) { setError(cause instanceof Error ? cause.message : 'تعذر تحميل المنتج'); setState('error'); } });
    return () => { cancelled = true; };
  }, [id, reload]);

  const backHref = product?.catalog === 'wholesale' ? '/wholesale' : product?.companyId ? `/companies/${product.companyId}` : '/';
  const related = product ? (product.catalog === 'wholesale' ? wholesaleProducts : storeProducts).filter((item) => String(item.id) !== String(product.id)).slice(0, 4) : [];
  const minimum = product?.minimumQuantity ?? 1;

  return (
    <div className="min-h-[100dvh] bg-[hsl(var(--background))] pb-28 pt-6" dir="rtl">
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <Link href={backHref} data-testid="link-product-back" className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-full px-1 py-2 font-arabic text-xs font-bold text-[hsl(var(--muted-foreground))] transition hover:text-[hsl(var(--primary))]"><ArrowRight className="h-4 w-4" />العودة للمنتجات</Link>

        {state === 'loading' && <div className="mt-6 grid gap-6 md:grid-cols-2" aria-busy="true"><div className="h-80 animate-pulse rounded-[2rem] bg-[hsl(var(--muted))]" /><div className="space-y-4"><div className="h-8 w-2/3 animate-pulse rounded-xl bg-[hsl(var(--muted))]" /><div className="h-4 w-1/2 animate-pulse rounded-xl bg-[hsl(var(--muted))]" /><div className="h-28 animate-pulse rounded-2xl bg-[hsl(var(--muted))]" /></div></div>}

        {state === 'missing' && <div className="mt-16 rounded-[2rem] border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-10 text-center" data-testid="status-product-missing"><ShoppingBag className="mx-auto h-10 w-10 text-[hsl(var(--accent))]" /><h1 className="mt-4 font-arabic text-lg font-extrabold text-[hsl(var(--primary))]">هذا المنتج غير متاح حالياً</h1><p className="mt-2 font-arabic text-xs text-[hsl(var(--muted-foreground))]">ربما أُوقف أو نفدت كميته. تصفح بقية المنتجات المتاحة.</p><Link href="/" className="focus-ring mt-6 inline-flex cursor-pointer rounded-xl bg-[hsl(var(--primary))] px-6 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))]">تصفح المنتجات</Link></div>}

        {state === 'error' && <div role="alert" className="mt-16 rounded-[2rem] bg-red-50 p-8 text-center text-red-700"><p className="font-arabic text-sm font-bold">{error}</p><button type="button" onClick={() => setReload((value) => value + 1)} data-testid="button-product-retry" className="focus-ring mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-red-100 px-5 py-2.5 font-arabic text-xs font-bold hover:bg-red-200"><RefreshCw className="h-4 w-4" />إعادة المحاولة</button></div>}

        {state === 'ready' && product && <>
          <div className="mt-4 grid gap-8 md:grid-cols-[1fr_1.1fr] md:items-start">
            <div className="relative overflow-hidden rounded-[2rem] border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-8 shadow-sm animate-slide-up">
              <div className="absolute -left-16 -top-16 h-48 w-48 rounded-full bg-[hsl(var(--accent)/.12)]" aria-hidden="true" />
              {product.badge && <span className="absolute right-5 top-5 z-10 rounded-full bg-[hsl(var(--accent))] px-3 py-1 font-arabic text-[10px] font-bold text-[hsl(var(--accent-foreground))]">{product.badge}</span>}
              <div className="relative [&>div]:h-64 sm:[&>div]:h-80" data-testid="img-product-detail"><ProductVisual product={product} /></div>
            </div>
            <div className="animate-slide-up delay-100">
              <p className="font-arabic text-[11px] font-bold text-[hsl(var(--accent-foreground))]">{product.catalog === 'wholesale' ? 'منتجات الجملة' : product.category}</p>
              <h1 className="mt-2 font-arabic text-2xl font-black leading-relaxed text-[hsl(var(--primary))] sm:text-3xl" data-testid="text-product-name">{product.name}</h1>
              <p className="mt-2 font-arabic text-sm leading-7 text-[hsl(var(--muted-foreground))]" data-testid="text-product-detail">{product.detail}</p>
              <div className="mt-6 rounded-2xl bg-[hsl(var(--primary))] p-5 text-[hsl(var(--primary-foreground))]">
                <p className="font-arabic text-[11px] text-[hsl(var(--primary-foreground)/.7)]">السعر قبل ضريبة القيمة المضافة</p>
                <p className="mt-1 font-arabic text-3xl font-black text-[hsl(var(--accent))]" data-testid="text-product-price">{formatPrice(product.price)}</p>
                <p className="mt-1 font-arabic text-[10px] text-[hsl(var(--primary-foreground)/.65)]">تضاف ضريبة 15% عند إتمام الطلب</p>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4"><dt className="flex items-center gap-1.5 font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]"><Truck className="h-3.5 w-3.5" />رسوم التوصيل</dt><dd className="mt-1 font-arabic text-sm font-extrabold text-[hsl(var(--primary))]" data-testid="text-product-delivery-fee">{product.deliveryFee > 0 ? formatPrice(product.deliveryFee) : 'مجاناً'}</dd></div>
                <div className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4"><dt className="flex items-center gap-1.5 font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]"><PackageCheck className="h-3.5 w-3.5" />الحد الأدنى للطلب</dt><dd className="mt-1 font-arabic text-sm font-extrabold text-[hsl(var(--primary))]" data-testid="text-product-minimum">{minimum} كرتون</dd></div>
              </dl>
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={() => addToCart(product)} data-testid={`button-detail-add-${product.id}`} className="focus-ring inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[hsl(var(--accent))] px-6 py-4 font-arabic text-sm font-extrabold text-[hsl(var(--accent-foreground))] shadow-md transition hover:-translate-y-0.5 hover:shadow-lg"><Plus className="h-5 w-5" />أضف إلى السلة</button>
                <button type="button" onClick={openCart} data-testid="button-detail-open-cart" className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-5 py-4 font-arabic text-sm font-bold text-[hsl(var(--primary))] transition hover:bg-[hsl(var(--muted))]"><ShoppingBag className="h-5 w-5" />السلة</button>
              </div>
            </div>
          </div>
          {related.length > 0 && <section className="mt-12"><h2 className="font-arabic text-base font-extrabold text-[hsl(var(--primary))]">منتجات أخرى</h2><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{related.map((item) => <Link key={item.id} href={`/products/${item.id}`} data-testid={`link-related-product-${item.id}`} className="focus-ring group cursor-pointer rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-3 transition hover:-translate-y-0.5 hover:shadow-md"><ProductVisual product={item} /><p className="mt-2 line-clamp-1 font-arabic text-xs font-bold text-[hsl(var(--primary))] group-hover:text-[hsl(var(--accent-foreground))]">{item.name}</p><p className="font-arabic text-[11px] text-[hsl(var(--muted-foreground))]">{formatPrice(item.price)}</p></Link>)}</div></section>}
        </>}
      </div>
    </div>
  );
}
