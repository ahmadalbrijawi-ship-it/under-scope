import { useEffect, useMemo, useRef, useState, useContext, type FormEvent, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, BarChart3, Check, ChevronLeft, ChevronRight, ClipboardList, Download, Droplets, Eye, Heart, HeartHandshake, Instagram, LayoutDashboard, LogOut, Megaphone, Minus, MonitorSmartphone, PackageCheck, Pencil, Plus, RefreshCw, Save, Search, ShieldCheck, ShoppingBag, Sparkles, Trash2, TrendingUp, Truck, UserRound, UsersRound, X, Zap, MapPin } from 'lucide-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, useRoute, Router as WouterRouter, Link } from 'wouter';
import brandLogo from '@assets/WhatsApp_Image_2026-09-12_at_4.37.36_PM_1789220265926.jpeg';
import transparentBrandLogo from '@assets/ghayth-logo-transparent.png';
import { downloadOrderInvoicePdf } from '@/lib/order-invoice-pdf';
import { calculateInclusiveVat, INVOICE_TAX_LABELS } from '@workspace/invoice-tax';
import { HomeBanner } from '@/components/home-banner';
import { OrderItemsList } from '@/components/order-items-list';
import { UnderScopeSite } from '@/components/underscope-site';
import { ProductDetailPage } from '@/pages/product-detail';
import { AdminOrderDetailPage } from '@/pages/admin-order-detail';
import { AdminCustomerDetailPage } from '@/pages/admin-customer-detail';

declare global {
  interface Window {
    Moyasar?: { init: (options: Record<string, unknown>) => void };
  }
}

export type Company = {
  id: number;
  name: string;
  logoUrl: string | null;
  isActive: boolean;
  sortOrder: number;
};

export type Product = {
  id: string | number;
  name: string;
  detail: string;
  price: number;
  deliveryFee: number;
  category: string;
  catalog: 'regular' | 'wholesale';
  visual: 'bottle' | 'jar' | 'gift';
  badge?: string;
  imageUrl?: string | null;
  isActive?: boolean;
  companyId?: number | null;
  minimumQuantity?: number;
};

export type CartLine = Product & { quantity: number };
export type CustomerProfile = { email: string; name: string; phone: string; city: string; address: string; marketingConsent: boolean; deliveryLatitude: number | null; deliveryLongitude: number | null };
type AdminCustomer = { id: number; name: string; phone: string; email: string; marketingConsent: boolean; updatedAt: string };
export type CustomerOrder = { id: number; customerName: string; customerPhone: string; customerCity?: string; customerAddress?: string; deliveryLatitude?: number | null; deliveryLongitude?: number | null; fulfillmentMethod?: 'delivery' | 'pickup'; deliveryDate?: string | null; deliveryPeriod?: 'morning' | 'evening' | null; total: number; status: string; paymentStatus: string; createdAt: string; subtotal?: number; discountCode?: string | null; discountPercentage?: number | null; discountAmount?: number; deliveryFee?: number; cashOnDeliveryFee?: number; walletAmount?: number; paymentMethod?: 'online' | 'cash_on_delivery' | 'wallet'; totalCartons?: number; items: Array<{ productId: number; productName: string; quantity: number; unitPrice: string }> };

export type DiscountCode = {
  id: number;
  code: string;
  percentage: number;
  maxDiscount: number | null;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
};

export type Advertisement = {
  id: number;
  title: string;
  description: string;
  imageUrl: string;
  linkUrl: string | null;
  isActive: boolean;
  sortOrder: number;
};

const queryClient = new QueryClient();

function WhatsAppIcon({ className = '' }: { className?: string }) {
  return <svg viewBox="0 0 32 32" aria-hidden="true" className={className} fill="currentColor"><path d="M16.04 3A12.8 12.8 0 0 0 5.1 22.45L3 29l6.78-2.02A12.94 12.94 0 1 0 16.04 3Zm0 2.55a10.38 10.38 0 0 1 8.9 15.7 10.39 10.39 0 0 1-14.5 3.2l-.48-.28-3.91 1.16 1.2-3.78-.31-.5a10.3 10.3 0 0 1-1.58-5.5A10.57 10.57 0 0 1 16.04 5.55Zm-5.18 4.17c-.25 0-.65.1-1 .48-.34.38-1.31 1.28-1.31 3.12s1.34 3.62 1.52 3.87c.19.25 2.63 4.02 6.38 5.64.89.38 1.59.61 2.13.78.9.28 1.7.24 2.35.15.71-.11 2.19-.9 2.5-1.76.3-.87.3-1.62.21-1.77-.09-.16-.34-.25-.71-.44-.38-.18-2.2-1.08-2.54-1.2-.34-.13-.59-.19-.84.18-.25.38-.96 1.2-1.18 1.46-.22.25-.43.28-.81.1-.37-.2-1.58-.59-3.02-1.87a11.28 11.28 0 0 1-2.09-2.6c-.21-.37-.02-.57.17-.76.17-.17.37-.43.56-.65.19-.21.25-.37.37-.62.13-.25.06-.47-.03-.66-.09-.18-.84-2.02-1.15-2.77-.3-.73-.61-.63-.84-.64h-.71Z" /></svg>;
}

export const initialProducts: Product[] = [
  { id: 1, name: 'كرتون مياه 330 مل', detail: '40 عبوة · حجم عملي', price: 28, deliveryFee: 11, category: 'عبوات المياه', catalog: 'regular', visual: 'bottle', badge: 'الأكثر طلباً' },
  { id: 2, name: 'كرتون مياه 600 مل', detail: '30 عبوة · للاستخدام اليومي', price: 32, deliveryFee: 11, category: 'عبوات المياه', catalog: 'regular', visual: 'bottle' },
  { id: 4, name: 'باقة سقيا 10', detail: '10 كراتين · توصيل مباشر', price: 260, deliveryFee: 11, category: 'باقات السقيا', catalog: 'regular', visual: 'jar', badge: 'سقيا' },
  { id: 5, name: 'باقة سقيا 25', detail: '25 كرتوناً · توصيل مباشر', price: 620, deliveryFee: 11, category: 'باقات السقيا', catalog: 'regular', visual: 'gift' },
];

type Summary = {
  products: number; activeProducts: number; orders: number; customers: number; paidOrders: number;
  completeCustomerProfiles: number; marketingConsentedCustomers: number; marketingConsentRate: number;
  pendingPaymentOrders: number; codOutstandingOrders: number; codOutstandingAmount: number; cancelledOrders: number; completedOrders: number; shippedOrders: number;
  newOrders: number; revenue: number; completedRevenue: number; averageOrder: number; discounts: number;
  statusCounts: Array<{ status: string; count: number }>;
  paymentCounts: Array<{ status: string; count: number }>;
  paymentMethodCounts: Array<{ method: string; count: number }>;
  topProducts: Array<{ name: string; quantity: number; revenue: number }>;
  dailySales: Array<{ date: string; orders: number; revenue: number }>;
  recentOrders: Order[];
  invoiceDeliveryFailures: Array<{ id: number; customerName: string; attempts: number; lastError: string; lastAttemptAt: string | null; nextAttemptAt: string | null }>;
  analytics: {
    periodDays: number; pageViews: number; visitors: number; sessions: number; todayViews: number; todayVisitors: number; orders: number; conversionRate: number;
    topPages: Array<{ path: string; views: number; visitors: number }>;
    sources: Array<{ source: string; views: number; visitors: number }>;
    devices: Array<{ device: string; views: number }>;
    daily: Array<{ date: string; views: number; visitors: number }>;
  };
};
const EMPTY_ANALYTICS: Summary['analytics'] = {
  periodDays: 30,
  pageViews: 0,
  visitors: 0,
  sessions: 0,
  todayViews: 0,
  todayVisitors: 0,
  orders: 0,
  conversionRate: 0,
  topPages: [],
  sources: [],
  devices: [],
  daily: [],
};
type Order = CustomerOrder;

export async function api<T>(path: string, options: RequestInit = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'تعذر إتمام العملية' }));
    throw new Error(error.error ?? 'تعذر إتمام العملية');
  }
  return response.status === 204 ? (undefined as T) : (response.json() as Promise<T>);
}

const benefits = [
  { icon: Droplets, title: 'مياه موثوقة', text: 'خيارات مياه معبأة بأحجام وكميات تناسب احتياجك.' },
  { icon: PackageCheck, title: 'خيارات مرنة', text: 'اختر العبوات أو الباقة المناسبة وحدد موقع التوصيل.' },
  { icon: HeartHandshake, title: 'سقيا خير', text: 'ساهم في توفير المياه عبر باقات واضحة وسهلة الطلب.' },
  { icon: Truck, title: 'توصيل منظم', text: 'حد أدنى واضح لكل منتج ورسوم محسوبة قبل تأكيد الطلب.' },
];

export function formatPrice(value: number | null | undefined) {
  const amount = Number(value);
  return `${(Number.isFinite(amount) ? amount : 0).toLocaleString('ar-SA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ر.س`;
}

function InvoiceDownloadButton({ order, className = '', label = 'تنزيل فاتورة PDF' }: { order: CustomerOrder; className?: string; label?: string }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  const download = async () => {
    setDownloading(true);
    setError('');
    try {
      await downloadOrderInvoicePdf(order);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر إنشاء ملف الفاتورة');
    } finally {
      setDownloading(false);
    }
  };

  return <div className="min-w-0"><button type="button" disabled={downloading} onClick={() => void download()} className={className || 'focus-ring inline-flex items-center justify-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))] disabled:opacity-60'}><Download className="h-4 w-4" />{downloading ? 'جارٍ تجهيز PDF...' : label}</button>{error && <p role="alert" className="mt-2 font-arabic text-[11px] text-red-700">{error}</p>}</div>;
}

function ProfessionalInvoiceModal({ order, onClose }: { order: CustomerOrder; onClose: () => void }) {
  const { totalBeforeTax, vatAmount } = calculateInclusiveVat(order.total);
  return <div className="fixed inset-0 z-[95] flex items-center justify-center bg-[hsl(var(--foreground)/.55)] p-4 backdrop-blur-sm" dir="rtl">
    <section role="dialog" aria-modal="true" aria-label={`فاتورة الطلب ${order.id}`} className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-[2rem] bg-[hsl(var(--card))] shadow-2xl">
      <header className="relative overflow-hidden bg-[hsl(var(--primary))] px-6 py-7 text-[hsl(var(--primary-foreground))] sm:px-8">
        <div className="absolute -left-10 -top-8 h-32 w-32 rounded-full border border-[hsl(var(--accent)/.4)]" />
        <div className="relative flex items-start justify-between gap-4"><div><p className="font-arabic text-xs font-bold text-[hsl(var(--accent))]">GHAYTH</p><h2 className="mt-2 font-arabic text-2xl font-extrabold">فاتورة مبيعات</h2><p className="mt-2 font-arabic text-xs text-[hsl(var(--primary-foreground)/.72)]">طلب رقم #{order.id} · {new Date(order.createdAt).toLocaleDateString('ar-SA-u-ca-gregory')}</p></div><button type="button" onClick={onClose} aria-label="إغلاق الفاتورة" className="focus-ring rounded-full border border-[hsl(var(--primary-foreground)/.3)] p-2 text-[hsl(var(--primary-foreground))]"><X className="h-4 w-4" /></button></div>
      </header>
      <div className="p-6 sm:p-8">
        <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-2xl bg-[hsl(var(--muted))] p-4"><p className="font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]">الفاتورة إلى</p><p className="mt-2 font-arabic text-sm font-extrabold text-[hsl(var(--primary))]">{order.customerName || 'عميل غيث'}</p><p className="mt-1 font-sans text-xs text-[hsl(var(--muted-foreground))]">{order.customerPhone || '—'}</p>{order.customerCity && <p className="mt-2 font-arabic text-[10px] leading-5 text-[hsl(var(--muted-foreground))]">{order.customerCity} · {order.customerAddress}</p>}</div><div className="rounded-2xl border border-[hsl(var(--border))] p-4"><p className="font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]">حالة الطلب</p><div className="mt-2 flex flex-wrap gap-2"><span className="rounded-full bg-[hsl(var(--muted))] px-3 py-1.5 font-arabic text-[10px] font-bold text-[hsl(var(--primary))]">{order.status}</span><span className={`rounded-full px-3 py-1.5 font-arabic text-[10px] font-bold ${order.paymentStatus === 'مدفوع' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>{order.paymentStatus}</span></div></div></div>
        <div className="mt-6 overflow-hidden rounded-2xl border border-[hsl(var(--border))]"><div className="grid grid-cols-[1fr_auto_auto] gap-3 bg-[hsl(var(--muted))] px-4 py-3 font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]"><span>الصنف</span><span>الكمية</span><span>الإجمالي</span></div>{order.items.map((item) => <div key={`${item.productId}-${item.productName}`} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-t border-[hsl(var(--border))] px-4 py-4"><span className="font-arabic text-xs font-bold text-[hsl(var(--primary))]">{item.productName}</span><span className="font-arabic text-xs text-[hsl(var(--muted-foreground))]">× {item.quantity}</span><strong className="font-arabic text-xs text-[hsl(var(--primary))]">{formatPrice(Number(item.unitPrice) * item.quantity)}</strong></div>)}</div>
        {order.subtotal !== undefined && (
          <div className="mt-5 space-y-2 px-5">
            <div className="flex justify-between font-arabic text-xs text-[hsl(var(--muted-foreground))]"><span>المجموع الفرعي</span><span>{formatPrice(order.subtotal)}</span></div>
            {order.discountCode && <div className="flex justify-between font-arabic text-xs text-green-700"><span>خصم كود {order.discountCode}</span><span>-{formatPrice(order.discountAmount || 0)}</span></div>}
            {order.deliveryFee !== undefined && <div className="flex justify-between font-arabic text-xs text-[hsl(var(--muted-foreground))]"><span>رسوم التوصيل</span><span>{order.deliveryFee > 0 ? formatPrice(order.deliveryFee) : 'مجاناً'}</span></div>}
            {order.cashOnDeliveryFee !== undefined && order.cashOnDeliveryFee > 0 && <div className="flex justify-between font-arabic text-xs text-amber-700"><span>رسوم الدفع عند الاستلام</span><span>{formatPrice(order.cashOnDeliveryFee)}</span></div>}
            {order.paymentMethod && <div className="flex justify-between font-arabic text-xs text-[hsl(var(--muted-foreground))]"><span>طريقة الدفع</span><span>{order.paymentMethod === 'wallet' ? 'رصيد المحفظة' : order.paymentMethod === 'cash_on_delivery' ? 'الدفع عند الاستلام' : 'دفع إلكتروني'}</span></div>}
          </div>
        )}
        <div className="mt-5 space-y-2 border-t border-[hsl(var(--border))] px-5 pt-4">
          <div className="flex justify-between font-arabic text-xs text-[hsl(var(--muted-foreground))]"><span>{INVOICE_TAX_LABELS.beforeTax}</span><span>{formatPrice(totalBeforeTax)}</span></div>
          <div className="flex justify-between font-arabic text-xs text-[hsl(var(--muted-foreground))]"><span>{INVOICE_TAX_LABELS.vat}</span><span>{formatPrice(vatAmount)}</span></div>
        </div>
        <div className="mt-5 flex items-center justify-between rounded-2xl bg-[hsl(var(--secondary))] px-5 py-4"><span className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">{INVOICE_TAX_LABELS.afterTax}</span><strong className="font-arabic text-2xl text-[hsl(var(--primary))]">{formatPrice(order.total)}</strong></div>
        <p className="mt-5 text-center font-arabic text-[11px] leading-6 text-[hsl(var(--muted-foreground))]">سيتم تنزيل ملف PDF مستقل من صفحة واحدة، وليس نسخة مطبوعة من صفحة المتجر.</p>
        <div className="mt-5 grid gap-2 sm:grid-cols-2"><InvoiceDownloadButton order={order} className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3.5 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))] disabled:opacity-60" /><button type="button" onClick={onClose} className="focus-ring rounded-xl border border-[hsl(var(--border))] px-4 py-3.5 font-arabic text-xs font-bold text-[hsl(var(--primary))]">إغلاق</button></div>
      </div>
    </section>
  </div>;
}

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function Logo({ inverse = false }: { inverse?: boolean }) {
  if (inverse) {
    return <img src={transparentBrandLogo} alt="شعار غيث" className="h-20 w-auto max-w-[220px] object-contain" />;
  }
  return <img src={transparentBrandLogo} alt="شعار غيث" className="h-16 w-auto max-w-[200px] object-contain sm:h-20 sm:max-w-[240px]" />;
}

export function ProductVisual({ product }: { product: Product }) {
  if (product.imageUrl) {
    return <div className="flex h-32 items-center justify-center overflow-hidden bg-transparent"><img src={product.imageUrl} alt={product.name} className="h-full w-full object-contain mix-blend-multiply" /></div>;
  }
  return (
    <div className={`relative flex h-32 w-full items-center justify-center overflow-hidden bg-transparent`}>
      {product.visual === 'bottle' && (
        <div className="relative flex h-24 w-10 flex-col items-center">
          <div className="h-3 w-3 rounded-t-[2px] bg-[hsl(var(--primary))]" />
          <div className="h-full w-full rounded-b-xl rounded-t-xl border border-[hsl(var(--primary)/.2)] bg-gradient-to-b from-white to-[hsl(var(--primary)/.05)] shadow-sm backdrop-blur-sm" />
        </div>
      )}
      {product.visual === 'jar' && (
        <div className="relative flex h-20 w-16 flex-col items-center">
          <div className="h-3 w-5 rounded-t-[2px] bg-[hsl(var(--primary))]" />
          <div className="h-full w-full rounded-lg border border-[hsl(var(--primary)/.2)] bg-gradient-to-b from-white to-[hsl(var(--primary)/.05)] shadow-sm backdrop-blur-sm" />
        </div>
      )}
      {product.visual === 'gift' && (
        <div className="relative flex h-20 w-20 flex-col items-center justify-center rounded-xl border border-[hsl(var(--accent))] bg-[hsl(var(--primary))] shadow-sm">
          <Sparkles className="relative z-10 h-6 w-6 text-[hsl(var(--accent))]" />
        </div>
      )}
    </div>
  );
}

export function ProductCard({ product, onAdd }: { product: Product; onAdd: (product: Product) => void }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl border border-[hsl(var(--border))] bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md h-full focus-within:ring-2 focus-within:ring-[hsl(var(--accent))]" data-testid={`card-product-${product.id}`}>
      <button
        type="button"
        onClick={() => onAdd(product)}
        data-testid={`button-add-product-${product.id}`}
        aria-label={`أضف ${product.name} إلى السلة`}
        className="focus-ring cursor-pointer absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-lg bg-[hsl(var(--accent))] text-[hsl(var(--accent-foreground))] shadow-sm transition hover:scale-105"
      >
        <Plus className="h-5 w-5" strokeWidth={2.5} />
      </button>

      <Link href={`/products/${product.id}`} data-testid={`link-product-${product.id}`} aria-label={`عرض تفاصيل ${product.name}`} className="focus-ring flex flex-1 cursor-pointer flex-col rounded-3xl">
      <div className="relative w-full pt-8 pb-4">
        <ProductVisual product={product} />
        {product.badge && <span className="absolute left-3 top-3 rounded-full bg-[hsl(var(--accent))] px-2.5 py-1 font-arabic text-[9px] font-bold text-[hsl(var(--accent-foreground))] shadow-sm">{product.badge}</span>}
      </div>
      <div className="flex flex-1 flex-col p-4 text-center items-center justify-between border-t border-[hsl(var(--border))/40]">
        <div>
          <h3 className="font-arabic text-sm font-bold text-[hsl(var(--foreground))] line-clamp-1">{product.name}</h3>
          <p className="mt-1 font-arabic text-[11px] text-[hsl(var(--muted-foreground))]">{product.detail}</p>
          {(product.minimumQuantity ?? 1) > 1 && <p className="mt-2 font-arabic text-[10px] font-bold text-[hsl(var(--accent-foreground))]" data-testid={`text-product-minimum-${product.id}`}>الحد الأدنى: {product.minimumQuantity} كرتون</p>}
        </div>
        
        <div className="mt-4 flex items-center gap-1 font-arabic text-base font-bold text-[hsl(var(--accent))]" dir="rtl">
          <span>{product.price}</span>
          <span className="text-xs">ر.س</span>
        </div>
      </div>
      </Link>
    </article>
  );
}

