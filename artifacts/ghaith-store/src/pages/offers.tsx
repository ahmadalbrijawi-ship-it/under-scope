import { useStore } from '../store-context';
import { Share2, Tag } from 'lucide-react';
import { ProductVisual, formatPrice } from '../App';

export function OffersPage() {
  const { storeProducts, addToCart, setNotice } = useStore();

  const handleShare = async (productName: string) => {
    const shareData = {
      title: `عرض ${productName} من غيث`,
      text: `اطّلع على عرض ${productName} من غيث`,
      url: window.location.href,
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
        return;
      }
      await navigator.clipboard.writeText(window.location.href);
      setNotice('تم نسخ رابط العرض بنجاح');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setNotice('تعذرت مشاركة الرابط، حاول مرة أخرى');
    }
  };

  const offerProducts = storeProducts.filter(p => p.category === 'عروض المياه');

  const waterOffers = offerProducts.filter(p => p.category === 'عروض المياه');
  const otherOffers = offerProducts.filter(p => p.category !== 'عروض المياه' && p.category !== 'اشتراكات' && p.category !== 'مبيعات الجملة');

  return (
    <div className="min-h-screen bg-[hsl(var(--background))] pb-24 pt-8" dir="rtl">
      <div className="mx-auto max-w-2xl px-5">
        <h1 className="mb-6 text-center font-arabic text-xl font-bold text-[hsl(var(--foreground))]">العروض</h1>

        {waterOffers.length === 0 && otherOffers.length === 0 && (
          <div className="mt-12 flex flex-col items-center justify-center text-center">
            <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-[hsl(var(--muted))] text-[hsl(var(--primary))]">
              <Tag className="h-8 w-8" strokeWidth={1.5} />
            </div>
            <h2 className="font-arabic text-lg font-bold text-[hsl(var(--primary))]">لا توجد عروض حالياً</h2>
            <p className="mt-2 font-arabic text-sm text-[hsl(var(--muted-foreground))] max-w-[280px]">
              نحن نعمل دائماً على توفير أفضل العروض. تابعنا ليصلك كل جديد.
            </p>
          </div>
        )}

        {waterOffers.length > 0 && (
          <div className="mb-10">
            <h2 className="mb-4 font-arabic text-lg font-bold text-[hsl(var(--foreground))]">عروض المياه</h2>
            <div className="grid gap-4">
              {waterOffers.map(product => (
                <div key={product.id} className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[hsl(var(--primary))] to-[hsl(var(--foreground))] p-6 text-white shadow-md">
                  <div className="absolute inset-0 opacity-20"><ProductVisual product={product} /></div>
                  <div className="relative z-10 flex h-[160px] flex-col justify-between">
                    <div>
                      <h3 className="font-arabic text-2xl font-bold">{product.name}</h3>
                      <p className="mt-2 font-arabic text-sm opacity-90">{product.detail}</p>
                    </div>
                    <div className="flex items-end justify-between">
                      <span className="font-arabic text-lg font-bold text-[hsl(var(--accent))]">{formatPrice(product.price)}</span>
                      <button type="button" onClick={() => addToCart(product)} className="rounded-xl bg-white/20 px-6 py-2 font-arabic text-sm font-bold backdrop-blur-md transition hover:bg-white/30">
                        أضف للسلة
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {otherOffers.length > 0 && (
          <div>
            <h2 className="mb-4 font-arabic text-lg font-bold text-[hsl(var(--foreground))]">عروض أخرى</h2>
            <div className="grid gap-6">
              {otherOffers.map((product, i) => {
                const gradients = [
                  'from-[#7B3A96] to-[#542168]',
                  'from-[#3478C4] to-[#25568D]',
                  'from-[#125838] to-[#0A3320]'
                ];
                const bg = gradients[i % gradients.length];
                
                return (
                  <div key={product.id} className="overflow-hidden rounded-3xl bg-white shadow-sm border border-[hsl(var(--border))]">
                    <div className={`relative h-[180px] bg-gradient-to-r ${bg} p-6 text-white`}>
                      <div className="absolute inset-0 opacity-30 mix-blend-overlay"><ProductVisual product={product} /></div>
                      <div className="relative z-10">
                        <span className="inline-block rounded-full bg-white/20 px-3 py-1 font-arabic text-[10px] font-bold backdrop-blur-md">{product.category}</span>
                        <h3 className="mt-3 font-arabic text-2xl font-extrabold">{product.name}</h3>
                        <p className="mt-1 max-w-[70%] font-arabic text-sm opacity-90">{product.detail}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between p-4">
                      <button type="button" onClick={() => void handleShare(product.name)} className="flex items-center gap-2 rounded-xl border border-[hsl(var(--border))] px-4 py-2 font-arabic text-sm font-bold text-[hsl(var(--primary))] transition hover:bg-[hsl(var(--muted))]">
                        مشاركة <Share2 className="h-4 w-4" />
                      </button>
                      
                      <div className="flex items-center gap-4">
                        <span className="font-arabic text-lg font-bold text-[hsl(var(--foreground))]">{formatPrice(product.price)}</span>
                        <button type="button" onClick={() => addToCart(product)} className="flex items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-6 py-2.5 font-arabic text-sm font-bold text-white transition hover:bg-[hsl(var(--primary)/.9)]">
                          اطلبها الحين
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
