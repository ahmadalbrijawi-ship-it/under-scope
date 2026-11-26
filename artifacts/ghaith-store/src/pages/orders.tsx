import { useEffect, useState } from 'react';
import { useStore } from '../store-context';
import { api, type CustomerOrder, formatPrice } from '../App';
import { ChevronLeft, UserRound } from 'lucide-react';
import { Link } from 'wouter';
import { OrderItemsList } from '../components/order-items-list';

export function OrdersPage() {
  const { customerEmail, openAuth } = useStore();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
  const [payingOrderId, setPayingOrderId] = useState<number | null>(null);
  const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (!customerEmail) return;
    setLoading(true);
    api<CustomerOrder[]>('/customer/orders')
      .then(setOrders)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [customerEmail]);

  const resumePayment = async (orderId: number) => {
    setPayingOrderId(orderId);
    setError('');
    try {
      const { url } = await api<{ url: string }>('/payments/invoice', {
        method: 'POST',
        body: JSON.stringify({ orderId }),
      });
      window.location.assign(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر فتح رابط الدفع');
      setPayingOrderId(null);
    }
  };

  const cancelOrder = async (orderId: number) => {
    if (!window.confirm('هل أنت متأكد من إلغاء هذا الطلب؟')) return;
    setCancellingOrderId(orderId);
    setActionError('');
    try {
      const result = await api<{ cancelled: boolean; paid: boolean }>(`/payments/orders/${orderId}/cancel`, {
        method: 'POST',
      });
      if (result.paid) {
        setOrders((current) => current.map((order) => order.id === orderId ? { ...order, paymentStatus: 'مدفوع' } : order));
        setActionError('تم تأكيد دفع هذا الطلب، لذلك لا يمكن إلغاؤه.');
        return;
      }
      if (result.cancelled) {
        setOrders((current) => current.map((order) => order.id === orderId ? { ...order, status: 'ملغي' } : order));
      } else {
        setActionError('تعذر إلغاء الطلب الآن، حاول مرة أخرى.');
      }
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'تعذر إلغاء الطلب');
    } finally {
      setCancellingOrderId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[hsl(var(--background))] pb-24 pt-8" dir="rtl">
      <div className="mx-auto max-w-2xl px-5">
        <h1 className="mb-6 text-center font-arabic text-xl font-bold text-[hsl(var(--foreground))]">طلباتي</h1>
        {actionError && <div role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-center font-arabic text-xs font-bold text-red-700">{actionError}</div>}

        {!customerEmail ? (
          <div className="mt-20 flex flex-col items-center justify-center text-center">
            <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-[hsl(var(--primary)/.05)] text-[hsl(var(--primary))]">
              <UserRound className="h-10 w-10" />
            </div>
            <p className="mb-6 font-arabic text-sm text-[hsl(var(--muted-foreground))]">سجل دخولك لعرض وتتبع طلباتك السابقة</p>
            <button onClick={openAuth} className="rounded-xl bg-[hsl(var(--primary))] px-8 py-3.5 font-arabic text-sm font-bold text-white shadow-lg transition hover:-translate-y-0.5">
              تسجيل الدخول
            </button>
          </div>
        ) : loading ? (
          <div className="mt-20 flex flex-col items-center justify-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-[hsl(var(--muted))] border-t-[hsl(var(--primary))]"></div>
            <p className="mt-4 font-arabic text-xs text-[hsl(var(--muted-foreground))]">جارٍ تحميل الطلبات...</p>
          </div>
        ) : error ? (
          <div className="mt-20 rounded-2xl bg-red-50 p-6 text-center text-red-700">
            <p className="font-arabic text-sm font-bold">{error}</p>
            <button onClick={() => window.location.reload()} className="mt-4 rounded-xl bg-red-100 px-6 py-2 font-arabic text-xs font-bold transition hover:bg-red-200">إعادة المحاولة</button>
          </div>
        ) : orders.length === 0 ? (
          <div className="mt-24 flex flex-col items-center justify-center text-center">
            <div className="relative mb-6">
              <div className="text-[hsl(var(--primary))]">
                <svg width="80" height="96" viewBox="0 0 80 96" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M78 28V94C78 95.1046 77.1046 96 76 96H4C2.89543 96 2 95.1046 2 94V2C2 0.895431 2.89543 0 4 0H52L78 28Z" fill="currentColor" fillOpacity="0.1"/>
                  <path d="M78 28L52 0V26C52 27.1046 52.8954 28 54 28H78Z" fill="currentColor" fillOpacity="0.2"/>
                  <path d="M26 44H34M26 56H42M26 68H54" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/>
                  <circle cx="48" cy="40" r="16" fill="hsl(var(--background))" stroke="currentColor" strokeWidth="4"/>
                  <path d="M42 40L46 44L54 36" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
            </div>
            <h2 className="mb-6 font-arabic text-lg font-bold text-[hsl(var(--foreground))]">لم تقم بأي طلبات بعد!</h2>
            <Link href="/" className="rounded-xl bg-blue-50 px-10 py-3.5 font-arabic text-sm font-bold text-blue-500 transition hover:bg-blue-100">
              تسوق الان
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {orders.map(order => (
              <div key={order.id} data-testid={`card-customer-order-${order.id}`} className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5 shadow-sm">
                <div className="flex items-center justify-between border-b border-[hsl(var(--border))] pb-4">
                  <div>
                    <h3 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">طلب #{order.id}</h3>
                    <p className="mt-1 font-arabic text-xs text-[hsl(var(--muted-foreground))]">
                      {new Date(order.createdAt).toLocaleDateString('ar-SA')}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="rounded-full bg-[hsl(var(--muted))] px-3 py-1 font-arabic text-[10px] font-bold text-[hsl(var(--primary))]">
                      {order.status}
                    </span>
                    <span className={`rounded-full px-3 py-1 font-arabic text-[10px] font-bold ${order.paymentStatus === 'مدفوع' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
                      {order.paymentStatus}
                    </span>
                  </div>
                </div>
                
                <div className="mt-4"><OrderItemsList order={order} compact /></div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[hsl(var(--border))] pt-4">
                  <div>
                    <p className="font-arabic text-sm font-bold text-[hsl(var(--foreground))]">
                      إجمالي الطلب: <span className="text-[hsl(var(--primary))]">{formatPrice(order.total)}</span>
                    </p>
                    {order.discountCode && (
                      <p className="mt-1 font-arabic text-[10px] text-green-600">
                        شامل خصم كود {order.discountCode} (-{formatPrice(order.discountAmount || 0)})
                      </p>
                    )}
                    {!!order.walletAmount && (
                      <p className="mt-1 font-arabic text-[10px] text-green-700">
                        استُخدم {formatPrice(order.walletAmount)} من المحفظة · المتبقي {formatPrice(Math.max(order.total - order.walletAmount, 0))}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    {order.paymentStatus !== 'مدفوع' && order.paymentMethod !== 'cash_on_delivery' && order.status !== 'ملغي' && (
                      <button type="button" disabled={payingOrderId !== null} onClick={() => void resumePayment(order.id)} className="rounded-xl bg-[hsl(var(--primary))] px-4 py-2 font-arabic text-xs font-bold text-white disabled:opacity-60">
                        {payingOrderId === order.id ? 'جارٍ فتح الدفع...' : 'إكمال الدفع'}
                      </button>
                    )}
                    {order.paymentStatus !== 'مدفوع' && order.status !== 'ملغي' && (
                      <button type="button" disabled={cancellingOrderId !== null || payingOrderId !== null} onClick={() => void cancelOrder(order.id)} className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 font-arabic text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:opacity-60">
                        {cancellingOrderId === order.id ? 'جارٍ الإلغاء...' : 'إلغاء الطلب'}
                      </button>
                    )}
                    <button type="button" onClick={() => setExpandedOrderId(expandedOrderId === order.id ? null : order.id)} className="flex items-center gap-1 rounded-xl bg-[hsl(var(--muted))] px-4 py-2 font-arabic text-xs font-bold text-[hsl(var(--primary))] transition hover:bg-[hsl(var(--primary))] hover:text-white">
                      {expandedOrderId === order.id ? 'إخفاء التفاصيل' : 'التفاصيل'} <ChevronLeft className={`h-4 w-4 transition ${expandedOrderId === order.id ? '-rotate-90' : ''}`} />
                    </button>
                  </div>
                </div>
                {expandedOrderId === order.id && (
                  <div data-testid={`details-customer-order-${order.id}`} className="mt-4 space-y-2 border-t border-[hsl(var(--border))] pt-4">
                    {order.items.map((item) => (
                      <div key={`${order.id}-${item.productId}`} className="flex items-center justify-between gap-4 font-arabic text-xs">
                        <span className="text-[hsl(var(--foreground))]">{item.productName} × {item.quantity}</span>
                        <span className="font-bold text-[hsl(var(--primary))]">{formatPrice(Number(item.unitPrice) * item.quantity)}</span>
                      </div>
                    ))}
                    <div className="mt-3 space-y-2 border-t border-[hsl(var(--border))] pt-3">
                      {order.customerCity && <div className="rounded-xl bg-[hsl(var(--muted)/.55)] p-3 font-arabic text-xs leading-6 text-[hsl(var(--muted-foreground))]"><strong className="block text-[hsl(var(--primary))]">عنوان التوصيل: {order.customerCity}</strong>{order.customerAddress}</div>}
                      {order.fulfillmentMethod === 'delivery' && order.deliveryDate && <div className="flex items-center justify-between rounded-xl bg-[hsl(var(--muted)/.55)] p-3 font-arabic text-xs text-[hsl(var(--muted-foreground))]"><span>موعد التوصيل</span><strong className="text-[hsl(var(--primary))]">{new Date(`${order.deliveryDate}T12:00:00`).toLocaleDateString('ar-SA')} · {order.deliveryPeriod === 'evening' ? 'مساءً' : 'صباحًا'}</strong></div>}
                      {order.totalCartons !== undefined && <div className="flex items-center justify-between font-arabic text-xs text-[hsl(var(--muted-foreground))]"><span>إجمالي الكراتين</span><span>{order.totalCartons}</span></div>}
                      {order.deliveryFee !== undefined && <div className="flex items-center justify-between font-arabic text-xs text-[hsl(var(--muted-foreground))]"><span>رسوم التوصيل</span><span>{order.deliveryFee > 0 ? formatPrice(order.deliveryFee) : 'مجاناً'}</span></div>}
                      {!!order.cashOnDeliveryFee && <div className="flex items-center justify-between font-arabic text-xs text-amber-700"><span>رسوم الدفع عند الاستلام</span><span>{formatPrice(order.cashOnDeliveryFee)}</span></div>}
                      {!!order.walletAmount && <div className="flex items-center justify-between font-arabic text-xs text-green-700"><span>المستخدم من المحفظة</span><span>-{formatPrice(order.walletAmount)}</span></div>}
                      {order.paymentMethod && <div className="flex items-center justify-between font-arabic text-xs text-[hsl(var(--muted-foreground))]"><span>طريقة الدفع</span><span>{order.paymentMethod === 'cash_on_delivery' ? 'الدفع عند الاستلام' : order.paymentMethod === 'wallet' ? 'المحفظة + دفع إلكتروني' : 'دفع إلكتروني'}</span></div>}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