function CartDrawer({ lines, open, onClose, onChangeQuantity, onCheckout, authenticated, customerProfile, onSignIn, onEditProfile }: { lines: CartLine[]; open: boolean; onClose: () => void; onChangeQuantity: (id: Product['id'], delta: number) => void; onCheckout: (lines: CartLine[], customerName: string, customerPhone: string, customerCity: string, customerAddress: string, deliveryLatitude: number | null, deliveryLongitude: number | null, discountCode: string | undefined, paymentMethod: 'online' | 'cash_on_delivery' | 'wallet', fulfillmentMethod: 'delivery' | 'pickup', deliveryDate: string | null, deliveryPeriod: 'morning' | 'evening' | null) => Promise<void>; authenticated: boolean; customerProfile: CustomerProfile | null; onSignIn: () => void; onEditProfile: () => void; }) {
  const [paymentMethod, setPaymentMethod] = useState<'online' | 'cash_on_delivery' | 'wallet'>('online');
  const [fulfillmentMethod, setFulfillmentMethod] = useState<'delivery' | 'pickup'>('delivery');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [deliveryPeriod, setDeliveryPeriod] = useState<'morning' | 'evening'>('morning');
  const [walletBalance, setWalletBalance] = useState(0);
  const [quote, setQuote] = useState<{subtotal: number; discountAmount: number; totalCartons: number; deliveryFee: number; cashOnDeliveryFee: number; total: number; discountPercentage?: number | null; referralApplied?: boolean} | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [discountCodeInput, setDiscountCodeInput] = useState('');
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (lines.length === 0) {
      setQuote(null);
      setQuoteError(null);
      return;
    }
    setQuoting(true);
    setQuoteError(null);
    api<{subtotal: number; discountAmount: number; totalCartons: number; deliveryFee: number; cashOnDeliveryFee: number; total: number; discountPercentage?: number | null; referralApplied?: boolean}>('/orders/quote', {
      method: 'POST',
      body: JSON.stringify({
        items: lines.map((l) => ({ productId: Number(l.id), quantity: l.quantity })),
        paymentMethod: paymentMethod === 'wallet' ? 'online' : paymentMethod,
        discountCode: appliedCode || undefined,
        fulfillmentMethod,
      }),
    })
      .then((res) => {
        setQuote(res);
        setQuoteError(null);
      })
      .catch((err) => {
        setQuoteError(err.message);
        setQuote(null);
      })
      .finally(() => {
        setQuoting(false);
      });
  }, [lines, paymentMethod, appliedCode, fulfillmentMethod]);

  const canDeliver = customerProfile?.city === 'الدمام' || customerProfile?.city === 'الخبر';

  useEffect(() => {
    if (!canDeliver) setFulfillmentMethod('pickup');
  }, [canDeliver]);

  useEffect(() => {
    if (open && authenticated) api<{ balance: number }>('/wallet').then((result) => setWalletBalance(result.balance)).catch(() => setWalletBalance(0));
  }, [open, authenticated]);

  const submitOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (quoteError) return;
    setSubmitting(true);
    try {
      if (!customerProfile?.name || !customerProfile.phone || !customerProfile.city || (fulfillmentMethod === 'delivery' && (!deliveryDate || customerProfile.deliveryLatitude === null || customerProfile.deliveryLongitude === null))) return;
      await onCheckout(lines, customerProfile.name, customerProfile.phone, customerProfile.city, customerProfile.address, customerProfile.deliveryLatitude, customerProfile.deliveryLongitude, appliedCode || undefined, paymentMethod, fulfillmentMethod, fulfillmentMethod === 'delivery' ? deliveryDate : null, fulfillmentMethod === 'delivery' ? deliveryPeriod : null);
    } finally {
      setSubmitting(false);
    }
  };

  const applyDiscount = () => {
    if (!discountCodeInput.trim()) return;
    setAppliedCode(discountCodeInput.trim().toUpperCase());
  };

  const removeDiscount = () => {
    setDiscountCodeInput('');
    setAppliedCode(null);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="سلة التسوق">
      <button type="button" aria-label="إغلاق السلة" data-testid="button-cart-backdrop" onClick={onClose} className="cart-backdrop absolute inset-0 cursor-default bg-[hsl(213_58%_8%/.5)] backdrop-blur-[2px]" />
      <aside className="cart-drawer absolute right-0 top-0 flex h-dvh min-h-0 w-full max-w-[430px] flex-col bg-[hsl(var(--card))] p-6 shadow-2xl sm:p-8" dir="rtl">
        <div className="flex shrink-0 items-center justify-between border-b border-[hsl(var(--border))] pb-5">
          <div>
            <p className="font-arabic text-xs text-[hsl(var(--muted-foreground))]">مشترياتك المختارة</p>
            <h2 className="mt-1 font-arabic text-xl font-bold text-[hsl(var(--primary))]">سلة التسوق</h2>
          </div>
          <button type="button" onClick={onClose} data-testid="button-close-cart" className="focus-ring flex h-10 w-10 items-center justify-center rounded-full border border-[hsl(var(--border))] text-[hsl(var(--primary))] transition hover:bg-[hsl(var(--muted))]">
            <X className="h-5 w-5" />
          </button>
        </div>
        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-[hsl(var(--muted))] text-[hsl(var(--primary))]"><ShoppingBag className="h-8 w-8" strokeWidth={1.3} /></div>
            <h3 className="font-arabic text-base font-bold">السلة تنتظر اختياراتك</h3>
            <p className="mt-2 max-w-[230px] font-arabic text-xs leading-6 text-[hsl(var(--muted-foreground))]">أضف من منتجات غيث، ودعنا نجهزها لك بعناية.</p>
            <button type="button" onClick={onClose} data-testid="button-browse-products-empty" className="mt-6 rounded-full bg-[hsl(var(--primary))] px-6 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))]">تصفح المنتجات</button>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-6">
            <div className="space-y-4 pb-6">
              {lines.map((line) => (
                <div key={line.id} className="flex gap-4 rounded-2xl bg-[hsl(var(--muted)/.6)] p-3" data-testid={`cart-line-${line.id}`}>
                  <div className="w-20 shrink-0 overflow-hidden rounded-xl"><ProductVisual product={line} /></div>
                  <div className="min-w-0 flex-1 py-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-arabic text-xs font-bold leading-5">{line.name}</p>
                      <span className="font-arabic whitespace-nowrap text-xs font-bold text-[hsl(var(--primary))]">{formatPrice(line.price * line.quantity)}</span>
                    </div>
                    <p className="mt-1 font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">{line.detail}</p>
                    <div className="mt-3 flex items-center gap-2" dir="ltr">
                      <button type="button" onClick={() => onChangeQuantity(line.id, -1)} data-testid={`button-decrease-${line.id}`} className="focus-ring flex h-7 w-7 items-center justify-center rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--card))]"><Minus className="h-3 w-3" /></button>
                      <span className="min-w-5 text-center text-xs font-bold" data-testid={`text-quantity-${line.id}`}>{line.quantity}</span>
                      <button type="button" onClick={() => onChangeQuantity(line.id, 1)} data-testid={`button-increase-${line.id}`} className="focus-ring flex h-7 w-7 items-center justify-center rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--card))]"><Plus className="h-3 w-3" /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {authenticated ? (
              <form onSubmit={submitOrder} className="border-t border-[hsl(var(--border))] pt-5 space-y-4">
                <div className="rounded-2xl border border-[hsl(var(--border))] p-3">
                  {appliedCode && quote && !quoteError ? (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-arabic text-xs font-bold text-green-700">{quote.referralApplied ? 'كود الإحالة مفعل' : 'كود الخصم مفعل'}</p>
                        <p className="font-arabic text-[10px] text-green-600">{appliedCode} {quote.referralApplied ? '· يحصل صاحب الكود على 10 ر.س بعد اكتمال الطلب' : quote.discountPercentage ? `(${quote.discountPercentage}%)` : ''}</p>
                      </div>
                      <button type="button" onClick={removeDiscount} className="font-arabic text-[10px] text-red-500 underline">إزالة</button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input type="text" value={discountCodeInput} onChange={(e) => setDiscountCodeInput(e.target.value.toUpperCase())} placeholder="كود الخصم أو الإحالة (اختياري)" className="flex-1 rounded-xl border border-[hsl(var(--border))] bg-transparent px-3 py-2 font-sans text-xs outline-none focus:border-[hsl(var(--primary))]" data-testid="input-discount-code" />
                      <button type="button" disabled={quoting || !discountCodeInput.trim()} onClick={applyDiscount} className="rounded-xl bg-[hsl(var(--muted))] px-4 py-2 font-arabic text-xs font-bold text-[hsl(var(--foreground))] disabled:opacity-50" data-testid="button-apply-discount">تطبيق</button>
                    </div>
                  )}
                </div>
                {customerProfile?.city && <div className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--muted)/.45)] p-3"><div className="flex items-start justify-between gap-3"><div><p className="font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]">{fulfillmentMethod === 'pickup' ? 'مدينة العميل' : 'موقع التوصيل'}</p><p className="mt-1 font-arabic text-xs font-bold text-[hsl(var(--primary))]">{customerProfile.city}</p>{fulfillmentMethod === 'delivery' && customerProfile.deliveryLatitude !== null && customerProfile.deliveryLongitude !== null && <a href={`https://www.openstreetmap.org/?mlat=${customerProfile.deliveryLatitude}&mlon=${customerProfile.deliveryLongitude}#map=18/${customerProfile.deliveryLatitude}/${customerProfile.deliveryLongitude}`} target="_blank" rel="noreferrer" className="mt-1 block font-arabic text-[10px] font-bold text-[hsl(var(--primary))] underline">عرض الموقع المحدد</a>}</div><button type="button" onClick={onEditProfile} className="font-arabic text-[10px] font-bold text-[hsl(var(--primary))] underline">تعديل</button></div></div>}

                <div className="space-y-3 rounded-2xl border border-[hsl(var(--border))] p-3">
                  <p className="font-arabic text-[11px] font-bold text-[hsl(var(--primary))]">طريقة استلام الطلب</p>
                  <div className={`grid gap-2 ${canDeliver ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {canDeliver && <button type="button" onClick={() => setFulfillmentMethod('delivery')} className={`focus-ring rounded-xl border px-3 py-3 font-arabic text-[11px] font-bold ${fulfillmentMethod === 'delivery' ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary)/.05)] text-[hsl(var(--primary))]' : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]'}`}>توصيل إلى العنوان</button>}
                    <button type="button" onClick={() => setFulfillmentMethod('pickup')} className={`focus-ring rounded-xl border px-3 py-3 font-arabic text-[11px] font-bold ${fulfillmentMethod === 'pickup' ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary)/.05)] text-[hsl(var(--primary))]' : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]'}`}>استلام من الفرع</button>
                  </div>
                  {!canDeliver && <p className="font-arabic text-[10px] leading-5 text-amber-700">التوصيل متاح حاليًا للدمام والخبر فقط؛ لذلك سيكون طلبك للاستلام من الفرع.</p>}
                </div>

                {fulfillmentMethod === 'delivery' && (
                  <div className="space-y-3 rounded-2xl border border-[hsl(var(--border))] p-3">
                    <p className="font-arabic text-[11px] font-bold text-[hsl(var(--primary))]">موعد التوصيل</p>
                    <label className="block font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]">تاريخ التوصيل
                      <input required type="date" min={new Date().toLocaleDateString('en-CA')} value={deliveryDate} onChange={(event) => setDeliveryDate(event.target.value)} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-3 font-sans text-sm outline-none" data-testid="input-delivery-date" />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => setDeliveryPeriod('morning')} className={`focus-ring rounded-xl border px-3 py-3 font-arabic text-[11px] font-bold ${deliveryPeriod === 'morning' ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary)/.05)] text-[hsl(var(--primary))]' : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]'}`}>صباحًا</button>
                      <button type="button" onClick={() => setDeliveryPeriod('evening')} data-testid="button-delivery-evening" className={`focus-ring rounded-xl border px-3 py-3 font-arabic text-[11px] font-bold ${deliveryPeriod === 'evening' ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary)/.05)] text-[hsl(var(--primary))]' : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]'}`}>مساءً</button>
                    </div>
                  </div>
                )}

                <div className="space-y-3 rounded-2xl border border-[hsl(var(--border))] p-3">
                  <div className="grid grid-cols-3 gap-2">
                    <button type="button" onClick={() => setPaymentMethod('online')} data-testid="button-pay-online" className={`focus-ring flex items-center justify-center gap-2 rounded-xl border px-3 py-3 transition ${paymentMethod === 'online' ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary)/.05)] text-[hsl(var(--primary))]' : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary)/.3)]'}`}>
                      <span className="font-arabic text-[11px] font-bold">دفع إلكتروني</span>
                    </button>
                    <button type="button" onClick={() => setPaymentMethod('cash_on_delivery')} data-testid="button-pay-cod" className={`focus-ring flex flex-col items-center justify-center rounded-xl border px-3 py-2.5 transition ${paymentMethod === 'cash_on_delivery' ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary)/.05)] text-[hsl(var(--primary))]' : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--primary)/.3)]'}`}>
                      <span className="font-arabic text-[11px] font-bold">الدفع عند الاستلام</span>
                      <span className="mt-0.5 font-arabic text-[9px]">رسوم إضافية 10 ر.س</span>
                    </button>
                    <button type="button" onClick={() => setPaymentMethod('wallet')} data-testid="button-pay-wallet" className={`focus-ring flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 transition ${paymentMethod === 'wallet' ? 'border-[#b88a24] bg-[#fff8dc] text-[#7a5914]' : 'border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))]'}`}><span className="font-arabic text-[11px] font-bold">استخدام رصيد المحفظة</span><span className="mt-0.5 font-arabic text-[9px]">{walletBalance.toFixed(2)} ر.س</span></button>
                  </div>
                  {paymentMethod === 'wallet' && quote && walletBalance < quote.total && <p className="mt-2 rounded-lg bg-amber-50 p-2 font-arabic text-[10px] text-amber-800">سيُستخدم رصيدك {formatPrice(walletBalance)}، وستدفع الفرق {formatPrice(Math.max(quote.total - walletBalance, 0))} إلكترونيًا.</p>}
                </div>

                {quoteError ? (
                  <div className="rounded-xl bg-red-50 p-3" data-testid="text-quote-error">
                    <p className="font-arabic text-xs font-bold text-red-700">{quoteError}</p>
                  </div>
                ) : quote ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between font-arabic text-sm"><span className="text-[hsl(var(--muted-foreground))]">إجمالي الكراتين</span><strong data-testid="text-total-cartons">{quote.totalCartons}</strong></div>
                    <div className="flex items-center justify-between font-arabic text-sm"><span className="text-[hsl(var(--muted-foreground))]">المجموع الفرعي</span><strong>{formatPrice(quote.subtotal)}</strong></div>
                    {quote.discountAmount > 0 && (
                      <div className="flex items-center justify-between font-arabic text-sm text-green-700"><span>الخصم</span><strong>-{formatPrice(quote.discountAmount)}</strong></div>
                    )}
                    <div className="flex items-center justify-between font-arabic text-sm"><span className="text-[hsl(var(--muted-foreground))]">{fulfillmentMethod === 'pickup' ? 'رسوم الاستلام' : 'رسوم التوصيل'}</span><strong>{quote.deliveryFee > 0 ? formatPrice(quote.deliveryFee) : 'مجاناً'}</strong></div>
                    {quote.cashOnDeliveryFee > 0 && (
                      <div className="flex items-center justify-between font-arabic text-sm text-amber-600"><span>رسوم الدفع عند الاستلام</span><strong>{formatPrice(quote.cashOnDeliveryFee)}</strong></div>
                    )}
                    <div className="mt-2 border-t border-[hsl(var(--border))] pt-2 flex items-center justify-between font-arabic text-sm"><span>{INVOICE_TAX_LABELS.beforeTax}</span><strong>{formatPrice(calculateInclusiveVat(quote.total).totalBeforeTax)}</strong></div>
                    <div className="flex items-center justify-between font-arabic text-sm"><span>{INVOICE_TAX_LABELS.vat}</span><strong>{formatPrice(calculateInclusiveVat(quote.total).vatAmount)}</strong></div>
                    <div className="flex items-center justify-between font-arabic text-base font-bold text-[hsl(var(--primary))]"><span>{INVOICE_TAX_LABELS.afterTax}</span><strong data-testid="text-cart-total">{formatPrice(quote.total)}</strong></div>
                  </div>
                ) : (
                  <div className="flex justify-center p-4">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-[hsl(var(--muted))] border-t-[hsl(var(--primary))]"></div>
                  </div>
                )}
                <p className="font-arabic text-[10px] leading-5 text-[hsl(var(--muted-foreground))]">الحد الأدنى يحدَّد لكل منتج على حدة · رسوم التوصيل محددة لكل منتج وتُضاف مرة واحدة لكل نوع منتج في السلة · الاستلام من الفرع مجاني.<br/>نطاق التوصيل الحالي: المنطقة الشرقية — الدمام والخبر</p>

                {customerProfile?.name && customerProfile.phone && customerProfile.city && (fulfillmentMethod === 'pickup' || (customerProfile.deliveryLatitude !== null && customerProfile.deliveryLongitude !== null)) ? (
                  <button disabled={submitting || quoting || !!quoteError || !quote} type="submit" data-testid="button-checkout" className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[hsl(var(--primary))] py-4 font-arabic text-sm font-bold text-[hsl(var(--primary-foreground))] transition hover:-translate-y-0.5 disabled:opacity-60">
                    <ArrowLeft className="h-4 w-4" />{submitting ? 'جارٍ إنشاء الطلب...' : (paymentMethod === 'cash_on_delivery' ? 'تأكيد الطلب (الدفع لاحقاً)' : 'متابعة الدفع')}
                  </button>
                ) : (
                  <div className="mt-4 rounded-2xl bg-[hsl(var(--muted))] p-4 text-center">
                    <p className="font-arabic text-xs text-[hsl(var(--muted-foreground))]">أكمل بياناتك وحدد مدينتك للمتابعة.</p>
                    <button type="button" onClick={onEditProfile} className="focus-ring mt-3 rounded-full bg-[hsl(var(--primary))] px-5 py-2.5 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))]">تعديل الملف الشخصي</button>
                  </div>
                )}
              </form>
            ) : (
              <div className="border-t border-[hsl(var(--border))] pt-5 text-center">
                <p className="font-arabic text-xs leading-6 text-[hsl(var(--muted-foreground))]">لإتمام الطلب، سجّل دخولك أولاً باستخدام رمز تحقق يصل إلى بريدك الإلكتروني.</p>
                <button type="button" onClick={onSignIn} className="focus-ring mt-4 w-full rounded-full bg-[hsl(var(--primary))] py-3.5 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))]">تسجيل الدخول للمتابعة</button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

function CustomerAuthModal({ open, onClose, onAuthenticated }: { open: boolean; onClose: () => void; onAuthenticated: (email: string) => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const requestCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api('/customer/request-otp', { method: 'POST', body: JSON.stringify({ email, name, phone }) });
      setStep('code');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر إرسال الرمز');
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = await api<{ authenticated: boolean; email: string }>('/customer/verify-otp', { method: 'POST', body: JSON.stringify({ email, code, name, phone, marketingConsent }) });
      onAuthenticated(result.email);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر التحقق من الرمز');
    } finally {
      setLoading(false);
    }
  };

  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[hsl(var(--foreground)/.45)] p-5 backdrop-blur-sm" dir="rtl">
    <section role="dialog" aria-modal="true" aria-label="تسجيل الدخول" className="w-full max-w-md rounded-[2rem] bg-[hsl(var(--card))] p-7 shadow-2xl">
      <div className="flex items-start justify-between gap-4"><div><p className="font-arabic text-xs font-bold text-[hsl(var(--accent-foreground))]">طلب آمن</p><h2 className="mt-2 font-arabic text-xl font-extrabold text-[hsl(var(--primary))]">{step === 'email' ? 'سجّل دخولك أولاً' : 'أدخل رمز التحقق'}</h2></div><button type="button" onClick={onClose} aria-label="إغلاق" className="focus-ring rounded-full border border-[hsl(var(--border))] p-2 text-[hsl(var(--primary))]"><X className="h-4 w-4" /></button></div>
      <p className="mt-4 font-arabic text-xs leading-7 text-[hsl(var(--muted-foreground))]">{step === 'email' ? 'سنرسل رمز دخول مكوناً من ستة أرقام إلى بريدك الإلكتروني عبر Resend.' : `تم إرسال الرمز إلى ${email}.`}</p>
      {step === 'email' ? <form onSubmit={requestCode} className="mt-6 space-y-4"><label className="block font-arabic text-xs font-bold text-[hsl(var(--primary))]">الاسم<input autoFocus required minLength={2} type="text" value={name} onChange={(event) => setName(event.target.value)} placeholder="الاسم الكامل" className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 py-3 font-arabic text-sm outline-none" /></label><label className="block font-arabic text-xs font-bold text-[hsl(var(--primary))]">رقم الهاتف<input required inputMode="tel" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="05xxxxxxxx" className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 py-3 font-sans text-sm outline-none" /></label><label className="block font-arabic text-xs font-bold text-[hsl(var(--primary))]">البريد الإلكتروني<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 py-3 font-sans text-sm outline-none" /></label><label className="flex items-start gap-3 rounded-xl bg-[hsl(var(--muted)/.6)] p-3 font-arabic text-[11px] leading-5 text-[hsl(var(--muted-foreground))]"><input type="checkbox" checked={marketingConsent} onChange={(event) => setMarketingConsent(event.target.checked)} className="mt-1 h-4 w-4 accent-[hsl(var(--primary))]" /><span>أوافق على التواصل معي لاحقًا لإخباري بالعروض والخدمات الجديدة.</span></label><button disabled={loading} type="submit" className="focus-ring mt-1 w-full rounded-xl bg-[hsl(var(--primary))] py-3.5 font-arabic text-sm font-bold text-[hsl(var(--primary-foreground))] disabled:opacity-60">{loading ? 'جارٍ إرسال الرمز...' : 'إرسال رمز التحقق'}</button></form> : <form onSubmit={verifyCode} className="mt-6"><label className="font-arabic text-xs font-bold text-[hsl(var(--primary))]">رمز التحقق<input autoFocus required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} placeholder="000000" className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 py-3 text-center font-sans text-xl tracking-[.45em] outline-none" /></label><button disabled={loading || code.length !== 6} type="submit" className="focus-ring mt-5 w-full rounded-xl bg-[hsl(var(--primary))] py-3.5 font-arabic text-sm font-bold text-[hsl(var(--primary-foreground))] disabled:opacity-60">{loading ? 'جارٍ التحقق...' : 'تأكيد وتسجيل الدخول'}</button><button type="button" onClick={() => { setStep('email'); setCode(''); setError(''); }} className="mt-3 w-full font-arabic text-xs font-bold text-[hsl(var(--primary))]">تعديل البيانات</button></form>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 font-arabic text-xs text-red-700">{error}</p>}
    </section>
  </div>;
}

function ProfileModal({ open, onClose, onLogout, onSaved }: { open: boolean; onClose: () => void; onLogout: () => void; onSaved: (profile: CustomerProfile) => void }) {
  const [profile, setProfile] = useState<CustomerProfile>({ email: '', name: '', phone: '', city: '', address: '', marketingConsent: false, deliveryLatitude: null, deliveryLongitude: null });
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [tab, setTab] = useState<'profile' | 'orders'>('profile');
  const [invoice, setInvoice] = useState<CustomerOrder | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingMarketingConsent, setSavingMarketingConsent] = useState(false);

  useEffect(() => {
    if (!open) return;
    Promise.all([api<CustomerProfile>('/customer/profile'), api<CustomerOrder[]>('/customer/orders')])
      .then(([nextProfile, nextOrders]) => { setProfile(nextProfile); setOrders(nextOrders); })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'تعذر تحميل بيانات الحساب'));
  }, [open]);

  if (!open) return null;

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const updated = await api<CustomerProfile>('/customer/profile', { method: 'PATCH', body: JSON.stringify(profile) });
      setProfile(updated);
      onSaved(updated);
      setSaved('تم حفظ الملف الشخصي.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر حفظ الملف الشخصي');
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    await api('/customer/logout', { method: 'POST' }).catch(() => undefined);
    onLogout();
    onClose();
  };

  const updateMarketingConsent = async (marketingConsent: boolean) => {
    const previousConsent = profile.marketingConsent;
    setProfile((current) => ({ ...current, marketingConsent }));
    setSavingMarketingConsent(true);
    setError('');
    setSaved('');
    try {
      const updated = await api<{ marketingConsent: boolean }>('/customer/marketing-consent', {
        method: 'PATCH',
        body: JSON.stringify({ marketingConsent }),
      });
      const updatedProfile = { ...profile, marketingConsent: updated.marketingConsent };
      setProfile(updatedProfile);
      onSaved(updatedProfile);
      setSaved(updated.marketingConsent ? 'تم تفعيل التواصل التسويقي.' : 'تم إلغاء التواصل التسويقي.');
    } catch (cause) {
      setProfile((current) => ({ ...current, marketingConsent: previousConsent }));
      setError(cause instanceof Error ? cause.message : 'تعذر حفظ تفضيل التواصل التسويقي');
    } finally {
      setSavingMarketingConsent(false);
    }
  };

  const isOtherCity = Boolean(profile.city && profile.city !== 'الدمام' && profile.city !== 'الخبر');

  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[hsl(var(--foreground)/.45)] p-5 backdrop-blur-sm" dir="rtl">
    <section role="dialog" aria-modal="true" aria-label="ملفي الشخصي" className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-[2rem] bg-[hsl(var(--card))] p-7 shadow-2xl">
      <div className="flex items-start justify-between"><div><p className="font-arabic text-xs font-bold text-[hsl(var(--accent-foreground))]">حسابي</p><h2 className="mt-2 font-arabic text-xl font-extrabold text-[hsl(var(--primary))]">ملفي الشخصي</h2></div><button type="button" onClick={onClose} className="focus-ring rounded-full border border-[hsl(var(--border))] p-2 text-[hsl(var(--primary))]"><X className="h-4 w-4" /></button></div>
      <div className="mt-6 flex gap-2 rounded-xl bg-[hsl(var(--muted))] p-1"><button type="button" onClick={() => setTab('profile')} className={`flex-1 rounded-lg py-2.5 font-arabic text-xs font-bold ${tab === 'profile' ? 'bg-[hsl(var(--card))] text-[hsl(var(--primary))] shadow-sm' : 'text-[hsl(var(--muted-foreground))]'}`}>الملف الشخصي</button><button type="button" onClick={() => setTab('orders')} className={`flex-1 rounded-lg py-2.5 font-arabic text-xs font-bold ${tab === 'orders' ? 'bg-[hsl(var(--card))] text-[hsl(var(--primary))] shadow-sm' : 'text-[hsl(var(--muted-foreground))]'}`}>طلباتي ({orders.length})</button></div>
      {tab === 'profile' ? <form onSubmit={save} className="mt-6 grid gap-4 sm:grid-cols-2"><label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">البريد الإلكتروني<input disabled value={profile.email} className="mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))] px-3 py-2.5 font-sans text-xs text-[hsl(var(--muted-foreground))]" /></label><label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">الاسم الكامل<input required value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-arabic text-xs outline-none" /></label><label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">رقم الجوال<input required inputMode="tel" value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-arabic text-xs outline-none" /></label><label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">المدينة<select required value={isOtherCity ? '__other' : profile.city} onChange={(event) => setProfile({ ...profile, city: event.target.value === '__other' ? 'أخرى' : event.target.value, address: '', deliveryLatitude: null, deliveryLongitude: null })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-arabic text-xs outline-none"><option value="">اختر المدينة</option><option value="الدمام">الدمام</option><option value="الخبر">الخبر</option><option value="__other">مدينة أخرى</option></select></label>{isOtherCity && <label className="sm:col-span-2 font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">اكتب اسم المدينة<input required minLength={2} maxLength={80} value={profile.city === 'أخرى' ? '' : profile.city} onChange={(event) => setProfile({ ...profile, city: event.target.value, address: '', deliveryLatitude: null, deliveryLongitude: null })} placeholder="مثال: الرياض" className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-arabic text-xs outline-none" /><span className="mt-2 block font-normal text-amber-700">للمدن الأخرى يتوفر الاستلام من الفرع فقط.</span></label>}{!isOtherCity && profile.city && <LocationPicker value={profile.deliveryLatitude !== null && profile.deliveryLongitude !== null ? { latitude: profile.deliveryLatitude, longitude: profile.deliveryLongitude } : null} onChange={({ latitude, longitude }) => setProfile({ ...profile, address: '', deliveryLatitude: latitude, deliveryLongitude: longitude })} />}<label className="flex items-start gap-3 rounded-xl bg-[hsl(var(--muted)/.6)] p-4 font-arabic text-[11px] leading-5 text-[hsl(var(--muted-foreground))] sm:col-span-2"><input data-testid="checkbox-marketing-consent" type="checkbox" checked={profile.marketingConsent} disabled={savingMarketingConsent} onChange={(event) => void updateMarketingConsent(event.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[hsl(var(--primary))] disabled:opacity-60" /><span><strong className="block text-xs text-[hsl(var(--primary))]">التواصل التسويقي</strong><span className="mt-1 block">أوافق على التواصل معي لإخباري بالعروض والخدمات الجديدة. يُحفظ هذا الخيار مباشرة ويمكنك تغييره في أي وقت.</span></span></label><div className="flex gap-2 sm:col-span-2"><button disabled={loading || profile.city === 'أخرى' || (!isOtherCity && (!profile.deliveryLatitude || !profile.deliveryLongitude))} type="submit" className="focus-ring rounded-xl bg-[hsl(var(--primary))] px-5 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))] disabled:opacity-60">{loading ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}</button><button type="button" onClick={() => void logout()} className="focus-ring rounded-xl border border-red-200 px-5 py-3 font-arabic text-xs font-bold text-red-700">تسجيل الخروج</button></div></form> : <div className="mt-5 space-y-3">{orders.length ? orders.map((order) => <article key={order.id} className="rounded-2xl border border-[hsl(var(--border))] p-4"><div className="flex items-start justify-between gap-3"><div><strong className="font-arabic text-sm text-[hsl(var(--primary))]">طلب #{order.id}</strong><p className="mt-1 font-arabic text-[11px] text-[hsl(var(--muted-foreground))]">{new Date(order.createdAt).toLocaleDateString('ar-SA')}</p>{order.customerCity && <p className="mt-1 font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">{order.customerCity} · {order.customerAddress}</p>}</div><span className={`rounded-full px-3 py-1 font-arabic text-[10px] font-bold ${order.paymentStatus === 'مدفوع' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>{order.paymentStatus}</span></div><div className="mt-3 border-t border-[hsl(var(--border))] pt-3"><OrderItemsList order={order} compact /></div><div className="mt-4 flex items-center justify-between"><span className="font-arabic text-xs text-[hsl(var(--muted-foreground))]">{order.status}</span><div className="flex items-center gap-3"><div className="text-left"><strong className="font-arabic text-xs text-[hsl(var(--primary))] block">{formatPrice(order.total)}</strong>{order.discountCode && <span className="font-arabic text-[9px] text-green-600 block">شامل الخصم</span>}</div><button type="button" onClick={() => setInvoice(order)} className="focus-ring font-arabic text-xs font-bold text-[hsl(var(--primary))]">الفاتورة</button></div></div></article>) : <p className="rounded-2xl bg-[hsl(var(--muted))] p-7 text-center font-arabic text-xs text-[hsl(var(--muted-foreground))]">لا توجد طلبات حتى الآن.</p>}{invoice && <section className="mt-5 rounded-2xl border-2 border-[hsl(var(--accent)/.65)] bg-[hsl(var(--background))] p-5"><div className="flex items-start justify-between"><div><p className="font-arabic text-xs font-bold text-[hsl(var(--accent-foreground))]">غيث</p><h3 className="mt-1 font-arabic text-lg font-extrabold text-[hsl(var(--primary))]">فاتورة طلب #{invoice.id}</h3></div><button type="button" onClick={() => window.print()} className="focus-ring rounded-xl border border-[hsl(var(--primary))] px-3 py-2 font-arabic text-xs font-bold text-[hsl(var(--primary))]">طباعة</button></div><div className="mt-5 space-y-2 border-y border-[hsl(var(--border))] py-4">{invoice.items.map((item) => <div key={item.productId} className="flex justify-between font-arabic text-xs"><span>{item.productName} × {item.quantity}</span><span>{formatPrice(Number(item.unitPrice) * item.quantity)}</span></div>)}</div><div className="mt-4 flex justify-between font-arabic text-sm font-extrabold text-[hsl(var(--primary))]"><span>الإجمالي المدفوع</span><span>{formatPrice(invoice.total)}</span></div></section>}</div>}
      {(error || saved) && <p className={`mt-4 rounded-xl px-4 py-3 font-arabic text-xs ${error ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>{error || saved}</p>}
    </section>
    {invoice && <ProfessionalInvoiceModal order={invoice} onClose={() => setInvoice(null)} />}
  </div>;
}

function CustomerOrdersPage({ onClose }: { onClose: () => void }) {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [invoice, setInvoice] = useState<CustomerOrder | null>(null);
  const [payingOrderId, setPayingOrderId] = useState<number | null>(null);

  useEffect(() => {
    api<CustomerOrder[]>('/customer/orders')
      .then(setOrders)
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'تعذر تحميل الطلبات'))
      .finally(() => setLoading(false));
  }, []);

  const resumePayment = async (orderId: number) => {
    setPayingOrderId(orderId);
    setError('');
    try {
      const { url } = await api<{ url: string }>('/payments/invoice', { method: 'POST', body: JSON.stringify({ orderId }) });
      window.location.assign(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر فتح رابط الدفع');
      setPayingOrderId(null);
    }
  };

  return <div className="fixed inset-0 z-[65] overflow-y-auto bg-[hsl(var(--background))]" dir="rtl">
    <header className="sticky top-0 z-10 border-b border-[hsl(var(--border))] bg-[hsl(var(--card)/.95)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4 sm:px-8"><Logo /><button type="button" onClick={onClose} className="focus-ring flex items-center gap-2 rounded-xl border border-[hsl(var(--border))] px-4 py-2.5 font-arabic text-xs font-bold text-[hsl(var(--primary))]"><ArrowLeft className="h-4 w-4" />العودة للمتجر</button></div>
    </header>
    <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
      <div className="mb-8"><p className="font-arabic text-xs font-bold text-[hsl(var(--accent-foreground))]">حسابك</p><h1 className="mt-2 font-arabic text-3xl font-extrabold text-[hsl(var(--primary))]">طلباتي</h1><p className="mt-3 font-arabic text-sm leading-7 text-[hsl(var(--muted-foreground))]">تابع حالة الطلب والدفع واطبع فواتير مشترياتك من مكان واحد.</p></div>
      {loading ? <div className="rounded-3xl bg-[hsl(var(--card))] p-12 text-center font-arabic text-sm text-[hsl(var(--muted-foreground))]">جارٍ تحميل طلباتك...</div> : error ? <div className="rounded-3xl bg-red-50 p-8 text-center font-arabic text-sm text-red-700" role="alert">{error}</div> : orders.length === 0 ? <div className="rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-12 text-center"><ClipboardList className="mx-auto h-10 w-10 text-[hsl(var(--accent))]" /><h2 className="mt-5 font-arabic text-lg font-bold text-[hsl(var(--primary))]">لا توجد طلبات حتى الآن</h2><p className="mt-2 font-arabic text-xs text-[hsl(var(--muted-foreground))]">ستظهر طلباتك هنا بعد إنشاء أول طلب.</p></div> : <div className="space-y-4">{orders.map((order) => <article key={order.id} className="rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5 sm:p-6"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div><strong className="font-arabic text-base text-[hsl(var(--primary))]">طلب #{order.id}</strong><p className="mt-1 font-arabic text-xs text-[hsl(var(--muted-foreground))]">{new Date(order.createdAt).toLocaleDateString('ar-SA')} · {order.items.length} منتجات</p></div><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[hsl(var(--muted))] px-3 py-1.5 font-arabic text-[10px] font-bold text-[hsl(var(--primary))]">{order.status}</span><span className={`rounded-full px-3 py-1.5 font-arabic text-[10px] font-bold ${order.paymentStatus === 'مدفوع' ? 'bg-green-50 text-green-700' : order.paymentStatus === 'فشل' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>{order.paymentStatus}</span></div></div><div className="mt-5 flex flex-col justify-between gap-4 border-t border-[hsl(var(--border))] pt-4 sm:flex-row sm:items-center"><div><strong className="font-arabic text-lg text-[hsl(var(--primary))]">{formatPrice(order.total)}</strong>{!!order.walletAmount && <p className="mt-1 font-arabic text-[10px] text-green-700">استُخدم {formatPrice(order.walletAmount)} من المحفظة · المتبقي {formatPrice(Math.max(order.total - order.walletAmount, 0))}</p>}{order.discountCode && <p className="mt-1 font-arabic text-[10px] text-green-600">خصم {order.discountCode} (-{formatPrice(order.discountAmount || 0)})</p>}</div><div className="flex flex-col gap-2 sm:flex-row">{order.paymentStatus !== 'مدفوع' && order.paymentMethod !== 'cash_on_delivery' && order.status !== 'ملغي' && <button type="button" disabled={payingOrderId !== null} onClick={() => void resumePayment(order.id)} className="focus-ring w-full rounded-xl bg-[hsl(var(--primary))] px-4 py-2.5 font-arabic text-xs font-bold text-white disabled:opacity-60 sm:w-auto">{payingOrderId === order.id ? 'جارٍ فتح الدفع...' : 'إكمال الدفع'}</button>}<button type="button" onClick={() => setInvoice(order)} className="focus-ring w-full rounded-xl border border-[hsl(var(--primary))] px-4 py-2.5 font-arabic text-xs font-bold text-[hsl(var(--primary))] sm:w-auto">عرض الفاتورة</button></div></div></article>)}</div>}
    </main>
    {invoice && <ProfessionalInvoiceModal order={invoice} onClose={() => setInvoice(null)} />}
  </div>;
}

function PaymentFeedback({ state, orderId, onClose, onOrders }: { state: 'success' | 'failed'; orderId?: number; onClose: () => void; onOrders: () => void }) {
  const success = state === 'success';
  return <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[hsl(var(--foreground)/.5)] p-5 backdrop-blur-sm" dir="rtl"><section role="alertdialog" aria-modal="true" className="w-full max-w-md rounded-[2rem] bg-[hsl(var(--card))] p-8 text-center shadow-2xl"><div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${success ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{success ? <Check className="h-8 w-8" /> : <X className="h-8 w-8" />}</div><h2 className="mt-5 font-arabic text-xl font-extrabold text-[hsl(var(--primary))]">{success ? 'تم الدفع بنجاح' : 'لم تكتمل عملية الدفع'}</h2><p className="mt-3 font-arabic text-sm leading-7 text-[hsl(var(--muted-foreground))]">{success ? `تم تأكيد طلبك${orderId ? ` رقم #${orderId}` : ''}، ويمكنك متابعة حالته من صفحة طلباتي.` : 'لم يتم خصم المبلغ أو لم نستطع تأكيد العملية. يمكنك المحاولة مرة أخرى من رابط الدفع.'}</p><div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse"><button type="button" onClick={onOrders} className="focus-ring flex-1 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))]">فتح طلباتي</button><button type="button" onClick={onClose} className="focus-ring flex-1 rounded-xl border border-[hsl(var(--border))] px-4 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary))]">متابعة التسوق</button></div></section></div>;
}

function OrderSummaryPage({ order, onBack, onPay }: { order: { id: number; total: number; subtotal?: number; discountCode?: string | null; discountPercentage?: number | null; discountAmount?: number; deliveryFee?: number; cashOnDeliveryFee?: number; walletAmount?: number; paymentMethod?: string; totalCartons?: number; customerName: string; customerPhone: string; items: CartLine[] }; onBack: () => void; onPay: () => Promise<void> }) {
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const pay = async () => { setPaying(true); setError(''); try { await onPay(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'تعذر فتح بوابة الدفع'); } finally { setPaying(false); } };
  const cashOnDelivery = order.paymentMethod === 'cash_on_delivery';
  return <div className="fixed inset-0 z-50 overflow-y-auto bg-[hsl(var(--background))]" dir="rtl"><header className="border-b border-[hsl(var(--border))] bg-[hsl(var(--card))]"><div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4 sm:px-8"><Logo /><button type="button" onClick={onBack} className="focus-ring flex items-center gap-2 rounded-xl border border-[hsl(var(--border))] px-4 py-2.5 font-arabic text-xs font-bold text-[hsl(var(--primary))]"><X className="h-4 w-4" />العودة للمتجر</button></div></header><main className="mx-auto grid max-w-5xl gap-7 px-5 py-10 sm:px-8 lg:grid-cols-[1.3fr_.7fr]"><section className="rounded-3xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6 sm:p-8"><p className="font-arabic text-xs font-bold text-[hsl(var(--accent-foreground))]">{cashOnDelivery ? 'تم استلام طلبك' : 'الخطوة الأخيرة'}</p><h1 className="mt-2 font-arabic text-2xl font-extrabold text-[hsl(var(--primary))]">ملخص الطلب #{order.id}</h1><p className="mt-3 font-arabic text-xs leading-7 text-[hsl(var(--muted-foreground))]">{cashOnDelivery ? 'تم تأكيد الطلب بنجاح، وسيكون الدفع عند الاستلام.' : 'راجِع تفاصيل الطلب ثم انتقل إلى صفحة الدفع الآمنة.'}</p><div className="mt-7 divide-y divide-[hsl(var(--border))] border-y border-[hsl(var(--border))]">{order.items.map((item) => <div key={item.id} className="flex items-center justify-between gap-4 py-4"><div><strong className="font-arabic text-sm text-[hsl(var(--primary))]">{item.name}</strong><p className="mt-1 font-arabic text-[11px] text-[hsl(var(--muted-foreground))]">{item.detail} · الكمية {item.quantity}</p></div><strong className="font-arabic text-xs">{formatPrice(item.price * item.quantity)}</strong></div>)}</div><div className="mt-6 grid gap-3 sm:grid-cols-2"><div className="rounded-2xl bg-[hsl(var(--muted))] p-4"><p className="font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">الاسم</p><p className="mt-1 font-arabic text-xs font-bold text-[hsl(var(--primary))]">{order.customerName}</p></div><div className="rounded-2xl bg-[hsl(var(--muted))] p-4"><p className="font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">الجوال</p><p className="mt-1 font-arabic text-xs font-bold text-[hsl(var(--primary))]">{order.customerPhone}</p></div></div></section><aside className="h-fit rounded-3xl bg-[hsl(var(--primary))] p-6 text-[hsl(var(--primary-foreground))] sm:p-7">
    <div className="mb-6 space-y-3">
      {order.totalCartons !== undefined && <div className="flex justify-between font-arabic text-xs"><span className="text-[hsl(var(--primary-foreground)/.72)]">إجمالي الكراتين</span><span>{order.totalCartons}</span></div>}
      {order.subtotal !== undefined && <div className="flex justify-between font-arabic text-xs"><span className="text-[hsl(var(--primary-foreground)/.72)]">المجموع الفرعي</span><span>{formatPrice(order.subtotal)}</span></div>}
      {order.discountCode && <div className="flex justify-between font-arabic text-xs text-green-300"><span>خصم كود {order.discountCode} ({order.discountPercentage}%)</span><span>-{formatPrice(order.discountAmount || 0)}</span></div>}
      {order.deliveryFee !== undefined && <div className="flex justify-between font-arabic text-xs"><span className="text-[hsl(var(--primary-foreground)/.72)]">رسوم التوصيل</span><span>{order.deliveryFee > 0 ? formatPrice(order.deliveryFee) : 'مجاناً'}</span></div>}
      {!!order.cashOnDeliveryFee && <div className="flex justify-between font-arabic text-xs text-amber-200"><span>رسوم الدفع عند الاستلام</span><span>{formatPrice(order.cashOnDeliveryFee)}</span></div>}
      <div className="flex justify-between font-arabic text-xs"><span>{INVOICE_TAX_LABELS.beforeTax}</span><span>{formatPrice(calculateInclusiveVat(order.total).totalBeforeTax)}</span></div>
      <div className="flex justify-between font-arabic text-xs"><span>{INVOICE_TAX_LABELS.vat}</span><span>{formatPrice(calculateInclusiveVat(order.total).vatAmount)}</span></div>
      <div className="flex justify-between font-arabic text-xs font-bold"><span>{INVOICE_TAX_LABELS.afterTax}</span><span>{formatPrice(order.total)}</span></div>
      {!!order.walletAmount && <><div className="flex justify-between font-arabic text-xs text-green-300"><span>المستخدم من المحفظة</span><span>-{formatPrice(order.walletAmount)}</span></div><div className="flex justify-between font-arabic text-sm font-bold"><span>المتبقي للدفع الإلكتروني</span><span>{formatPrice(Math.max(order.total - order.walletAmount, 0))}</span></div></>}
      <div className="my-3 border-t border-[hsl(var(--primary-foreground)/.18)]" />
    </div>
    <p className="font-arabic text-xs text-[hsl(var(--accent))]">{order.walletAmount ? 'المتبقي للدفع' : 'الإجمالي النهائي'}</p><strong className="mt-2 block font-arabic text-3xl">{formatPrice(order.walletAmount ? Math.max(order.total - order.walletAmount, 0) : order.total)}</strong><div className="my-6 border-t border-[hsl(var(--primary-foreground)/.18)]" /><p className="font-arabic text-xs leading-7 text-[hsl(var(--primary-foreground)/.72)]">{cashOnDelivery ? 'طلبك مؤكد، ويمكنك متابعة حالته من صفحة «طلباتي».' : 'سيتم اعتماد الدفع بعد إتمام العملية الآمنة عبر Moyasar.'}</p>{cashOnDelivery ? <button type="button" onClick={onBack} data-testid="button-cod-order-complete" className="focus-ring mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[hsl(var(--accent))] px-5 py-4 font-arabic text-sm font-bold text-[hsl(var(--accent-foreground))]"><Check className="h-4 w-4" />متابعة التسوق</button> : <button type="button" disabled={paying} onClick={() => void pay()} className="focus-ring mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[hsl(var(--accent))] px-5 py-4 font-arabic text-sm font-bold text-[hsl(var(--accent-foreground))] disabled:opacity-60"><ShoppingBag className="h-4 w-4" />{paying ? 'جارٍ فتح بوابة الدفع...' : order.walletAmount ? 'دفع الفرق عبر Moyasar' : 'الدفع عبر Moyasar'}</button>}{error && <p className="mt-4 rounded-xl bg-red-50 p-3 font-arabic text-xs text-red-700">{error}</p>}</aside></main></div>;
}

function MoyasarPaymentModal({ order, onClose, onPaid }: { order: { id: number; total: number }; onClose: () => void; onPaid: () => void }) {
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const initialize = async () => {
      try {
        const { publishableKey } = await api<{ publishableKey: string }>('/payments/config');
        if (cancelled) return;
        if (!window.Moyasar) throw new Error('تعذر تحميل بوابة الدفع');
        window.Moyasar.init({
          element: '.mysr-form',
          amount: Math.round(order.total * 100),
          currency: 'SAR',
          description: `طلب غيث #${order.id}`,
          publishable_api_key: publishableKey,
          methods: ['creditcard', 'stcpay'],
          callback_url: window.location.href,
          metadata: { order_id: String(order.id) },
          on_completed: async (payment: { id?: string; status?: string }) => {
            if (!payment.id || payment.status !== 'paid') {
              setError('لم تكتمل عملية الدفع. يمكنك المحاولة مرة أخرى.');
              return;
            }
            try {
              await api('/payments/verify', { method: 'POST', body: JSON.stringify({ orderId: order.id, paymentId: payment.id }) });
              onPaid();
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : 'تعذر اعتماد عملية الدفع');
            }
          },
        });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'تعذر تجهيز بوابة الدفع');
      }
    };
    void initialize();
    return () => { cancelled = true; };
  }, [order, onPaid]);

  return <div className="fixed inset-0 z-[70] overflow-y-auto bg-[hsl(var(--foreground)/.5)] p-5 backdrop-blur-sm" dir="rtl"><section className="mx-auto my-8 w-full max-w-lg rounded-[2rem] bg-[hsl(var(--card))] p-7 shadow-2xl"><div className="flex items-start justify-between"><div><p className="font-arabic text-xs font-bold text-[hsl(var(--accent-foreground))]">دفع آمن عبر ميسر</p><h2 className="mt-2 font-arabic text-xl font-extrabold text-[hsl(var(--primary))]">إتمام الدفع</h2><p className="mt-2 font-arabic text-xs text-[hsl(var(--muted-foreground))]">إجمالي الطلب: {formatPrice(order.total)}</p></div><button type="button" onClick={onClose} className="focus-ring rounded-full border border-[hsl(var(--border))] p-2 text-[hsl(var(--primary))]"><X className="h-4 w-4" /></button></div><div className="mysr-form mt-6" />{error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 font-arabic text-xs text-red-700">{error}</p>}</section></div>;
}


import { StoreContext } from './store-context';
import { BottomNav } from './components/bottom-nav';
import { OffersPage } from './pages/offers';
import { OrdersPage } from './pages/orders';
import { MorePage } from './pages/more';
import { WholesalePage } from './pages/wholesale';
import { FooterContentPage } from './pages/footer-content';
import { LegalContentPage } from './pages/legal-content';
import { LocationPicker } from './components/location-picker';

export function HomePage() {
  const { storeProducts, companies, addToCart } = useContext(StoreContext)!;
  const [searchQuery, setSearchQuery] = useState('');
  const [carouselPaused, setCarouselPaused] = useState(false);
  const productTrackRef = useRef<HTMLDivElement>(null);
  const [advertisements, setAdvertisements] = useState<Advertisement[]>([]);
  const [activeAdvertisement, setActiveAdvertisement] = useState(0);

  const activeCompanies = useMemo(() => {
    let filtered = companies.filter(c => c.isActive);
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(c => c.name.toLowerCase().includes(query));
    }
    return filtered.sort((a, b) => a.sortOrder - b.sortOrder);
  }, [companies, searchQuery]);

  const visibleProducts = useMemo(() => {
    let filtered = storeProducts;
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = storeProducts.filter((product) =>
        product.name.toLowerCase().includes(query) ||
        product.detail.toLowerCase().includes(query) ||
        (product.category && product.category.toLowerCase().includes(query))
      );
    }
    return filtered;
  }, [storeProducts, searchQuery]);

  const carouselProducts = useMemo(() => visibleProducts, [visibleProducts]);

  useEffect(() => {
    api<Advertisement[]>('/advertisements').then(setAdvertisements).catch(() => setAdvertisements([]));
  }, []);

  useEffect(() => {
    if (advertisements.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const interval = window.setInterval(() => setActiveAdvertisement((current) => (current + 1) % advertisements.length), 5000);
    return () => window.clearInterval(interval);
  }, [advertisements.length]);

  useEffect(() => {
    if (activeAdvertisement >= advertisements.length) setActiveAdvertisement(0);
  }, [activeAdvertisement, advertisements.length]);

  const moveProductCarousel = (direction: 'left' | 'right') => {
    const track = productTrackRef.current;
    if (!track) return;
    const firstProduct = track.firstElementChild as HTMLElement | null;
    const gap = Number.parseFloat(window.getComputedStyle(track).columnGap) || 16;
    const distance = (firstProduct?.getBoundingClientRect().width ?? 240) + gap;
    track.scrollBy({ left: direction === 'left' ? distance : -distance, behavior: 'smooth' });
  };

  useEffect(() => {
    if (carouselPaused || carouselProducts.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const interval = window.setInterval(() => {
      const track = productTrackRef.current;
      if (!track) return;
      const maxScroll = track.scrollWidth - track.clientWidth;
      if (track.scrollLeft >= maxScroll - 8) {
        track.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        moveProductCarousel('left');
      }
    }, 3000);
    return () => window.clearInterval(interval);
  }, [carouselPaused, carouselProducts.length]);

  return (
    <div className="pb-24 md:pb-0 bg-[hsl(var(--background))] min-h-screen">
      {/* Search Bar */}
      <section className="mx-auto max-w-7xl px-5 pt-8 sm:px-8">
        <div className="relative flex items-center w-full rounded-2xl bg-white shadow-sm ring-1 ring-[hsl(var(--border))] transition-shadow focus-within:shadow-md focus-within:ring-[hsl(var(--primary))]" dir="rtl">
          <Search className="absolute right-4 h-5 w-5 text-[hsl(var(--muted-foreground))]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن منتج أو شركة..."
            className="w-full rounded-2xl bg-transparent py-4 pl-12 pr-12 font-arabic text-sm outline-none placeholder:text-[hsl(var(--muted-foreground))]"
          />
          {searchQuery && (
            <button type="button" onClick={() => setSearchQuery('')} className="absolute left-4 p-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))]">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      <HomeBanner productCount={storeProducts.length} />

      {/* Products carousel */}
      {visibleProducts.length > 0 && (
        <section id="products-catalog" className="mx-auto max-w-7xl scroll-mt-28 px-5 pt-8 sm:px-8">
          <div className="mb-6 flex items-center justify-between" dir="rtl">
            <h2 className="font-arabic text-xl font-bold text-[hsl(var(--primary))]">{searchQuery ? 'نتائج المنتجات' : 'المنتجات'}</h2>
            <div className="flex items-center gap-2" dir="ltr">
              <button type="button" onClick={() => moveProductCarousel('left')} aria-label="تحريك المنتجات إلى اليسار" data-testid="button-products-left" className="focus-ring flex h-10 w-10 items-center justify-center rounded-full border border-[hsl(var(--border))] bg-white text-[hsl(var(--primary))] shadow-sm transition hover:border-[hsl(var(--primary)/.35)] hover:bg-[hsl(var(--muted))]">
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button type="button" onClick={() => moveProductCarousel('right')} aria-label="تحريك المنتجات إلى اليمين" data-testid="button-products-right" className="focus-ring flex h-10 w-10 items-center justify-center rounded-full border border-[hsl(var(--border))] bg-white text-[hsl(var(--primary))] shadow-sm transition hover:border-[hsl(var(--primary)/.35)] hover:bg-[hsl(var(--muted))]">
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>
          <div
            ref={productTrackRef}
            className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 scrollbar-hide"
            dir="ltr"
            onMouseEnter={() => setCarouselPaused(true)}
            onMouseLeave={() => setCarouselPaused(false)}
            onTouchStart={() => setCarouselPaused(true)}
            onTouchEnd={() => setCarouselPaused(false)}
            data-testid="products-carousel"
          >
            {carouselProducts.map((product) => (
              <div key={product.id} className="w-[72vw] min-w-[220px] max-w-[270px] shrink-0 snap-start sm:w-[250px]" dir="rtl">
                <ProductCard product={product} onAdd={addToCart} />
              </div>
            ))}
          </div>
        </section>
      )}

      {advertisements.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 pt-8 sm:px-8" aria-label="الإعلانات" data-testid="advertisements-section">
          <div className="mb-4 flex items-center justify-between" dir="rtl">
            <h2 className="font-arabic text-xl font-bold text-[hsl(var(--primary))]">جديد غيث</h2>
            {advertisements.length > 1 && <span className="font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">{activeAdvertisement + 1} / {advertisements.length}</span>}
          </div>
          <div className="relative overflow-hidden rounded-[1.75rem] bg-[hsl(var(--primary))] shadow-lg">
            {advertisements.map((advertisement, index) => {
              const content = (
                <>
                  <img src={advertisement.imageUrl} alt={advertisement.title} className="h-48 w-full object-cover sm:h-64 lg:h-80" />
                  <div className="absolute inset-0 bg-gradient-to-l from-[hsl(var(--primary)/.92)] via-[hsl(var(--primary)/.55)] to-transparent" />
                  <div className="absolute inset-y-0 right-0 flex w-[78%] flex-col justify-center p-6 text-white sm:w-[62%] sm:p-10">
                    <span className="mb-3 w-fit rounded-full bg-[hsl(var(--accent))] px-3 py-1 font-arabic text-[10px] font-bold text-[hsl(var(--accent-foreground))]">إعلان</span>
                    <h3 className="font-arabic text-xl font-extrabold leading-relaxed sm:text-3xl">{advertisement.title}</h3>
                    {advertisement.description && <p className="mt-2 line-clamp-2 font-arabic text-xs leading-6 text-white/80 sm:text-sm">{advertisement.description}</p>}
                  </div>
                </>
              );
              return <div key={advertisement.id} className={`${index === activeAdvertisement ? 'relative opacity-100' : 'pointer-events-none absolute inset-0 opacity-0'} transition-opacity duration-500`}>{advertisement.linkUrl ? <a href={advertisement.linkUrl} className="focus-ring block" aria-label={advertisement.title}>{content}</a> : content}</div>;
            })}
            {advertisements.length > 1 && <>
              <button type="button" onClick={() => setActiveAdvertisement((activeAdvertisement - 1 + advertisements.length) % advertisements.length)} aria-label="الإعلان السابق" className="focus-ring absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[hsl(var(--primary))] shadow"><ChevronLeft className="h-4 w-4" /></button>
              <button type="button" onClick={() => setActiveAdvertisement((activeAdvertisement + 1) % advertisements.length)} aria-label="الإعلان التالي" className="focus-ring absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[hsl(var(--primary))] shadow"><ChevronRight className="h-4 w-4" /></button>
              <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">{advertisements.map((advertisement, index) => <button key={advertisement.id} type="button" aria-label={`عرض الإعلان ${index + 1}`} onClick={() => setActiveAdvertisement(index)} className={`h-1.5 rounded-full transition-all ${index === activeAdvertisement ? 'w-6 bg-[hsl(var(--accent))]' : 'w-1.5 bg-white/70'}`} />)}</div>
            </>}
          </div>
        </section>
      )}

      {/* Brands Section */}
      {activeCompanies.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8 mt-4">
          <div className="mb-6 flex items-center justify-between" dir="rtl">
            <h2 className="font-arabic text-xl font-bold text-[hsl(var(--primary))]">{searchQuery ? 'الشركات المطابقة' : 'العلامات التجارية'}</h2>
          </div>
          
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8" dir="rtl">
            {activeCompanies.map(company => (
              <Link
                key={company.id}
                href={`/companies/${company.id}`}
                className="focus-ring group flex flex-col items-center gap-3 transition-all hover:-translate-y-1"
              >
                <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[hsl(var(--border))] transition-shadow group-hover:shadow-md">
                  {company.logoUrl ? (
                    <img src={company.logoUrl} alt={`شعار ${company.name}`} className="h-full w-full object-contain p-2 transition-transform duration-500 group-hover:scale-110" />
                  ) : (
                    <span className="font-arabic text-2xl font-extrabold text-[hsl(var(--primary))] opacity-80">{company.name.charAt(0)}</span>
                  )}
                </div>
                <span className="text-center font-arabic text-xs font-bold text-[hsl(var(--primary))] line-clamp-1">{company.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* No Results */}
      {searchQuery && visibleProducts.length === 0 && activeCompanies.length === 0 && (
        <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8 text-center" dir="rtl">
          <div className="rounded-3xl border border-[hsl(var(--border))] bg-white p-12 shadow-sm">
            <h3 className="font-arabic text-lg font-bold text-[hsl(var(--primary))]">لا توجد نتائج مطابقة</h3>
            <p className="mt-2 font-arabic text-sm text-[hsl(var(--muted-foreground))]">جرب البحث بكلمات أخرى.</p>
          </div>
        </section>
      )}
    </div>
  );
}

function CompanyProductsPage() {
  const { storeProducts, companies, addToCart } = useContext(StoreContext)!;
  const [, params] = useRoute('/companies/:id');
  const companyId = Number(params?.id);
  const company = companies.find((item) => item.id === companyId);
  const products = storeProducts.filter((product) => product.companyId === companyId);

  if (!company && companies.length === 0) {
    return <main className="flex min-h-[60dvh] items-center justify-center px-5 font-arabic text-sm text-[hsl(var(--primary))]" dir="rtl">جارٍ تحميل منتجات الشركة...</main>;
  }

  if (!company) {
    return (
      <main className="mx-auto flex min-h-[60dvh] max-w-xl flex-col items-center justify-center px-5 text-center" dir="rtl">
        <PackageCheck className="h-12 w-12 text-[hsl(var(--accent))]" />
        <h1 className="mt-5 font-arabic text-2xl font-extrabold text-[hsl(var(--primary))]">الشركة غير موجودة</h1>
        <Link href="/" className="focus-ring mt-7 rounded-full bg-[hsl(var(--primary))] px-7 py-3 font-arabic text-sm font-bold text-white">العودة إلى الرئيسية</Link>
      </main>
    );
  }

  return (
    <main className="min-h-[70dvh] bg-[hsl(var(--background))] pb-28 md:pb-16" dir="rtl">
      <section className="relative h-40 overflow-hidden bg-gradient-to-l from-[hsl(var(--primary))] to-[hsl(209_65%_30%)] px-5 pt-7 text-white sm:h-48 sm:px-8">
        <div className="absolute -left-16 -top-20 h-56 w-56 rounded-full border border-[hsl(var(--accent)/.25)]" />
        <div className="relative mx-auto max-w-5xl">
          <Link href="/#الشركات" className="focus-ring inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 font-arabic text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20">
            <ArrowLeft className="h-4 w-4 rotate-180" /> العودة إلى الشركات
          </Link>
        </div>
      </section>

      <section className="relative z-10 mx-auto -mt-20 max-w-5xl px-5 sm:-mt-24 sm:px-8">
        <div className="overflow-hidden rounded-[2rem] border border-[hsl(var(--border))] bg-white shadow-xl" data-testid="company-details-card">
          <div className="flex items-center gap-4 p-5 sm:gap-6 sm:p-7">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-white shadow-sm sm:h-24 sm:w-24">
              {company.logoUrl ? <img src={company.logoUrl} alt={`شعار ${company.name}`} className="h-full w-full object-contain p-2.5" /> : <span className="font-arabic text-3xl font-extrabold text-[hsl(var(--primary))]">{company.name.charAt(0)}</span>}
            </div>
            <div className="min-w-0">
              <p className="font-arabic text-[10px] font-bold text-[hsl(var(--accent-foreground))]">منتجات الشركة</p>
              <h1 className="mt-1 truncate font-arabic text-xl font-extrabold text-[hsl(var(--primary))] sm:text-3xl">{company.name}</h1>
              <p className="mt-1.5 font-arabic text-xs text-[hsl(var(--muted-foreground))]">{products.length} منتجات متاحة</p>
            </div>
          </div>

          <div className="grid grid-cols-2 divide-x divide-x-reverse divide-[hsl(var(--border))] border-t border-[hsl(var(--border))] bg-[hsl(var(--muted)/.45)]">
            <div className="px-2 py-4 text-center sm:px-4">
              <Truck className="mx-auto h-5 w-5 text-[hsl(var(--accent-foreground))]" />
              <p className="mt-2 font-arabic text-[9px] text-[hsl(var(--muted-foreground))] sm:text-[10px]">رسوم التوصيل</p>
              <strong className="mt-1 block font-arabic text-xs text-[hsl(var(--primary))] sm:text-sm" data-testid="company-delivery-fee">حسب المنتج</strong>
            </div>
            <div className="px-2 py-4 text-center sm:px-4">
              <ShoppingBag className="mx-auto h-5 w-5 text-[hsl(var(--accent-foreground))]" />
              <p className="mt-2 font-arabic text-[9px] text-[hsl(var(--muted-foreground))] sm:text-[10px]">الاستلام من الفرع</p>
              <strong className="mt-1 block font-arabic text-xs text-[hsl(var(--primary))] sm:text-sm" data-testid="company-free-delivery">مجاني</strong>
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-center gap-3 rounded-2xl bg-[hsl(var(--accent))] px-4 py-4 text-center text-[hsl(var(--accent-foreground))] shadow-sm" data-testid="company-free-delivery-banner">
          <Truck className="h-5 w-5 shrink-0" />
          <p className="font-arabic text-xs font-bold sm:text-sm">رسوم التوصيل تختلف حسب المنتج وتظهر في السلة قبل تأكيد الطلب</p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-10">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-arabic text-lg font-extrabold text-[hsl(var(--primary))]">منتجات {company.name}</h2>
          <span className="rounded-full bg-white px-3 py-1.5 font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))] shadow-sm">{products.length} منتجات</span>
        </div>
        {products.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
            {products.map((product) => <ProductCard key={product.id} product={product} onAdd={addToCart} />)}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-[3rem] border border-dashed border-[hsl(var(--border))] bg-white py-20 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[hsl(var(--muted))] text-[hsl(var(--primary))]"><PackageCheck className="h-10 w-10" strokeWidth={1.5} /></div>
            <h2 className="mt-6 font-arabic text-xl font-bold text-[hsl(var(--primary))]">لا توجد منتجات لهذه الشركة حالياً</h2>
            <p className="mt-3 max-w-md px-6 font-arabic text-sm leading-7 text-[hsl(var(--muted-foreground))]">اربط المنتجات بهذه الشركة من لوحة الإدارة، وستظهر هنا مباشرة.</p>
            <Link href="/" className="focus-ring mt-8 rounded-full bg-[hsl(var(--primary))] px-8 py-3.5 font-arabic text-sm font-bold text-white transition hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--accent-foreground))]">تصفح جميع المنتجات</Link>
          </div>
        )}
      </section>
    </main>
  );
}

function StoreApp() {
  const [activeCategory, setActiveCategory] = useState<'الكل' | Product['category']>('الكل');
  const [cartOpen, setCartOpen] = useState(false);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [notice, setNotice] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('0559187638');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [email, setEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState('');
  const [storeProducts, setStoreProducts] = useState<Product[]>(initialProducts);
  const [wholesaleProducts, setWholesaleProducts] = useState<Product[]>([]);
  const [customerEmail, setCustomerEmail] = useState<string | null>(null);
  const [customerSessionLoaded, setCustomerSessionLoaded] = useState(false);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const checkoutKeyRef = useRef(crypto.randomUUID());

  useEffect(() => {
    api<{ whatsappNumber: string; instagramUrl: string }>('/contact-settings').then((settings) => {
      setWhatsappNumber(settings.whatsappNumber);
      setInstagramUrl(settings.instagramUrl);
    }).catch(() => undefined);
  }, []);
  const [paymentFeedback, setPaymentFeedback] = useState<{ state: 'success' | 'failed'; orderId?: number } | null>(null);
  const [paymentReturn, setPaymentReturn] = useState<{ isSuccess: boolean; orderId?: number; invoiceId?: string } | null>(null);
  const [orderSummary, setOrderSummary] = useState<{ id: number; total: number; subtotal?: number; discountCode?: string | null; discountPercentage?: number | null; discountAmount?: number; deliveryFee?: number; cashOnDeliveryFee?: number; walletAmount?: number; paymentMethod?: string; totalCartons?: number; customerName: string; customerPhone: string; items: CartLine[] } | null>(null);
  const [location, setLocation] = useLocation();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [appliedDiscount, setAppliedDiscount] = useState<{ code: string; percentage: number; subtotal: number; discountAmount: number; total: number } | null>(null);

  useEffect(() => {
    if (location.startsWith('/admin')) return;
    try {
      const visitorKey = 'ghayth_visitor_id';
      const sessionKey = 'ghayth_session_id';
      let visitorId = localStorage.getItem(visitorKey);
      let sessionId = sessionStorage.getItem(sessionKey);
      if (!visitorId) {
        visitorId = crypto.randomUUID();
        localStorage.setItem(visitorKey, visitorId);
      }
      if (!sessionId) {
        sessionId = crypto.randomUUID();
        sessionStorage.setItem(sessionKey, sessionId);
      }
      const params = new URLSearchParams(window.location.search);
      const source = params.get('utm_source') ?? '';
      void fetch('/api/analytics/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ event: 'page_view', visitorId, sessionId, path: location, referrer: document.referrer, source }),
      }).catch(() => undefined);
    } catch {
      // Analytics must never interrupt shopping.
    }
  }, [location]);

  useEffect(() => {
    api<Product[]>('/products').then(setStoreProducts).catch(() => undefined);
    api<Product[]>('/wholesale/products').then(setWholesaleProducts).catch(() => undefined);
    api<Company[]>('/companies').then(setCompanies).catch(() => undefined);
    api<{ authenticated: boolean; email?: string }>('/customer/session').then((session) => {
      setCustomerSessionLoaded(true);
      if (session.authenticated && session.email) {
        setCustomerEmail(session.email);
      }
    }).catch(() => setCustomerSessionLoaded(true));
  }, []);

  useEffect(() => {
    if (customerEmail) {
      api<CustomerProfile>('/customer/profile').then(setCustomerProfile).catch(() => undefined);
    } else {
      setCustomerProfile(null);
    }
  }, [customerEmail]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('topup') || params.has('topupId')) return;
    const payment = (params.get('payment') ?? params.get('result') ?? '').toLowerCase();
    const status = (params.get('status') ?? '').toLowerCase();
    if (!payment && !status) return;

    const orderValue = Number(params.get('orderId') ?? params.get('order_id'));
    const orderId = Number.isInteger(orderValue) && orderValue > 0 ? orderValue : undefined;
    const invoiceId = params.get('invoiceId') ?? params.get('invoice_id') ?? (!orderId ? params.get('id') ?? undefined : undefined);
    const isSuccess = payment === 'success' || payment === 'paid' || status === 'paid' || status === 'success';
    setPaymentReturn({ isSuccess, orderId, invoiceId });
    window.history.replaceState({}, '', window.location.pathname);
  }, []);

  useEffect(() => {
    if (!paymentReturn || !customerSessionLoaded) return;

    const verifyPayment = async () => {
      if (!paymentReturn.isSuccess) {
        if (paymentReturn.orderId) {
          await api(`/payments/orders/${paymentReturn.orderId}/cancel`, { method: 'POST' }).catch(() => undefined);
        }
        setPaymentFeedback({ state: 'failed', orderId: paymentReturn.orderId });
        setPaymentReturn(null);
        return;
      }
      if (!paymentReturn.orderId && !paymentReturn.invoiceId) {
        setPaymentFeedback({ state: 'failed' });
        setPaymentReturn(null);
        return;
      }
      try {
        const result = await api<{ paid: boolean; orderId?: number }>('/payments/invoice/verify', {
          method: 'POST',
          body: JSON.stringify({ orderId: paymentReturn.orderId, invoiceId: paymentReturn.invoiceId }),
        });
        if (result.paid) {
          setOrderSummary(null);
          setCartOpen(false);
          setPaymentFeedback(null);
          setNotice(`تم تأكيد الدفع للطلب #${result.orderId ?? paymentReturn.orderId ?? ''}`);
          setLocation('/orders', { replace: true });
        } else {
          setPaymentFeedback({ state: 'failed', orderId: result.orderId ?? paymentReturn.orderId });
        }
      } catch {
        setPaymentFeedback({ state: 'failed', orderId: paymentReturn.orderId });
      } finally {
        setPaymentReturn(null);
      }
    };

    void verifyPayment();
  }, [customerSessionLoaded, paymentReturn]);

  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(''), 4000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [notice]);

  const addToCart = (product: Product) => {
    setLines((prev) => {
      const existing = prev.find((line) => line.id === product.id);
      if (existing) return prev.map((line) => line.id === product.id ? { ...line, quantity: line.quantity + 1 } : line);
      return [...prev, { ...product, quantity: product.minimumQuantity ?? 1 }];
    });
    setAppliedDiscount(null);
    setNotice(`تم إضافة ${product.name} إلى السلة`);
  };

  const changeQuantity = (id: Product['id'], delta: number) => {
    setLines((prev) => prev.flatMap((line) => {
      if (line.id !== id) return [line];
      const minimum = line.minimumQuantity ?? 1;
      if (delta < 0 && line.quantity <= minimum) return [];
      return [{ ...line, quantity: Math.max(minimum, line.quantity + delta) }];
    }));
    setAppliedDiscount(null);
  };

  const checkout = async (currentLines: CartLine[], customerName: string, customerPhone: string, customerCity: string, customerAddress: string, deliveryLatitude: number | null, deliveryLongitude: number | null, discountCode: string | undefined, paymentMethod: 'online' | 'cash_on_delivery' | 'wallet', fulfillmentMethod: 'delivery' | 'pickup', deliveryDate: string | null, deliveryPeriod: 'morning' | 'evening' | null) => {
    const order = await api<any>('/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName,
        customerPhone,
        customerCity,
        customerAddress,
        deliveryLatitude,
        deliveryLongitude,
        checkoutKey: checkoutKeyRef.current,
        discountCode: discountCode || null,
        paymentMethod: paymentMethod || 'online',
        fulfillmentMethod,
        deliveryDate,
        deliveryPeriod,
        items: currentLines.map((line) => ({ productId: Number(line.id), quantity: line.quantity })),
      }),
    });
    checkoutKeyRef.current = crypto.randomUUID();
    setLines([]);
    setCartOpen(false);
    if (order.paymentMethod === 'wallet' && order.paymentStatus === 'مدفوع') {
      setOrderSummary(null);
      setPaymentFeedback(null);
      setNotice(`تم تأكيد الطلب #${order.id} ودفعه من المحفظة`);
      setLocation('/orders');
      return;
    }
    setOrderSummary({
      id: order.id,
      total: order.total,
      subtotal: order.subtotal,
      discountCode: order.discountCode,
      discountPercentage: order.discountPercentage,
      discountAmount: order.discountAmount,
      deliveryFee: order.deliveryFee,
      cashOnDeliveryFee: order.cashOnDeliveryFee,
      paymentMethod: order.paymentMethod,
      walletAmount: order.walletAmount,
      totalCartons: order.totalCartons,
      customerName,
      customerPhone,
      items: currentLines
    });
  };

  const cartCount = lines.reduce((sum, line) => sum + line.quantity, 0);

  const storeContextValue = {
    cartLines: lines,
    cartCount,
    addToCart,
    updateQuantity: changeQuantity,
    customerEmail,
    customerProfile,
    openAuth: () => setAuthOpen(true),
    openProfile: () => setProfileOpen(true),
    openCart: () => setCartOpen(true),
    logout: async () => {
      await api('/customer/logout', { method: 'POST' }).catch(() => undefined);
      setCustomerEmail(null);
      setNotice('تم تسجيل الخروج.');
    },
    storeProducts,
    wholesaleProducts,
    companies,
    setNotice
  };

  return (
    <StoreContext.Provider value={storeContextValue}>
      <div className="page-shell relative min-h-screen bg-[hsl(var(--background))] font-sans selection:bg-[hsl(var(--accent)/.3)] selection:text-[hsl(var(--foreground))]">
        <div className={`topline items-center justify-center px-4 py-2 text-center ${location === '/' ? 'flex' : 'hidden md:flex'}`}>
          <p className="font-arabic font-bold flex items-center gap-2 text-[12px]"><Droplets className="h-3.5 w-3.5" />غيث | أفضل منصة لطلب توصيل المياه للمنازل</p>
        </div>

        <header className={`sticky top-0 z-40 border-b border-[hsl(var(--border))] bg-white/95 backdrop-blur-md nav-shadow ${location === '/' ? '' : 'hidden md:block'}`} dir="rtl">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
            <div className="flex-1 lg:hidden" aria-hidden="true" />

            <nav className="hidden flex-1 items-center gap-6 lg:flex">
              <Link href="/" className={`focus-ring font-arabic text-sm font-bold transition hover:text-[hsl(var(--accent))] ${location === '/' ? 'text-[hsl(var(--primary))]' : 'text-[hsl(var(--muted-foreground))]'}`}>الرئيسية</Link>
              <Link href="/offers" className={`focus-ring font-arabic text-sm font-bold transition hover:text-[hsl(var(--accent))] ${location === '/offers' ? 'text-[hsl(var(--primary))]' : 'text-[hsl(var(--muted-foreground))]'}`}>العروض</Link>
              <Link href="/wholesale" className={`focus-ring font-arabic text-sm font-bold transition hover:text-[hsl(var(--accent))] ${location === '/wholesale' ? 'text-[hsl(var(--primary))]' : 'text-[hsl(var(--muted-foreground))]'}`}>مبيعات الجملة</Link>
              <Link href="/orders" className={`focus-ring font-arabic text-sm font-bold transition hover:text-[hsl(var(--accent))] ${location === '/orders' ? 'text-[hsl(var(--primary))]' : 'text-[hsl(var(--muted-foreground))]'}`}>الطلبات</Link>
              <Link href="/more" className={`focus-ring font-arabic text-sm font-bold transition hover:text-[hsl(var(--accent))] ${location === '/more' ? 'text-[hsl(var(--primary))]' : 'text-[hsl(var(--muted-foreground))]'}`}>المزيد</Link>
            </nav>

            <Link href="/" className="focus-ring block shrink-0">
              <Logo />
            </Link>

            <div className="flex flex-1 items-center justify-end gap-3">
              {customerEmail ? (
                <button type="button" onClick={() => setProfileOpen(true)} className="focus-ring hidden h-11 w-11 items-center justify-center rounded-full bg-[hsl(var(--muted))] text-[hsl(var(--primary))] transition hover:bg-[hsl(var(--primary))] hover:text-white lg:flex"><UserRound className="h-5 w-5" strokeWidth={1.5} /></button>
              ) : (
                <button type="button" onClick={() => setAuthOpen(true)} className="focus-ring hidden h-11 items-center gap-2 rounded-full border border-[hsl(var(--border))] px-4 font-arabic text-xs font-bold text-[hsl(var(--primary))] transition hover:bg-[hsl(var(--muted))] lg:flex">تسجيل الدخول</button>
              )}

              <button type="button" aria-label={`سلة التسوق، ${cartCount} منتجات`} data-testid="button-open-cart" onClick={() => setCartOpen(true)} className="focus-ring relative flex h-11 w-11 items-center justify-center rounded-full bg-white text-[hsl(var(--primary))] shadow-sm ring-1 ring-[hsl(var(--border))] transition hover:-translate-y-0.5 hover:bg-[hsl(var(--muted))]">
                <ShoppingBag className="h-5 w-5" strokeWidth={1.5} />
                {cartCount > 0 && <span className="absolute -left-2 -top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-[hsl(var(--accent))] px-1 text-[11px] font-bold text-[hsl(var(--accent-foreground))] shadow-sm" data-testid="text-cart-count">{cartCount}</span>}
              </button>
            </div>
          </div>
        </header>

        <Switch>
          <Route path="/" component={HomePage} />
          <Route path="/companies/:id" component={CompanyProductsPage} />
          <Route path="/offers" component={OffersPage} />
          <Route path="/wholesale" component={WholesalePage} />
          <Route path="/orders" component={OrdersPage} />
          <Route path="/products/:id" component={ProductDetailPage} />
          <Route path="/wallet" component={MorePage} />
          <Route path="/tickets" component={MorePage} />
          <Route path="/more" component={MorePage} />
          <Route path="/delivery-options">{() => <FooterContentPage page="delivery-options" whatsappNumber={whatsappNumber} />}</Route>
          <Route path="/why-us">{() => <FooterContentPage page="why-us" whatsappNumber={whatsappNumber} />}</Route>
          <Route path="/contact">{() => <FooterContentPage page="contact" whatsappNumber={whatsappNumber} />}</Route>
          <Route path="/shipping">{() => <FooterContentPage page="shipping" whatsappNumber={whatsappNumber} />}</Route>
          <Route path="/privacy">{() => <LegalContentPage page="privacy" />}</Route>
          <Route path="/terms">{() => <LegalContentPage page="terms" />}</Route>
        </Switch>

        {location === '/' && <footer id="site-footer" className="border-t border-[hsl(var(--border))] bg-white text-[hsl(var(--foreground))]" dir="rtl">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1.5fr_1fr_1fr_1.5fr]">
          <div>
            <Logo />
            <p className="mt-6 max-w-xs font-arabic text-xs leading-7 text-[hsl(var(--muted-foreground))]">
              غيث.. منصة لتوصيل المياه بسهولة ووضوح، من لحظة الطلب وحتى التسليم بين يديك.
            </p>
            <div className="mt-8 flex gap-3">
              {instagramUrl ? <a href={instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="انستغرام" data-testid="button-social-instagram" className="focus-ring flex h-10 w-10 items-center justify-center rounded-full bg-[hsl(var(--muted))] text-[hsl(var(--primary))] transition hover:bg-[hsl(var(--primary))] hover:text-white"><Instagram className="h-5 w-5" /></a> : <button type="button" aria-label="انستغرام" data-testid="button-social-instagram" onClick={() => setNotice('رابط إنستقرام غير مضاف بعد')} className="focus-ring flex h-10 w-10 items-center justify-center rounded-full bg-[hsl(var(--muted))] text-[hsl(var(--primary))] transition hover:bg-[hsl(var(--primary))] hover:text-white"><Instagram className="h-5 w-5" /></button>}
              <a href={`https://wa.me/${whatsappNumber.replace(/\D/g, '').replace(/^0/, '966')}`} target="_blank" rel="noopener noreferrer" aria-label="واتساب" data-testid="button-social-whatsapp" className="focus-ring flex h-10 w-10 items-center justify-center rounded-full bg-[hsl(var(--muted))] text-[hsl(var(--primary))] transition hover:bg-[#25D366] hover:text-white"><WhatsAppIcon className="h-5 w-5" /></a>
            </div>
          </div>

          <div>
            <h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">روابط سريعة</h3>
            <div className="mt-6 flex flex-col gap-4">
              {[['الرئيسية', '/'], ['خيارات التوصيل', '/delivery-options'], ['لماذا نحن؟', '/why-us']].map(([label, href]) => (
                <Link key={href} href={href} data-testid={`link-footer-${href === '/' ? 'home' : href.slice(1)}`} className="focus-ring w-fit font-arabic text-xs text-[hsl(var(--muted-foreground))] transition hover:text-[hsl(var(--accent))]">{label}</Link>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">خدمة العملاء</h3>
            <div className="mt-6 flex flex-col gap-4 font-arabic text-xs text-[hsl(var(--muted-foreground))]">
              <Link href="/contact" data-testid="link-footer-contact" className="focus-ring w-fit text-right hover:text-[hsl(var(--accent))]">تواصل معنا</Link>
              <Link href="/shipping" data-testid="link-footer-shipping" className="focus-ring w-fit text-right hover:text-[hsl(var(--accent))]">الشحن والتوصيل</Link>
              <Link href="/privacy" data-testid="link-footer-privacy" className="focus-ring w-fit text-right hover:text-[hsl(var(--accent))]">سياسة الخصوصية</Link>
              <Link href="/terms" data-testid="link-footer-terms" className="focus-ring w-fit text-right hover:text-[hsl(var(--accent))]">شروط الاستخدام</Link>
            </div>
          </div>

          <div>
            <h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">موثوقية وأمان</h3>
            <p className="mt-6 font-arabic text-xs leading-7 text-[hsl(var(--muted-foreground))]">
              أسعار وباقات واضحة، عنوان توصيل محدد، ومتابعة لحالة الطلب حتى وصول المياه.
            </p>
            <div className="mt-6 flex items-center gap-3 rounded-2xl bg-[hsl(var(--muted))] p-4 font-arabic text-xs font-semibold text-[hsl(var(--primary))]">
              <ShieldCheck className="h-5 w-5 text-[hsl(var(--accent))]" /> توصيل نعتني به كل يوم
            </div>
          </div>
        </div>
        
        <div className="border-t border-[hsl(var(--border))]">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-5 py-6 font-arabic text-[11px] text-[hsl(var(--muted-foreground))] sm:flex-row sm:items-center sm:px-8">
            <span>© ٢٠٢٦ مؤسسة غيث للمياه والمرطبات. جميع الحقوق محفوظة.</span>
            <div className="flex flex-col gap-1 sm:items-end">
              <span>الرقم الوطني الموحد: <bdi className="font-sans font-bold">7054126102</bdi></span>
              <span>الرقم الضريبي: <bdi className="font-sans font-bold">314746852900003</bdi></span>
            </div>
          </div>
        </div>

      </footer>}

      <BottomNav />

      <a
        href={`https://wa.me/${whatsappNumber.replace(/\D/g, '').replace(/^0/, '966')}`}
        target="_blank"
        rel="noreferrer"
        aria-label="تواصل معنا عبر واتساب"
        data-testid="link-whatsapp"
        className="focus-ring fixed bottom-24 left-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl shadow-black/20 transition hover:-translate-y-1 hover:bg-[#20bd5a] md:bottom-7 md:left-7 md:h-16 md:w-16"
      >
        <WhatsAppIcon className="h-8 w-8 md:h-9 md:w-9" />
      </a>

      {notice && <div className="fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-sm items-center justify-center gap-2 rounded-2xl bg-[hsl(var(--primary))] px-4 py-3 font-arabic text-sm font-bold leading-6 text-white shadow-2xl md:inset-x-auto md:bottom-10 md:left-1/2 md:w-max md:max-w-[calc(100vw-2rem)] md:-translate-x-1/2 md:px-6 md:py-4" role="status" data-testid="status-toast"><Check className="h-5 w-5 shrink-0 text-[hsl(var(--accent))]" /><span className="min-w-0 break-words text-center">{notice}</span></div>}

      {cartCount > 0 && <button type="button" aria-label={`فتح السلة، ${cartCount} منتجات`} data-testid="button-floating-cart" onClick={() => setCartOpen(true)} className="focus-ring fixed bottom-24 left-4 z-30 hidden md:flex items-center gap-3 rounded-full bg-[hsl(var(--primary))] px-6 py-4 font-arabic text-sm font-bold text-white shadow-xl shadow-[hsl(var(--primary)/.3)] transition hover:-translate-y-1 hover:shadow-2xl hover:bg-[hsl(var(--accent))] hover:text-[hsl(var(--accent-foreground))]"><span className="relative"><ShoppingBag className="h-5 w-5" strokeWidth={2} /><span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[hsl(var(--accent))] px-1 text-[10px] text-[hsl(var(--accent-foreground))]">{cartCount}</span></span><span>عربة التسوق</span></button>}

      <CartDrawer lines={lines} open={cartOpen} onClose={() => setCartOpen(false)} onChangeQuantity={changeQuantity} onCheckout={checkout} authenticated={Boolean(customerEmail)} customerProfile={customerProfile} onSignIn={() => { setCartOpen(false); setAuthOpen(true); }} onEditProfile={() => { setCartOpen(false); setProfileOpen(true); }}  />
      <CustomerAuthModal open={authOpen} onClose={() => setAuthOpen(false)} onAuthenticated={(verifiedEmail) => { setCustomerEmail(verifiedEmail); setNotice('تم تسجيل دخولك بنجاح، يمكنك إتمام الطلب الآن.'); }} />
      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} onSaved={setCustomerProfile} onLogout={() => { setCustomerEmail(null); setNotice('تم تسجيل الخروج.'); }} />
      {paymentFeedback && <PaymentFeedback state={paymentFeedback.state} orderId={paymentFeedback.orderId} onClose={() => setPaymentFeedback(null)} onOrders={() => { setPaymentFeedback(null); setLocation('/orders'); }} />}
      {orderSummary && <OrderSummaryPage order={orderSummary} onBack={() => setOrderSummary(null)} onPay={async () => {
        const { url } = await api<{ url: string }>('/payments/invoice', { method: 'POST', body: JSON.stringify({ orderId: orderSummary.id }) });
        window.location.assign(url);
      }} />}
    </div>
    </StoreContext.Provider>
  );
}

const emptyAdminProduct: Omit<Product, 'id'> = {
  name: '',
  detail: '',
  price: 0,
  deliveryFee: 0,
  category: 'عبوات المياه',
  catalog: 'regular',
  visual: 'bottle',
  badge: '',
  imageUrl: '',
  isActive: true,
  companyId: null,
  minimumQuantity: 1,
};

function AdminLogin({ onSuccess }: { onSuccess: () => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api('/admin/login', { method: 'POST', body: JSON.stringify({ username, password }) });
      onSuccess();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر تسجيل الدخول');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-shell flex min-h-[100dvh] items-center justify-center p-5" dir="rtl">
      <section className="w-full max-w-md overflow-hidden rounded-[2rem] border border-[hsl(var(--border))] bg-[hsl(var(--card))] shadow-[0_30px_100px_hsl(213_58%_10%/.18)]">
        <div className="bg-[hsl(var(--primary))] p-8 text-[hsl(var(--primary-foreground))]">
          <Logo inverse />
          <p className="mt-7 font-arabic text-xs leading-7 text-[hsl(var(--primary-foreground)/.75)]">مساحة إدارة خاصة بمتجر غيث. سجّل الدخول لمتابعة المتجر والمنتجات والطلبات.</p>
        </div>
        <form onSubmit={submit} className="space-y-5 p-8">
          <div><label className="mb-2 block font-arabic text-xs font-bold text-[hsl(var(--primary))]">اسم المستخدم</label><input required autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} className="focus-ring w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 py-3 font-arabic text-sm outline-none" /></div>
          <div><label className="mb-2 block font-arabic text-xs font-bold text-[hsl(var(--primary))]">كلمة المرور</label><input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="focus-ring w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 py-3 font-arabic text-sm outline-none" /></div>
          {error && <p className="rounded-xl bg-red-50 px-4 py-3 font-arabic text-xs text-red-700" role="alert">{error}</p>}
          <button disabled={loading} type="submit" data-testid="button-admin-login" className="focus-ring flex w-full items-center justify-center gap-2 rounded-xl bg-[hsl(var(--primary))] py-3.5 font-arabic text-sm font-bold text-[hsl(var(--primary-foreground))] transition hover:bg-[hsl(213_58%_20%)] disabled:opacity-60"><LayoutDashboard className="h-4 w-4" />{loading ? 'جارٍ التحقق...' : 'دخول لوحة التحكم'}</button>
          <a href="/" className="block text-center font-arabic text-xs font-semibold text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))]">العودة إلى المتجر</a>
        </form>
      </section>
    </main>
  );
}

function AdminDashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<'overview' | 'settings' | 'advertisements' | 'companies' | 'products' | 'wholesale-products' | 'orders' | 'customers' | 'discount-codes'>('overview');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [adminCompanies, setAdminCompanies] = useState<Company[]>([]);
  const [adminDiscountCodes, setAdminDiscountCodes] = useState<DiscountCode[]>([]);
  const [adminAdvertisements, setAdminAdvertisements] = useState<Advertisement[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [adminCustomers, setAdminCustomers] = useState<AdminCustomer[]>([]);
  const [editing, setEditing] = useState<(Omit<Product, 'id'> & { id?: Product['id'] }) | null>(null);
  const [editingCompany, setEditingCompany] = useState<(Omit<Company, 'id'> & { id?: Company['id'] }) | null>(null);
  const [editingDiscountCode, setEditingDiscountCode] = useState<(Omit<DiscountCode, 'id'> & { id?: DiscountCode['id'] }) | null>(null);
  const [editingAdvertisement, setEditingAdvertisement] = useState<(Omit<Advertisement, 'id'> & { id?: Advertisement['id'] }) | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [adminWhatsappNumber, setAdminWhatsappNumber] = useState('0559187638');
  const [adminInstagramUrl, setAdminInstagramUrl] = useState('');
  const [retryingInvoiceId, setRetryingInvoiceId] = useState<number | null>(null);
  const [adminNotificationEmail, setAdminNotificationEmail] = useState('');
  const [invoiceRetryFeedback, setInvoiceRetryFeedback] = useState<{ orderId: number; state: 'success' | 'failed'; message: string } | null>(null);
  const [expandedAdminOrderId, setExpandedAdminOrderId] = useState<number | null>(null);

  const load = async () => {
    try {
      setError('');
      const [nextSummary, nextProducts, nextOrders, nextCustomers, nextCompanies, nextDiscountCodes, nextAdvertisements, contactSettings] = await Promise.all([
        api<Summary>('/admin/summary'),
        api<Product[]>('/admin/products'),
        api<Order[]>('/admin/orders'),
        api<AdminCustomer[]>('/admin/customers'),
        api<Company[]>('/admin/companies'),
        api<DiscountCode[]>('/admin/discount-codes').catch(() => []), // gracefully degrade if missing
        api<Advertisement[]>('/admin/advertisements'),
        api<{ whatsappNumber: string; instagramUrl: string; orderNotificationEmail?: string }>('/admin/contact-settings'),
      ]);
      setSummary({
        ...nextSummary,
        invoiceDeliveryFailures: nextSummary.invoiceDeliveryFailures ?? [],
        paymentMethodCounts: nextSummary.paymentMethodCounts ?? [],
        paymentCounts: nextSummary.paymentCounts ?? [],
        dailySales: nextSummary.dailySales ?? [],
        topProducts: nextSummary.topProducts ?? [],
        recentOrders: nextSummary.recentOrders ?? [],
        analytics: nextSummary.analytics ?? EMPTY_ANALYTICS,
      });
      setAdminProducts(nextProducts);
      setOrders(nextOrders);
      setAdminCustomers(nextCustomers);
      setAdminCompanies(nextCompanies);
      setAdminDiscountCodes(nextDiscountCodes);
      setAdminAdvertisements(nextAdvertisements);
      setAdminWhatsappNumber(contactSettings.whatsappNumber);
      setAdminInstagramUrl(contactSettings.instagramUrl);
      setAdminNotificationEmail(contactSettings.orderNotificationEmail ?? '');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر تحميل بيانات المتجر');
    }
  };

  const saveAdvertisement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingAdvertisement) return;
    setSaving(true);
    try {
      const { id, ...payload } = editingAdvertisement;
      await api(id ? `/admin/advertisements/${id}` : '/admin/advertisements', { method: id ? 'PATCH' : 'POST', body: JSON.stringify({ ...payload, isActive: payload.isActive ? 1 : 0 }) });
      setEditingAdvertisement(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر حفظ الإعلان');
    } finally {
      setSaving(false);
    }
  };

  const deleteAdvertisement = async (id: number) => {
    if (!window.confirm('هل تريد حذف هذا الإعلان؟')) return;
    try {
      await api(`/admin/advertisements/${id}`, { method: 'DELETE' });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر حذف الإعلان');
    }
  };

  useEffect(() => { void load(); }, []);

  const saveProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const { id, ...payload } = editing;
      await api(id ? `/admin/products/${id}` : '/admin/products', { method: id ? 'PATCH' : 'POST', body: JSON.stringify({ ...payload, isActive: payload.isActive ? 1 : 0 }) });
      setEditing(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر حفظ المنتج');
    } finally {
      setSaving(false);
    }
  };

  const saveDiscountCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingDiscountCode) return;
    setSaving(true);
    try {
      const { id, ...payload } = editingDiscountCode;
      await api(id ? `/admin/discount-codes/${id}` : '/admin/discount-codes', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
      setEditingDiscountCode(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر حفظ كود الخصم');
    } finally {
      setSaving(false);
    }
  };

  const deleteDiscountCode = async (id: number) => {
    if (!confirm('هل أنت متأكد من حذف كود الخصم هذا؟')) return;
    try {
      await api(`/admin/discount-codes/${id}`, { method: 'DELETE' });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر حذف كود الخصم');
    }
  };

  const deleteProduct = async (id: Product['id']) => {
    if (!window.confirm('هل تريد حذف هذا المنتج؟')) return;
    try {
      await api(`/admin/products/${id}`, { method: 'DELETE' });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر حذف المنتج');
    }
  };

  const saveCompany = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingCompany) return;
    setSaving(true);
    try {
      const { id, minimumCartons: _unusedMinimum, ...payload } = editingCompany as Company & { minimumCartons?: number };
      await api(id ? `/admin/companies/${id}` : '/admin/companies', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify({ ...payload, isActive: payload.isActive ? 1 : 0 })
      });
      setEditingCompany(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر حفظ الشركة');
    } finally {
      setSaving(false);
    }
  };

  const deleteCompany = async (id: Company['id']) => {
    if (!window.confirm('هل تريد حذف هذه الشركة؟')) return;
    try {
      await api(`/admin/companies/${id}`, { method: 'DELETE' });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر حذف الشركة');
    }
  };

  const uploadImage = async (file: File, type: 'product' | 'company' | 'advertisement') => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('اختر صورة JPG أو PNG أو WebP بحجم لا يتجاوز 5 ميجابايت');
      return;
    }
    setUploadingImage(true);
    setError('');
    try {
      const { uploadURL, objectPath } = await api<{ uploadURL: string; objectPath: string }>('/storage/product-images/request-url', { method: 'POST', body: JSON.stringify({ contentType: file.type, size: file.size }) });
      const response = await fetch(uploadURL, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!response.ok) throw new Error('تعذر رفع الصورة');

      if (type === 'product' && editing) {
        setEditing({ ...editing, imageUrl: `/api/storage${objectPath}` });
      } else if (type === 'company' && editingCompany) {
        setEditingCompany({ ...editingCompany, logoUrl: `/api/storage${objectPath}` });
      } else if (type === 'advertisement' && editingAdvertisement) {
        setEditingAdvertisement({ ...editingAdvertisement, imageUrl: `/api/storage${objectPath}` });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر رفع الصورة');
    } finally {
      setUploadingImage(false);
    }
  };

  const updateOrder = async (id: number, status: string) => {
    try {
      await api(`/admin/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر تحديث حالة الطلب');
    }
  };

  const retryInvoiceDelivery = async (orderId: number) => {
    setRetryingInvoiceId(orderId);
    setInvoiceRetryFeedback(null);
    try {
      const result = await api<
        { status: 'sent'; message: string }
        | { status: 'failed'; message: string; failure: Summary['invoiceDeliveryFailures'][number] }
      >(`/admin/orders/${orderId}/invoice/retry`, { method: 'POST' });
      if (result.status === 'sent') {
        setSummary((current) => current ? {
          ...current,
          invoiceDeliveryFailures: current.invoiceDeliveryFailures.filter((failure) => failure.id !== orderId),
        } : current);
        setInvoiceRetryFeedback({ orderId, state: 'success', message: result.message });
      } else {
        setSummary((current) => current ? {
          ...current,
          invoiceDeliveryFailures: current.invoiceDeliveryFailures.map((failure) => failure.id === orderId ? result.failure : failure),
        } : current);
        setInvoiceRetryFeedback({ orderId, state: 'failed', message: result.message });
      }
    } catch (cause) {
      setInvoiceRetryFeedback({
        orderId,
        state: 'failed',
        message: cause instanceof Error ? cause.message : 'تعذر إعادة إرسال الفاتورة',
      });
    } finally {
      setRetryingInvoiceId(null);
    }
  };

  const logout = async () => {
    await api('/admin/logout', { method: 'POST' }).catch(() => undefined);
    onLogout();
  };

  const navigation = [
    { id: 'overview' as const, label: 'نظرة عامة', icon: LayoutDashboard },
    { id: 'settings' as const, label: 'إعدادات التواصل', icon: WhatsAppIcon },
    { id: 'advertisements' as const, label: 'الإعلانات', icon: Megaphone },
    { id: 'companies' as const, label: 'الشركات', icon: Sparkles },
    { id: 'products' as const, label: 'المنتجات', icon: BarChart3 },
    { id: 'wholesale-products' as const, label: 'سوق الجملة', icon: PackageCheck },
    { id: 'discount-codes' as const, label: 'أكواد الخصم', icon: Zap },
    { id: 'orders' as const, label: 'الطلبات', icon: ClipboardList },
    { id: 'customers' as const, label: 'العملاء', icon: UsersRound },
  ];
  const maxDailyRevenue = Math.max(...(summary?.dailySales.map((day) => day.revenue) ?? []), 1);
  const analytics = summary?.analytics ?? EMPTY_ANALYTICS;
  const maxDailyTraffic = Math.max(...analytics.daily.map((day) => day.views), 1);
  const orderStatuses = summary?.statusCounts ?? [];

  return (
    <div className="admin-shell min-h-[100dvh] w-full max-w-full overflow-x-hidden bg-[hsl(var(--background))]" dir="rtl">
      <header className="border-b border-[hsl(var(--border))] bg-[hsl(var(--card))]">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8"><Logo /><div className="flex items-center gap-3"><a href="/" className="font-arabic text-xs text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))]">عرض المتجر</a><button type="button" onClick={logout} className="focus-ring flex items-center gap-2 rounded-xl border border-[hsl(var(--border))] px-3 py-2 font-arabic text-xs font-bold text-[hsl(var(--primary))] hover:bg-[hsl(var(--muted))]"><LogOut className="h-4 w-4" />خروج</button></div></div>
      </header>
      <div className="mx-auto grid w-full max-w-7xl gap-6 px-5 py-7 sm:px-8 lg:grid-cols-[220px_1fr]">
        <aside className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl bg-[hsl(var(--primary))] p-3 text-[hsl(var(--primary-foreground))] lg:min-h-[640px]">
          <div className="px-4 py-5"><p className="font-arabic text-xs text-[hsl(var(--accent))]">لوحة المتجر</p><h1 className="mt-2 font-arabic text-lg font-bold">إدارة غيث</h1></div>
          <nav className="flex flex-wrap gap-2 lg:flex-col lg:flex-nowrap">{navigation.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setTab(id)} className={`focus-ring flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-right font-arabic text-xs font-semibold transition ${tab === id ? 'bg-[hsl(var(--primary-foreground))] text-[hsl(var(--primary))]' : 'text-[hsl(var(--primary-foreground)/.75)] hover:bg-[hsl(var(--primary-foreground)/.12)]'}`}><Icon className="h-4 w-4" />{label}</button>)}</nav>
        </aside>
        <main className="w-full min-w-0 max-w-full overflow-hidden">
          <div className="mb-7"><p className="font-arabic text-xs font-bold text-[hsl(var(--muted-foreground))]">مرحباً بك</p><h2 className="mt-2 font-arabic text-2xl font-extrabold text-[hsl(var(--primary))]">{navigation.find((item) => item.id === tab)?.label}</h2></div>
          {error && <p className="mb-5 rounded-xl bg-red-50 px-4 py-3 font-arabic text-xs text-red-700" role="alert">{error}</p>}
           {tab === 'overview' && <div className="space-y-6">
              {(!!summary?.invoiceDeliveryFailures.length || invoiceRetryFeedback?.state === 'success') && <section className="rounded-2xl border border-red-200 bg-red-50 p-5" aria-live="polite">
                {invoiceRetryFeedback?.state === 'success' && <p className="mb-4 rounded-xl bg-green-100 px-4 py-3 font-arabic text-xs font-bold text-green-800" role="status" data-testid={`status-invoice-retry-${invoiceRetryFeedback.orderId}`}>{invoiceRetryFeedback.message} للطلب #{invoiceRetryFeedback.orderId}.</p>}
                {!!summary?.invoiceDeliveryFailures.length && <>
                <div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" /><div><h3 className="font-arabic text-sm font-bold text-red-800">فواتير تحتاج إلى متابعة</h3><p className="mt-1 font-arabic text-xs leading-6 text-red-700">تعذّر إرسال {summary.invoiceDeliveryFailures.length} فاتورة بعد 3 محاولات أو أكثر. لم يؤثر ذلك على تأكيد الطلب أو الدفع.</p></div></div>
                <div className="mt-4 divide-y divide-red-200">{summary.invoiceDeliveryFailures.map((failure) => <div key={failure.id} className="py-3 font-arabic text-xs" data-testid={`row-invoice-failure-${failure.id}`}><div className="flex flex-wrap items-center justify-between gap-3"><div><strong className="text-red-900">طلب #{failure.id}</strong><span className="mr-2 text-red-700">{failure.customerName}</span><div className="mt-1 text-red-700"><strong>{failure.attempts} محاولات</strong><span className="mr-2 font-sans text-[10px]">{failure.lastError}</span>{failure.nextAttemptAt && <div className="mt-1">المحاولة التالية: {new Date(failure.nextAttemptAt).toLocaleString("ar-SA")}</div>}</div></div><button type="button" onClick={() => void retryInvoiceDelivery(failure.id)} disabled={retryingInvoiceId !== null} className="focus-ring flex items-center gap-2 rounded-xl border border-red-300 bg-white px-3 py-2 font-arabic text-[11px] font-bold text-red-800 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60" data-testid={`button-retry-invoice-${failure.id}`}><RefreshCw className={`h-3.5 w-3.5 ${retryingInvoiceId === failure.id ? 'animate-spin' : ''}`} />{retryingInvoiceId === failure.id ? 'جارٍ الإرسال...' : 'إعادة إرسال الآن'}</button></div>{invoiceRetryFeedback?.orderId === failure.id && invoiceRetryFeedback.state === 'failed' && <p className="mt-2 rounded-lg bg-red-100 px-3 py-2 text-red-800" role="alert" data-testid={`status-invoice-retry-${failure.id}`}>{invoiceRetryFeedback.message}</p>}</div>)}</div>
                </>}
              </section>}
             <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[
               ['مبيعات مدفوعة', summary ? formatPrice(summary.revenue) : '—', ShoppingBag],
               ['الطلبات المدفوعة', summary?.paidOrders ?? '—', Check],
               ['متوسط قيمة الطلب', summary ? formatPrice(summary.averageOrder) : '—', BarChart3],
                ['إيراد الطلبات المكتملة', summary ? formatPrice(summary.completedRevenue) : '—', PackageCheck],
             ].map(([label, value, Icon]) => { const StatIcon = Icon as typeof BarChart3; return <section key={label as string} className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5"><div className="flex items-start justify-between"><div><p className="font-arabic text-[11px] text-[hsl(var(--muted-foreground))]">{label as string}</p><strong className="mt-3 block font-arabic text-2xl text-[hsl(var(--primary))]">{value as string | number}</strong></div><div className="rounded-xl bg-[hsl(var(--muted))] p-3 text-[hsl(var(--primary))]"><StatIcon className="h-5 w-5" /></div></div></section>; })}</div>
              <section className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6">
                <div><h3 className="font-arabic text-base font-bold text-[hsl(var(--primary))]">العملاء والتسويق</h3><p className="mt-1 font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">تشمل جميع الحسابات المسجلة، حتى لو لم ينشئ العميل طلبًا.</p></div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[
                  ['إجمالي العملاء', summary?.customers ?? '—', UserRound],
                  ['بيانات مكتملة', summary?.completeCustomerProfiles ?? '—', Check],
                  ['موافقون على التسويق', summary?.marketingConsentedCustomers ?? '—', Megaphone],
                  ['نسبة الموافقة', summary ? `${summary.marketingConsentRate}%` : '—', TrendingUp],
                ].map(([label, value, Icon]) => { const StatIcon = Icon as typeof UserRound; return <div key={label as string} className="rounded-2xl bg-[hsl(var(--muted)/.65)] p-4"><div className="flex items-center justify-between"><p className="font-arabic text-[11px] text-[hsl(var(--muted-foreground))]">{label as string}</p><StatIcon className="h-4 w-4 text-[hsl(var(--primary))]" /></div><strong className="mt-3 block font-arabic text-xl text-[hsl(var(--primary))]">{value as string | number}</strong></div>; })}</div>
              </section>
              <section className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-arabic text-base font-bold text-[hsl(var(--primary))]">إحصاءات الزوار</h3><p className="mt-1 font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">آخر 30 يومًا · بدون تخزين بيانات شخصية أو عناوين IP</p></div><span className="rounded-full bg-[hsl(var(--muted))] px-3 py-1.5 font-arabic text-[10px] font-bold text-[hsl(var(--primary))]">اليوم: {analytics.todayVisitors} زائر · {analytics.todayViews} مشاهدة</span></div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[
                  ['الزوار الفريدون', summary ? analytics.visitors : '—', UsersRound],
                  ['مشاهدات الصفحات', summary ? analytics.pageViews : '—', Eye],
                  ['الجلسات', summary ? analytics.sessions : '—', MonitorSmartphone],
                  ['التحويل إلى طلب', summary ? `${analytics.conversionRate}%` : '—', TrendingUp],
                ].map(([label, value, Icon]) => { const StatIcon = Icon as typeof BarChart3; return <div key={label as string} className="rounded-2xl bg-[hsl(var(--muted)/.65)] p-4"><div className="flex items-center justify-between"><p className="font-arabic text-[11px] text-[hsl(var(--muted-foreground))]">{label as string}</p><StatIcon className="h-4 w-4 text-[hsl(var(--primary))]" /></div><strong className="mt-3 block font-arabic text-xl text-[hsl(var(--primary))]">{value as string | number}</strong></div>; })}</div>
                <div className="mt-6 rounded-2xl border border-[hsl(var(--border))] p-5"><div className="flex items-center justify-between gap-3"><h4 className="font-arabic text-xs font-bold text-[hsl(var(--primary))]">الزيارات خلال آخر 7 أيام</h4><span className="font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">{analytics.orders} طلب خلال الفترة</span></div>{analytics.daily.length ? <div className="mt-6 flex h-36 items-end gap-3 border-b border-[hsl(var(--border))] pb-2">{analytics.daily.map((day) => <div key={day.date} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2 text-center"><div title={`${day.views} مشاهدة · ${day.visitors} زائر`} className="min-h-1 rounded-t-lg bg-[hsl(var(--accent))]" style={{ height: `${Math.max((day.views / maxDailyTraffic) * 100, 4)}%` }} /><span className="font-arabic text-[9px] text-[hsl(var(--muted-foreground))]">{new Date(`${day.date}T12:00:00`).toLocaleDateString('ar-SA', { weekday: 'short' })}</span></div>)}</div> : <p className="mt-5 rounded-xl bg-[hsl(var(--muted))] p-5 text-center font-arabic text-xs text-[hsl(var(--muted-foreground))]">سيظهر اتجاه الزيارات هنا بعد جمع البيانات.</p>}</div>
                <div className="mt-6 grid min-w-0 gap-6 xl:grid-cols-3">
                  <div className="min-w-0"><h4 className="font-arabic text-xs font-bold text-[hsl(var(--primary))]">الصفحات الأكثر زيارة</h4><div className="mt-3 min-w-0 divide-y divide-[hsl(var(--border))]">{analytics.topPages.length ? analytics.topPages.map((item) => <div key={item.path} className="flex min-w-0 items-center justify-between gap-3 py-3"><span dir="ltr" className="min-w-0 truncate font-sans text-[11px]">{item.path}</span><span className="shrink-0 font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">{item.views} مشاهدة</span></div>) : <p className="py-4 font-arabic text-xs text-[hsl(var(--muted-foreground))]">ستظهر البيانات بعد بدء الزيارات.</p>}</div></div>
                  <div className="min-w-0"><h4 className="font-arabic text-xs font-bold text-[hsl(var(--primary))]">مصادر الزيارات</h4><div className="mt-3 min-w-0 divide-y divide-[hsl(var(--border))]">{analytics.sources.length ? analytics.sources.map((item) => <div key={item.source} className="flex min-w-0 items-center justify-between gap-3 py-3"><span className="min-w-0 truncate font-sans text-[11px]">{item.source}</span><span className="shrink-0 font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">{item.visitors} زائر</span></div>) : <p className="py-4 font-arabic text-xs text-[hsl(var(--muted-foreground))]">لا توجد مصادر مسجلة بعد.</p>}</div></div>
                  <div className="min-w-0"><h4 className="font-arabic text-xs font-bold text-[hsl(var(--primary))]">الأجهزة المستخدمة</h4><div className="mt-3 min-w-0 space-y-3">{analytics.devices.length ? analytics.devices.map((item) => { const total = Math.max(analytics.pageViews, 1); return <div className="min-w-0" key={item.device}><div className="mb-1 flex min-w-0 justify-between font-arabic text-[11px]"><span>{item.device}</span><strong>{Math.round((item.views / total) * 100)}%</strong></div><div className="h-2 max-w-full overflow-hidden rounded-full bg-[hsl(var(--muted))]"><div className="h-full max-w-full rounded-full bg-[hsl(var(--primary))]" style={{ width: `${(item.views / total) * 100}%` }} /></div></div>; }) : <p className="py-4 font-arabic text-xs text-[hsl(var(--muted-foreground))]">لا توجد أجهزة مسجلة بعد.</p>}</div></div>
                </div>
              </section>
             <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[
               ['إجمالي الطلبات', summary?.orders ?? '—', ClipboardList],
               ['دفع إلكتروني معلّق', summary?.pendingPaymentOrders ?? '—', ShoppingBag],
               ['تحصيل عند الاستلام', summary?.codOutstandingOrders ?? '—', Truck],
               ['قيد الشحن', summary?.shippedOrders ?? '—', Truck],
               ['طلبات مكتملة', summary?.completedOrders ?? '—', PackageCheck],
               ['طلبات جديدة', summary?.newOrders ?? '—', Sparkles],
               ['طلبات ملغاة', summary?.cancelledOrders ?? '—', X],
               ['منتجات نشطة', summary?.activeProducts ?? '—', BarChart3],
             ].map(([label, value, Icon]) => { const StatIcon = Icon as typeof BarChart3; return <section key={label as string} className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5"><div className="flex items-start justify-between"><div><p className="font-arabic text-[11px] text-[hsl(var(--muted-foreground))]">{label as string}</p><strong className="mt-3 block font-arabic text-2xl text-[hsl(var(--primary))]">{value as string | number}</strong></div><div className="rounded-xl bg-[hsl(var(--muted))] p-3 text-[hsl(var(--primary))]"><StatIcon className="h-5 w-5" /></div></div></section>; })}</div>
              <div className="grid gap-6 xl:grid-cols-3">
                <section className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6"><h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">ملخص التحصيل</h3><div className="mt-4 space-y-3">{[['مبالغ عند الاستلام لم تُحصّل', summary ? formatPrice(summary.codOutstandingAmount) : '—'], ['إجمالي الخصومات للطلبات المدفوعة', summary ? formatPrice(summary.discounts) : '—']].map(([label, value]) => <div key={label} className="flex items-center justify-between gap-3 rounded-xl bg-[hsl(var(--muted)/.6)] px-4 py-3 font-arabic text-xs"><span className="text-[hsl(var(--muted-foreground))]">{label}</span><strong className="text-[hsl(var(--primary))]">{value}</strong></div>)}</div></section>
                <section className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6"><h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">طرق الدفع</h3><div className="mt-4 divide-y divide-[hsl(var(--border))]">{summary?.paymentMethodCounts.map((item) => <div key={item.method} className="flex justify-between py-3 font-arabic text-xs"><span>{item.method === 'cash_on_delivery' ? 'الدفع عند الاستلام' : item.method === 'wallet' ? 'المحفظة' : 'دفع إلكتروني'}</span><strong className="text-[hsl(var(--primary))]">{item.count}</strong></div>)}</div></section>
                <section className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6"><h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">الحالة المالية</h3><div className="mt-4 divide-y divide-[hsl(var(--border))]">{summary?.paymentCounts.map((item) => <div key={item.status} className="flex justify-between py-3 font-arabic text-xs"><span>{item.status}</span><strong className="text-[hsl(var(--primary))]">{item.count}</strong></div>)}</div></section>
              </div>
             <div className="grid gap-6 xl:grid-cols-[1.25fr_.75fr]">
               <section className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6"><div className="flex items-center justify-between"><h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">المبيعات خلال آخر ٧ أيام</h3><span className="font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">مدفوعات مؤكدة</span></div>{summary?.dailySales.length ? <div className="mt-7 flex h-44 items-end gap-3 border-b border-[hsl(var(--border))] pb-2">{summary.dailySales.map((day) => <div key={day.date} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2 text-center"><div title={formatPrice(day.revenue)} className="min-h-1 rounded-t-lg bg-[hsl(var(--primary))] transition hover:bg-[hsl(var(--accent-foreground))]" style={{ height: `${Math.max((day.revenue / maxDailyRevenue) * 100, 3)}%` }} /><span className="font-arabic text-[9px] text-[hsl(var(--muted-foreground))]">{new Date(`${day.date}T12:00:00`).toLocaleDateString('ar-SA', { weekday: 'short' })}</span></div>)}</div> : <p className="mt-6 rounded-xl bg-[hsl(var(--muted))] p-6 text-center font-arabic text-xs text-[hsl(var(--muted-foreground))]">ستظهر المبيعات اليومية هنا بعد وصول الطلبات المدفوعة.</p>}</section>
               <section className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6"><h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">حالة الطلبات</h3><div className="mt-5 space-y-3">{orderStatuses.map(({ status, count }) => { const width = Math.max((count / Math.max(summary?.orders ?? 0, 1)) * 100, count ? 6 : 0); return <div key={status}><div className="mb-1 flex justify-between font-arabic text-[11px]"><span>{status}</span><strong className="text-[hsl(var(--primary))]">{count}</strong></div><div className="h-2 overflow-hidden rounded-full bg-[hsl(var(--muted))]"><div className="h-full rounded-full bg-[hsl(var(--accent))]" style={{ width: `${width}%` }} /></div></div>; })}</div></section>
             </div>
             <div className="grid gap-6 xl:grid-cols-2">
               <section className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6"><h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">أفضل المنتجات مبيعاً</h3>{summary?.topProducts.length ? <div className="mt-4 divide-y divide-[hsl(var(--border))]">{summary.topProducts.map((product, index) => <div key={product.name} className="flex items-center justify-between gap-4 py-3"><div className="flex items-center gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-[hsl(var(--muted))] font-sans text-[11px] font-bold text-[hsl(var(--primary))]">{index + 1}</span><span className="font-arabic text-xs font-bold">{product.name}</span></div><div className="text-left"><strong className="block font-arabic text-xs text-[hsl(var(--primary))]">{formatPrice(product.revenue)}</strong><span className="font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">{product.quantity} وحدة</span></div></div>)}</div> : <p className="mt-5 font-arabic text-xs text-[hsl(var(--muted-foreground))]">لا توجد مبيعات مدفوعة بعد.</p>}</section>
               <section className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6"><h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">آخر الطلبات</h3>{summary?.recentOrders.length ? <div className="mt-4 divide-y divide-[hsl(var(--border))]">{summary.recentOrders.map((order) => <div key={order.id} className="flex items-center justify-between gap-4 py-3 font-arabic text-xs"><div><Link href={`/admin/orders/${order.id}`} data-testid={`link-recent-order-${order.id}`} className="focus-ring cursor-pointer font-bold text-[hsl(var(--primary))] underline-offset-4 hover:underline">طلب #{order.id}</Link><p className="mt-1 text-[10px] text-[hsl(var(--muted-foreground))]">{order.customerName} · {order.status}</p></div><div className="text-left"><strong className="block text-[hsl(var(--primary))]">{formatPrice(order.total)}</strong><span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[9px] font-bold ${order.paymentStatus === 'مدفوع' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>{order.paymentStatus}</span></div></div>)}</div> : <p className="mt-5 font-arabic text-xs leading-7 text-[hsl(var(--muted-foreground))]">لا توجد طلبات بعد.</p>}</section>
             </div>
           </div>}
          {tab === 'settings' && <form onSubmit={async (event) => { event.preventDefault(); setSaving(true); setError(''); try { const result = await api<{ whatsappNumber: string; instagramUrl: string; orderNotificationEmail?: string }>('/admin/contact-settings', { method: 'PATCH', body: JSON.stringify({ whatsappNumber: adminWhatsappNumber, instagramUrl: adminInstagramUrl, orderNotificationEmail: adminNotificationEmail.trim() }) }); setAdminWhatsappNumber(result.whatsappNumber); setAdminInstagramUrl(result.instagramUrl); setAdminNotificationEmail(result.orderNotificationEmail ?? ''); } catch (cause) { setError(cause instanceof Error ? cause.message : 'تعذر حفظ إعدادات التواصل'); } finally { setSaving(false); } }} className="max-w-xl space-y-5 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6">
            <div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white"><WhatsAppIcon className="h-7 w-7" /></div><div><h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">رقم واتساب خدمة العملاء</h3><p className="mt-1 font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">يظهر في زر التواصل الثابت داخل المتجر.</p></div></div>
            <label className="block font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">رقم الجوال<input required inputMode="tel" dir="ltr" value={adminWhatsappNumber} onChange={(event) => setAdminWhatsappNumber(event.target.value)} placeholder="05xxxxxxxx" className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 py-3 font-sans text-sm outline-none" /></label>
             <div className="border-t border-[hsl(var(--border))] pt-5"><div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-purple-600 via-pink-500 to-amber-400 text-white"><Instagram className="h-7 w-7" /></div><div><h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">حساب إنستقرام</h3><p className="mt-1 font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">يظهر في روابط التواصل أسفل المتجر.</p></div></div></div>
             <label className="block font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">رابط الحساب<input type="url" dir="ltr" value={adminInstagramUrl} onChange={(event) => setAdminInstagramUrl(event.target.value)} placeholder="https://www.instagram.com/username" className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 py-3 font-sans text-sm outline-none" /></label>
             <div className="border-t border-[hsl(var(--border))] pt-5"><h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">بريد إشعارات الطلبات</h3><p className="mt-1 font-arabic text-[10px] leading-5 text-[hsl(var(--muted-foreground))]">يستلم نسخة من فاتورة كل طلب مؤكد الدفع أو طلب دفع عند الاستلام، متضمنة المنتجات والكميات وملف PDF. رسائل تشغيلية فقط وليست تسويقية.</p></div>
             <label className="block font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">بريد إشعارات الطلبات<input type="email" dir="ltr" data-testid="input-order-notification-email" value={adminNotificationEmail} onChange={(event) => setAdminNotificationEmail(event.target.value)} placeholder="orders@example.com" className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-4 py-3 font-sans text-sm outline-none" /></label>
             {!adminNotificationEmail.trim() && <p data-testid="status-notification-email-empty" className="rounded-xl bg-amber-50 px-4 py-3 font-arabic text-[11px] leading-5 text-amber-800">لا يوجد مستلم محدد حالياً، لذلك لن تصل نسخة إدارية من الطلبات. يستمر إرسال الفاتورة للعميل كالمعتاد.</p>}
             <button disabled={saving} type="submit" data-testid="button-save-contact-settings" className="focus-ring flex cursor-pointer items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-5 py-3 font-arabic text-xs font-bold text-white disabled:opacity-60"><Save className="h-4 w-4" />{saving ? 'جارٍ الحفظ...' : 'حفظ إعدادات التواصل'}</button>
          </form>}
          {tab === 'advertisements' && <div className="space-y-5">
            <div className="flex items-center justify-between"><p className="font-arabic text-xs text-[hsl(var(--muted-foreground))]">{adminAdvertisements.length} إعلانات</p><button type="button" onClick={() => setEditingAdvertisement({ title: '', description: '', imageUrl: '', linkUrl: '', isActive: true, sortOrder: 0 })} className="focus-ring flex items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))]"><Plus className="h-4 w-4" />إضافة إعلان</button></div>
            {editingAdvertisement && <form onSubmit={saveAdvertisement} className="grid gap-4 rounded-2xl border border-[hsl(var(--accent)/.6)] bg-[hsl(var(--card))] p-5 sm:grid-cols-2">
              <h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))] sm:col-span-2">{editingAdvertisement.id ? 'تعديل الإعلان' : 'إضافة إعلان جديد'}</h3>
              <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">عنوان الإعلان<input required value={editingAdvertisement.title} onChange={(event) => setEditingAdvertisement({ ...editingAdvertisement, title: event.target.value })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-arabic text-xs outline-none" /></label>
              <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">الترتيب<input required type="number" min={0} value={editingAdvertisement.sortOrder} onChange={(event) => setEditingAdvertisement({ ...editingAdvertisement, sortOrder: Number(event.target.value) })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-sans text-xs outline-none" /></label>
              <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))] sm:col-span-2">النص المختصر<textarea rows={3} value={editingAdvertisement.description} onChange={(event) => setEditingAdvertisement({ ...editingAdvertisement, description: event.target.value })} className="focus-ring mt-2 w-full resize-y rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-arabic text-xs outline-none" /></label>
              <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))] sm:col-span-2">رابط الإعلان (اختياري)<input type="text" dir="ltr" placeholder="/offers أو https://example.com" value={editingAdvertisement.linkUrl ?? ''} onChange={(event) => setEditingAdvertisement({ ...editingAdvertisement, linkUrl: event.target.value })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-sans text-xs outline-none" /></label>
              <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))] sm:col-span-2">صورة الإعلان<input required={!editingAdvertisement.imageUrl} type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingImage} onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadImage(file, 'advertisement'); }} className="focus-ring mt-2 block w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2 font-arabic text-xs outline-none file:ml-3 file:rounded-lg file:border-0 file:bg-[hsl(var(--primary))] file:px-3 file:py-2 file:font-arabic file:text-xs file:font-bold file:text-[hsl(var(--primary-foreground))]" />{uploadingImage && <span className="mt-2 block text-[10px] text-[hsl(var(--accent-foreground))]">جارٍ رفع الصورة...</span>}{editingAdvertisement.imageUrl && <div className="mt-3 overflow-hidden rounded-xl border border-[hsl(var(--border))]"><img src={editingAdvertisement.imageUrl} alt="معاينة الإعلان" className="h-40 w-full object-cover" /></div>}</label>
              <label className="flex items-center gap-2 self-end pb-3 font-arabic text-xs font-bold text-[hsl(var(--primary))]"><input checked={editingAdvertisement.isActive} type="checkbox" onChange={(event) => setEditingAdvertisement({ ...editingAdvertisement, isActive: event.target.checked })} />عرض الإعلان في المتجر</label>
              <div className="flex gap-2 sm:col-span-2"><button disabled={saving || uploadingImage || !editingAdvertisement.imageUrl} type="submit" className="focus-ring flex items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))] disabled:opacity-50"><Save className="h-4 w-4" />{saving ? 'جارٍ الحفظ...' : 'حفظ الإعلان'}</button><button type="button" onClick={() => setEditingAdvertisement(null)} className="focus-ring rounded-xl border border-[hsl(var(--border))] px-4 py-3 font-arabic text-xs font-bold text-[hsl(var(--muted-foreground))]">إلغاء</button></div>
            </form>}
            <div className="grid gap-4 sm:grid-cols-2">{adminAdvertisements.map((advertisement) => <article key={advertisement.id} className="overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))]"><img src={advertisement.imageUrl} alt={advertisement.title} className="h-36 w-full object-cover" /><div className="p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">{advertisement.title}</h3><p className="mt-1 line-clamp-2 font-arabic text-[10px] leading-5 text-[hsl(var(--muted-foreground))]">{advertisement.description || 'بدون نص إضافي'}</p></div><span className={`shrink-0 rounded-full px-2 py-1 font-arabic text-[9px] font-bold ${advertisement.isActive ? 'bg-green-50 text-green-700' : 'bg-stone-100 text-stone-600'}`}>{advertisement.isActive ? 'ظاهر' : 'مخفي'}</span></div><div className="mt-4 flex items-center justify-between border-t border-[hsl(var(--border))] pt-3"><span className="font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">الترتيب: {advertisement.sortOrder}</span><div className="flex gap-1"><button type="button" aria-label={`تعديل ${advertisement.title}`} onClick={() => setEditingAdvertisement(advertisement)} className="focus-ring rounded-lg p-2 text-[hsl(var(--primary))] hover:bg-[hsl(var(--muted))]"><Pencil className="h-4 w-4" /></button><button type="button" aria-label={`حذف ${advertisement.title}`} onClick={() => void deleteAdvertisement(advertisement.id)} className="focus-ring rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button></div></div></div></article>)}</div>
            {adminAdvertisements.length === 0 && !editingAdvertisement && <div className="rounded-2xl border border-dashed border-[hsl(var(--border))] bg-white p-10 text-center"><Megaphone className="mx-auto h-9 w-9 text-[hsl(var(--accent))]" /><p className="mt-4 font-arabic text-sm font-bold text-[hsl(var(--primary))]">لا توجد إعلانات بعد</p><p className="mt-2 font-arabic text-xs text-[hsl(var(--muted-foreground))]">أضف أول إعلان ليظهر بين المنتجات والشركات.</p></div>}
          </div>}
          {tab === 'companies' && <div className="space-y-5">
             <div className="flex items-center justify-between"><p className="font-arabic text-xs text-[hsl(var(--muted-foreground))]">{adminCompanies.length} شركات في الكتالوج</p><button type="button" onClick={() => setEditingCompany({ name: '', logoUrl: '', isActive: true, sortOrder: 0 })} className="focus-ring flex items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))]"><Plus className="h-4 w-4" />إضافة شركة</button></div>
            {editingCompany && <form onSubmit={saveCompany} className="grid gap-4 rounded-2xl border border-[hsl(var(--accent)/.6)] bg-[hsl(var(--card))] p-5 sm:grid-cols-2"><h3 className="sm:col-span-2 font-arabic text-sm font-bold text-[hsl(var(--primary))]">{editingCompany.id ? 'تعديل شركة' : 'إضافة شركة جديدة'}</h3>
              <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">اسم الشركة<input required type="text" value={editingCompany.name} onChange={(event) => setEditingCompany({ ...editingCompany, name: event.target.value })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-arabic text-xs outline-none" /></label>
              <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">الترتيب<input required type="number" min={0} value={String(editingCompany.sortOrder)} onChange={(event) => setEditingCompany({ ...editingCompany, sortOrder: Number(event.target.value) })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-arabic text-xs outline-none" /></label>
              <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">شعار الشركة (اختياري)<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingImage} onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadImage(file, 'company'); }} className="focus-ring mt-2 block w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2 font-arabic text-xs outline-none file:ml-3 file:rounded-lg file:border-0 file:bg-[hsl(var(--primary))] file:px-3 file:py-2 file:font-arabic file:text-xs file:font-bold file:text-[hsl(var(--primary-foreground))]" />{uploadingImage && <span className="mt-2 block text-[10px] text-[hsl(var(--accent-foreground))]">جارٍ رفع الصورة...</span>}{editingCompany.logoUrl && <div className="mt-3 flex items-center gap-3"><img src={editingCompany.logoUrl} alt="معاينة شعار الشركة" className="h-14 w-14 rounded-lg object-contain bg-white" /><button type="button" onClick={() => setEditingCompany({ ...editingCompany, logoUrl: '' })} className="text-[10px] text-red-600">إزالة الشعار</button></div>}</label>
              <label className="flex items-center gap-2 self-end pb-3 font-arabic text-xs font-bold text-[hsl(var(--primary))]"><input checked={editingCompany.isActive} type="checkbox" onChange={(event) => setEditingCompany({ ...editingCompany, isActive: event.target.checked })} />نشطة (تعرض في المتجر)</label>
              <div className="flex gap-2 sm:col-span-2"><button disabled={saving} type="submit" className="focus-ring flex items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))]"><Save className="h-4 w-4" />{saving ? 'جارٍ الحفظ...' : 'حفظ الشركة'}</button><button type="button" onClick={() => setEditingCompany(null)} className="focus-ring rounded-xl border border-[hsl(var(--border))] px-4 py-3 font-arabic text-xs font-bold text-[hsl(var(--muted-foreground))]">إلغاء</button></div>
            </form>}
               <div className="overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))]"><div className="overflow-x-auto"><table className="w-full min-w-[640px] text-right"><thead className="bg-[hsl(var(--muted)/.6)]"><tr>{['الشركة', 'الترتيب', 'الحالة', 'إجراءات'].map((item) => <th key={item} className="px-5 py-4 font-arabic text-[11px] text-[hsl(var(--muted-foreground))]">{item}</th>)}</tr></thead><tbody>{adminCompanies.map((company) => <tr key={company.id} className="border-t border-[hsl(var(--border))]"><td className="px-5 py-4"><div className="flex items-center gap-3">{company.logoUrl ? <img src={company.logoUrl} alt="" className="h-8 w-8 rounded-md bg-white object-contain" /> : <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[hsl(var(--muted))] text-[10px] font-bold text-[hsl(var(--primary))]">{company.name.charAt(0)}</div>}<strong className="block font-arabic text-xs text-[hsl(var(--primary))]">{company.name}</strong></div></td><td className="px-5 py-4 font-arabic text-xs">{company.sortOrder}</td><td className="px-5 py-4"><span className={`rounded-full px-3 py-1 font-arabic text-[10px] font-bold ${company.isActive ? 'bg-green-50 text-green-700' : 'bg-stone-100 text-stone-600'}`}>{company.isActive ? 'نشط' : 'مخفي'}</span></td><td className="px-5 py-4"><div className="flex gap-2"><button type="button" aria-label={`تعديل ${company.name}`} title="تعديل الشركة" onClick={() => setEditingCompany(company)} className="focus-ring rounded-lg p-2 text-[hsl(var(--primary))] hover:bg-[hsl(var(--muted))]"><Pencil className="h-4 w-4" /></button><button type="button" aria-label={`حذف ${company.name}`} title="حذف الشركة" onClick={() => void deleteCompany(company.id)} className="focus-ring rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div></div>
          </div>}
          {(tab === 'products' || tab === 'wholesale-products') && <div className="space-y-5">
             <div className="flex items-center justify-between"><p className="font-arabic text-xs text-[hsl(var(--muted-foreground))]">{adminProducts.filter((product) => product.catalog === (tab === 'wholesale-products' ? 'wholesale' : 'regular')).length} منتجات في {tab === 'wholesale-products' ? 'سوق الجملة' : 'الكتالوج'}</p><button type="button" onClick={() => setEditing({ ...emptyAdminProduct, catalog: tab === 'wholesale-products' ? 'wholesale' : 'regular', category: tab === 'wholesale-products' ? 'مبيعات الجملة' : 'عبوات المياه', minimumQuantity: tab === 'wholesale-products' ? 10 : 1 })} className="focus-ring flex items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))]"><Plus className="h-4 w-4" />إضافة {tab === 'wholesale-products' ? 'منتج جملة' : 'منتج'}</button></div>
            {editing && <form onSubmit={saveProduct} className="grid gap-4 rounded-2xl border border-[hsl(var(--accent)/.6)] bg-[hsl(var(--card))] p-5 sm:grid-cols-2"><h3 className="sm:col-span-2 font-arabic text-sm font-bold text-[hsl(var(--primary))]">{editing.id ? 'تعديل منتج' : 'إضافة منتج جديد'}</h3>{[['name', 'اسم المنتج'], ['detail', 'الوصف المختصر'], ['price', 'سعر المنتج'], ['deliveryFee', 'سعر التوصيل'], ['badge', 'شارة اختيارية']].map(([key, label]) => { const numeric = key === 'price' || key === 'deliveryFee'; return <label key={key} className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">{label}<input required={key !== 'badge'} type={numeric ? 'number' : 'text'} min={numeric ? 0 : undefined} step={numeric ? '0.01' : undefined} value={String(editing[key as keyof typeof editing] ?? '')} onChange={(event) => setEditing({ ...editing, [key]: numeric ? Number(event.target.value) : event.target.value })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-arabic text-xs outline-none" />{key === 'deliveryFee' && <span className="mt-1 block text-[9px] font-normal">تُضاف مرة واحدة عند وجود هذا المنتج في طلب التوصيل. ضع 0 للتوصيل المجاني.</span>}</label>; })}
              <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">الحد الأدنى لهذا المنتج<input required type="number" min={1} max={1000} step={1} value={String(editing.minimumQuantity ?? 1)} onChange={(event) => setEditing({ ...editing, minimumQuantity: Number(event.target.value) })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-sans text-xs outline-none" /><span className="mt-1 block text-[9px] font-normal">أقل كمية يمكن للعميل إضافتها من هذا المنتج.</span></label>
              <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">الشركة (اختياري)<select value={editing.companyId ?? ''} onChange={(event) => setEditing({ ...editing, companyId: event.target.value ? Number(event.target.value) : null })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-arabic text-xs outline-none"><option value="">بدون شركة</option>{adminCompanies.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
              <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">التصنيف<select value={editing.category} onChange={(event) => setEditing({ ...editing, category: event.target.value })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-arabic text-xs outline-none">{(editing.catalog === 'wholesale' ? ['مبيعات الجملة'] : ['عبوات المياه', 'باقات السقيا', 'اشتراكات', 'عروض المياه']).map((value) => <option key={value}>{value}</option>)}</select></label>
              <label className="sm:col-span-2 font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">صورة المنتج<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingImage} onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadImage(file, 'product'); }} className="focus-ring mt-2 block w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2 font-arabic text-xs outline-none file:ml-3 file:rounded-lg file:border-0 file:bg-[hsl(var(--primary))] file:px-3 file:py-2 file:font-arabic file:text-xs file:font-bold file:text-[hsl(var(--primary-foreground))]" />{uploadingImage && <span className="mt-2 block text-[10px] text-[hsl(var(--accent-foreground))]">جارٍ رفع الصورة...</span>}{editing.imageUrl && <div className="mt-3 flex items-center gap-3"><img src={editing.imageUrl} alt="معاينة صورة المنتج" className="h-14 w-14 rounded-lg object-cover" /><button type="button" onClick={() => setEditing({ ...editing, imageUrl: '' })} className="text-[10px] text-red-600">إزالة الصورة</button></div>}</label>
              <label className="flex items-center gap-2 self-end pb-3 font-arabic text-xs font-bold text-[hsl(var(--primary))]"><input checked={editing.isActive} type="checkbox" onChange={(event) => setEditing({ ...editing, isActive: event.target.checked })} />عرض في المتجر</label>
              <div className="flex gap-2 sm:col-span-2"><button disabled={saving} type="submit" className="focus-ring flex items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))]"><Save className="h-4 w-4" />{saving ? 'جارٍ الحفظ...' : 'حفظ المنتج'}</button><button type="button" onClick={() => setEditing(null)} className="focus-ring rounded-xl border border-[hsl(var(--border))] px-4 py-3 font-arabic text-xs font-bold text-[hsl(var(--muted-foreground))]">إلغاء</button></div>
            </form>}
              <div className="overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))]"><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-right"><thead className="bg-[hsl(var(--muted)/.6)]"><tr>{['المنتج', 'الشركة', 'الحد الأدنى', 'سعر المنتج', 'سعر التوصيل', 'الحالة', 'إجراءات'].map((item) => <th key={item} className="px-5 py-4 font-arabic text-[11px] text-[hsl(var(--muted-foreground))]">{item}</th>)}</tr></thead><tbody>{adminProducts.filter((product) => product.catalog === (tab === 'wholesale-products' ? 'wholesale' : 'regular')).map((product) => <tr key={product.id} className="border-t border-[hsl(var(--border))]"><td className="px-5 py-4"><strong className="block font-arabic text-xs text-[hsl(var(--primary))]">{product.name}</strong><span className="mt-1 block font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">{product.detail}</span></td><td className="px-5 py-4 font-arabic text-xs text-[hsl(var(--muted-foreground))]">{product.companyId ? adminCompanies.find(c => c.id === product.companyId)?.name || '—' : '—'}</td><td className="px-5 py-4 font-arabic text-xs">{product.minimumQuantity ?? 1} كرتون</td><td className="px-5 py-4 font-arabic text-xs font-bold">{formatPrice(product.price)}</td><td className="px-5 py-4 font-arabic text-xs font-bold text-[hsl(var(--accent-foreground))]">{product.deliveryFee ? formatPrice(product.deliveryFee) : 'مجاني'}</td><td className="px-5 py-4"><span className={`rounded-full px-3 py-1 font-arabic text-[10px] font-bold ${product.isActive ? 'bg-green-50 text-green-700' : 'bg-stone-100 text-stone-600'}`}>{product.isActive ? 'معروض' : 'مخفي'}</span></td><td className="px-5 py-4"><div className="flex gap-2"><button type="button" aria-label={`تعديل ${product.name}`} title="تعديل المنتج" onClick={() => setEditing(product)} className="focus-ring rounded-lg p-2 text-[hsl(var(--primary))] hover:bg-[hsl(var(--muted))]"><Pencil className="h-4 w-4" /></button><button type="button" aria-label={`حذف ${product.name}`} title="حذف المنتج" onClick={() => void deleteProduct(product.id)} className="focus-ring rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div></div>
          </div>}
          {tab === 'customers' && <div className="overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))]">
            <div className="border-b border-[hsl(var(--border))] p-5"><p className="font-arabic text-xs text-[hsl(var(--muted-foreground))]">بيانات العملاء المسجلين. لا تستخدم بيانات التواصل التسويقي إلا لمن وافق على استقبال العروض.</p></div>
            {adminCustomers.length ? <>
              <div className="divide-y divide-[hsl(var(--border))] sm:hidden">{adminCustomers.map((customer) => <article key={customer.id} className="space-y-3 p-5"><div className="flex items-center justify-between gap-3"><Link href={`/admin/customers/${customer.id}`} data-testid={`link-admin-customer-mobile-${customer.id}`} className="focus-ring cursor-pointer font-arabic text-sm font-bold text-[hsl(var(--primary))] underline-offset-4 hover:underline">{customer.name || '—'}</Link><span className={`shrink-0 rounded-full px-3 py-1 font-arabic text-[10px] font-bold ${customer.marketingConsent ? 'bg-green-50 text-green-700' : 'bg-stone-100 text-stone-600'}`}>{customer.marketingConsent ? 'موافق للتسويق' : 'غير موافق للتسويق'}</span></div><a href={`tel:${customer.phone}`} dir="ltr" className="block w-fit font-sans text-xs font-bold text-[hsl(var(--primary))] underline">{customer.phone || '—'}</a><a href={`mailto:${customer.email}`} dir="ltr" className="block break-all font-sans text-xs text-[hsl(var(--muted-foreground))] underline">{customer.email}</a><p className="font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">آخر تحديث: {new Date(customer.updatedAt).toLocaleDateString('ar-SA')}</p></article>)}</div>
              <div className="hidden overflow-x-auto sm:block"><table className="w-full min-w-[760px] text-right"><thead className="bg-[hsl(var(--muted)/.6)]"><tr>{['الاسم', 'رقم الهاتف', 'البريد الإلكتروني', 'التواصل التسويقي', 'آخر تحديث'].map((item) => <th key={item} className="px-5 py-4 font-arabic text-[11px] text-[hsl(var(--muted-foreground))]">{item}</th>)}</tr></thead><tbody>{adminCustomers.map((customer) => <tr key={customer.id} className="border-t border-[hsl(var(--border))]"><td className="px-5 py-4 font-arabic text-xs font-bold text-[hsl(var(--primary))]"><Link href={`/admin/customers/${customer.id}`} data-testid={`link-admin-customer-${customer.id}`} className="focus-ring cursor-pointer underline-offset-4 hover:underline">{customer.name || '—'}</Link></td><td className="px-5 py-4 font-sans text-xs" dir="ltr">{customer.phone || '—'}</td><td className="px-5 py-4 font-sans text-xs" dir="ltr">{customer.email}</td><td className="px-5 py-4"><span className={`rounded-full px-3 py-1 font-arabic text-[10px] font-bold ${customer.marketingConsent ? 'bg-green-50 text-green-700' : 'bg-stone-100 text-stone-600'}`}>{customer.marketingConsent ? 'موافق' : 'غير موافق'}</span></td><td className="px-5 py-4 font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">{new Date(customer.updatedAt).toLocaleDateString('ar-SA')}</td></tr>)}</tbody></table></div>
            </> : <div className="p-10 text-center"><UsersRound className="mx-auto h-8 w-8 text-[hsl(var(--accent))]" /><p className="mt-4 font-arabic text-sm font-bold text-[hsl(var(--primary))]">لا يوجد عملاء مسجلون بعد</p></div>}
          </div>}
          {tab === 'orders' && <div className="overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))]">
            <div className="border-b border-[hsl(var(--border))] p-5"><p className="font-arabic text-xs text-[hsl(var(--muted-foreground))]">تابع حالات الطلب والدفع واضغط على عرض التفاصيل لرؤية المنتجات والعنوان.</p></div>
            {orders.length ? <div className="divide-y divide-[hsl(var(--border))]">{orders.map((order) => {
              const expanded = expandedAdminOrderId === order.id;
              return <article key={order.id} className="p-5" data-testid={`card-admin-order-${order.id}`}>
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div><Link href={`/admin/orders/${order.id}`} data-testid={`link-admin-order-${order.id}`} className="focus-ring cursor-pointer font-arabic text-sm font-bold text-[hsl(var(--primary))] underline-offset-4 hover:text-[hsl(var(--accent-foreground))] hover:underline">طلب #{order.id}</Link><p className="mt-1 font-arabic text-[11px] text-[hsl(var(--muted-foreground))]">{order.customerName} · {order.customerPhone}</p></div>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <strong className="font-arabic text-xs">{formatPrice(order.total)}</strong>
                    <span className={`rounded-full px-3 py-1 font-arabic text-[10px] font-bold ${order.paymentStatus === 'مدفوع' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>{order.paymentStatus}</span>
                    <select aria-label={`تغيير حالة الطلب ${order.id}`} data-testid={`select-order-status-${order.id}`} value={order.status} onChange={(event) => void updateOrder(order.id, event.target.value)} className="focus-ring rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2 font-arabic text-xs outline-none">{['بانتظار الدفع', 'جديد', 'قيد التجهيز', 'تم الشحن', 'مكتمل', 'ملغي'].map((status) => <option key={status}>{status}</option>)}</select>
                    <button type="button" onClick={() => setExpandedAdminOrderId(expanded ? null : order.id)} aria-expanded={expanded} data-testid={`button-order-details-${order.id}`} className="focus-ring flex items-center gap-1 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--muted))] px-3 py-2 font-arabic text-xs font-bold text-[hsl(var(--primary))]">
                      {expanded ? 'إخفاء التفاصيل' : 'عرض التفاصيل'}<ChevronLeft className={`h-4 w-4 transition-transform ${expanded ? '-rotate-90' : ''}`} />
                    </button>
                  </div>
                </div>
                {expanded && <div className="mt-5 space-y-4 border-t border-[hsl(var(--border))] pt-5" data-testid={`details-admin-order-${order.id}`}>
                  <div className="rounded-xl bg-[hsl(var(--muted)/.55)] p-4">
                    <p className="font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]">عنوان التوصيل</p>
                    <p className="mt-1 font-arabic text-xs leading-6 text-[hsl(var(--primary))]">{order.fulfillmentMethod === 'pickup' ? `${order.customerCity ?? ''} · استلام من الفرع` : order.customerCity || 'لم تُسجل مدينة'}</p>
                    {order.deliveryLatitude !== null && order.deliveryLatitude !== undefined && order.deliveryLongitude !== null && order.deliveryLongitude !== undefined && <a href={`https://www.openstreetmap.org/?mlat=${order.deliveryLatitude}&mlon=${order.deliveryLongitude}#map=18/${order.deliveryLatitude}/${order.deliveryLongitude}`} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 font-arabic text-xs font-bold text-[hsl(var(--primary))] underline"><MapPin className="h-4 w-4" />فتح موقع التوصيل على OpenStreetMap</a>}
                  </div>
                  <div className="overflow-hidden rounded-xl border border-[hsl(var(--border))]">
                    <div className="grid grid-cols-[1fr_auto_auto] gap-3 bg-[hsl(var(--muted))] px-4 py-3 font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]"><span>المنتج</span><span>الكمية</span><span>الإجمالي</span></div>
                    {order.items.length ? order.items.map((item) => <div key={`${order.id}-${item.productId}`} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 border-t border-[hsl(var(--border))] px-4 py-3 font-arabic text-xs"><strong className="text-[hsl(var(--primary))]">{item.productName}</strong><span>× {item.quantity}</span><span className="font-bold">{formatPrice(Number(item.unitPrice) * item.quantity)}</span></div>) : <p className="px-4 py-4 font-arabic text-xs text-[hsl(var(--muted-foreground))]">لا توجد أصناف مسجلة لهذا الطلب.</p>}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="flex justify-between rounded-xl border border-[hsl(var(--border))] px-4 py-3 font-arabic text-xs"><span className="text-[hsl(var(--muted-foreground))]">طريقة الاستلام</span><strong>{order.fulfillmentMethod === 'pickup' ? 'استلام من الفرع' : 'توصيل إلى العنوان'}</strong></div>
                     {order.fulfillmentMethod === 'delivery' && order.deliveryDate && <div className="flex justify-between rounded-xl border border-[hsl(var(--border))] px-4 py-3 font-arabic text-xs"><span className="text-[hsl(var(--muted-foreground))]">موعد التوصيل</span><strong>{new Date(`${order.deliveryDate}T12:00:00`).toLocaleDateString('ar-SA')} · {order.deliveryPeriod === 'evening' ? 'مساءً' : 'صباحًا'}</strong></div>}
                    <div className="flex justify-between rounded-xl border border-[hsl(var(--border))] px-4 py-3 font-arabic text-xs"><span className="text-[hsl(var(--muted-foreground))]">طريقة الدفع</span><strong>{order.paymentMethod === 'cash_on_delivery' ? 'عند الاستلام' : order.paymentMethod === 'wallet' ? 'المحفظة + إلكتروني' : 'إلكتروني'}</strong></div>
                    <div className="flex justify-between rounded-xl border border-[hsl(var(--border))] px-4 py-3 font-arabic text-xs"><span className="text-[hsl(var(--muted-foreground))]">إجمالي الكراتين</span><strong>{order.totalCartons ?? 0}</strong></div>
                    {!!order.walletAmount && <div className="flex justify-between rounded-xl border border-green-200 bg-green-50 px-4 py-3 font-arabic text-xs text-green-800"><span>المستخدم من المحفظة</span><strong>{formatPrice(order.walletAmount)}</strong></div>}
                    <div className="flex justify-between rounded-xl border border-[hsl(var(--border))] px-4 py-3 font-arabic text-xs"><span className="text-[hsl(var(--muted-foreground))]">رسوم التوصيل</span><strong>{order.deliveryFee ? formatPrice(order.deliveryFee) : 'مجاناً'}</strong></div>
                  </div>
                </div>}
              </article>;
            })}</div> : <div className="p-10 text-center"><ClipboardList className="mx-auto h-8 w-8 text-[hsl(var(--accent))]" /><p className="mt-4 font-arabic text-sm font-bold text-[hsl(var(--primary))]">لا توجد طلبات بعد</p><p className="mt-2 font-arabic text-xs text-[hsl(var(--muted-foreground))]">ستظهر الطلبات هنا عند إتمام العملاء لطلباتهم.</p></div>}
          </div>}
           {tab === 'discount-codes' && <div className="space-y-5">
             <div className="flex items-center justify-between"><p className="font-arabic text-xs text-[hsl(var(--muted-foreground))]">{adminDiscountCodes.length} أكواد خصم</p><button type="button" onClick={() => setEditingDiscountCode({ code: '', percentage: 10, maxDiscount: null, startsAt: null, expiresAt: null, isActive: true })} className="focus-ring flex items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))]"><Plus className="h-4 w-4" />إضافة كود خصم</button></div>
             {editingDiscountCode && <form onSubmit={saveDiscountCode} className="grid gap-4 rounded-2xl border border-[hsl(var(--accent)/.6)] bg-[hsl(var(--card))] p-5 sm:grid-cols-2">
               <h3 className="sm:col-span-2 font-arabic text-sm font-bold text-[hsl(var(--primary))]">{editingDiscountCode.id ? 'تعديل كود الخصم' : 'إضافة كود خصم جديد'}</h3>
               <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">الكود<input required type="text" value={editingDiscountCode.code} onChange={(event) => setEditingDiscountCode({ ...editingDiscountCode, code: event.target.value.toUpperCase() })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-sans text-xs uppercase outline-none" /></label>
               <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">نسبة الخصم (%)<input required type="number" min="1" max="100" value={editingDiscountCode.percentage} onChange={(event) => setEditingDiscountCode({ ...editingDiscountCode, percentage: Number(event.target.value) })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-sans text-xs outline-none" /></label>
               <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">الحد الأقصى للخصم (ر.س)<input type="number" min="1" value={editingDiscountCode.maxDiscount ?? ''} onChange={(event) => setEditingDiscountCode({ ...editingDiscountCode, maxDiscount: event.target.value ? Number(event.target.value) : null })} placeholder="بدون حد" className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-sans text-xs outline-none" /></label>
               <label className="flex items-center gap-2 self-end pb-3 font-arabic text-xs font-bold text-[hsl(var(--primary))]"><input checked={editingDiscountCode.isActive} type="checkbox" onChange={(event) => setEditingDiscountCode({ ...editingDiscountCode, isActive: event.target.checked })} className="h-4 w-4 rounded border border-[hsl(var(--border))] text-[hsl(var(--primary))] focus:ring-1 focus:ring-[hsl(var(--primary))]" />مفعل وقابل للاستخدام</label>
               <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">تاريخ البداية (اختياري)<input type="datetime-local" value={editingDiscountCode.startsAt ?? ''} onChange={(event) => setEditingDiscountCode({ ...editingDiscountCode, startsAt: event.target.value || null })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-sans text-xs outline-none" /></label>
               <label className="font-arabic text-[11px] font-bold text-[hsl(var(--muted-foreground))]">تاريخ الانتهاء (اختياري)<input type="datetime-local" value={editingDiscountCode.expiresAt ?? ''} onChange={(event) => setEditingDiscountCode({ ...editingDiscountCode, expiresAt: event.target.value || null })} className="focus-ring mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-2.5 font-sans text-xs outline-none" /></label>
               <div className="flex gap-2 sm:col-span-2 pt-2"><button disabled={saving} type="submit" className="focus-ring rounded-xl bg-[hsl(var(--primary))] px-6 py-3 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))] disabled:opacity-60">{saving ? 'جارٍ الحفظ...' : 'حفظ كود الخصم'}</button><button type="button" disabled={saving} onClick={() => setEditingDiscountCode(null)} className="focus-ring rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-6 py-3 font-arabic text-xs font-bold text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))]">إلغاء</button></div>
             </form>}
             <div className="overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))]"><div className="overflow-x-auto"><table className="w-full text-right"><thead className="bg-[hsl(var(--muted))]"><tr className="border-b border-[hsl(var(--border))]"><th className="px-5 py-4 font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]">الكود</th><th className="px-5 py-4 font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]">النسبة</th><th className="px-5 py-4 font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]">الحد الأقصى</th><th className="px-5 py-4 font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]">الحالة</th><th className="px-5 py-4 font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]">الصلاحية</th><th className="px-5 py-4"></th></tr></thead><tbody className="divide-y divide-[hsl(var(--border))]">{adminDiscountCodes.map((code) => <tr key={code.id} className="transition hover:bg-[hsl(var(--muted)/.5)]"><td className="px-5 py-4 font-sans text-xs font-bold text-[hsl(var(--primary))]">{code.code}</td><td className="px-5 py-4 font-sans text-xs">{code.percentage}%</td><td className="px-5 py-4 font-arabic text-xs">{code.maxDiscount ? formatPrice(code.maxDiscount) : 'بدون حد'}</td><td className="px-5 py-4"><span className={`rounded-full px-3 py-1 font-arabic text-[10px] font-bold ${code.isActive ? 'bg-green-50 text-green-700' : 'bg-stone-100 text-stone-600'}`}>{code.isActive ? 'مفعل' : 'معطل'}</span></td><td className="px-5 py-4 font-sans text-[10px] text-[hsl(var(--muted-foreground))]">{code.startsAt || code.expiresAt ? <div className="flex flex-col gap-1">{code.startsAt && <span>من {new Date(code.startsAt).toLocaleDateString('ar-SA')}</span>}{code.expiresAt && <span>إلى {new Date(code.expiresAt).toLocaleDateString('ar-SA')}</span>}</div> : 'مفتوح'}</td><td className="px-5 py-4"><div className="flex gap-2"><button type="button" title="تعديل الكود" onClick={() => setEditingDiscountCode({ ...code, startsAt: code.startsAt ? new Date(code.startsAt).toISOString().slice(0, 16) : null, expiresAt: code.expiresAt ? new Date(code.expiresAt).toISOString().slice(0, 16) : null })} className="focus-ring rounded-lg p-2 text-[hsl(var(--primary))] hover:bg-[hsl(var(--muted))]"><Pencil className="h-4 w-4" /></button><button type="button" title="حذف الكود" onClick={() => void deleteDiscountCode(code.id)} className="focus-ring rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button></div></td></tr>)}</tbody></table></div>{adminDiscountCodes.length === 0 && <div className="p-10 text-center"><Zap className="mx-auto h-8 w-8 text-[hsl(var(--accent))]" /><p className="mt-4 font-arabic text-sm font-bold text-[hsl(var(--primary))]">لا توجد أكواد خصم</p><p className="mt-2 font-arabic text-xs text-[hsl(var(--muted-foreground))]">أضف كود الخصم الأول لمنح عملائك تخفيضات.</p></div>}</div>
           </div>}
        </main>
      </div>
    </div>
  );
}

function AdminPage() {
  const [location] = useLocation();
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  useEffect(() => { api<{ authenticated: boolean }>('/admin/session').then((value) => setAuthenticated(value.authenticated)).catch(() => setAuthenticated(false)); }, []);
  if (authenticated === null) return <div className="admin-shell flex min-h-[100dvh] items-center justify-center font-arabic text-sm text-[hsl(var(--primary))]">جارٍ تجهيز لوحة التحكم...</div>;
  if (authenticated && /^\/admin\/orders\/[^/]+\/?$/.test(location)) return <AdminOrderDetailPage />;
  if (authenticated && /^\/admin\/customers\/[^/]+\/?$/.test(location)) return <AdminCustomerDetailPage />;
  return authenticated ? <AdminDashboard onLogout={() => setAuthenticated(false)} /> : <AdminLogin onSuccess={() => setAuthenticated(true)} />;
}

function Router() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/admin" component={AdminPage} />
        <Route path="/admin/*" component={AdminPage} />
        <Route component={UnderScopeSite} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
