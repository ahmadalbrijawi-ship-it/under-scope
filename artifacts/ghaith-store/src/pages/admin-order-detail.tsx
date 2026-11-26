import { useState } from 'react';
import { Link, useRoute } from 'wouter';
import { MapPin, RefreshCw, Send, UserRound } from 'lucide-react';
import { api, formatPrice, type CustomerOrder } from '../App';
import { AdminDetailShell, DetailProblem, DetailSkeleton, InfoTile, StatusPill, useAdminDetail } from './admin-detail-shared';

type InvoiceDelivery = { status?: string; attempts?: number; lastError?: string | null; lastAttemptAt?: string | null; nextAttemptAt?: string | null; sentAt?: string | null } | null;
type AdminOrder = CustomerOrder & { customerId?: number | null; invoiceDelivery?: InvoiceDelivery };

const STATUSES = ['بانتظار الدفع', 'جديد', 'قيد التجهيز', 'تم الشحن', 'مكتمل', 'ملغي'];
const dateTime = (value?: string | null) => value ? new Date(value).toLocaleString('ar-SA-u-ca-gregory') : '—';

export function AdminOrderDetailPage() {
  const [, params] = useRoute('/admin/orders/:id');
  const id = params?.id ?? '';
  const { state, reload } = useAdminDetail<AdminOrder>(`/admin/orders/${encodeURIComponent(id)}`);
  const [busy, setBusy] = useState<'status' | 'invoice' | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const changeStatus = async (status: string) => {
    if (state.status !== 'ready') return;
    if (status === 'ملغي' && state.data.paymentStatus === 'مدفوع') {
      setMessage({ ok: false, text: 'لا يمكن إلغاء طلب مدفوع من هذا الإجراء. يلزم معالجة الاسترداد أولًا.' });
      return;
    }
    setBusy('status'); setMessage(null);
    try {
      await api(`/admin/orders/${state.data.id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setMessage({ ok: true, text: 'تم تحديث حالة الطلب' });
      reload();
    } catch (cause) {
      setMessage({ ok: false, text: cause instanceof Error ? cause.message : 'تعذر تحديث حالة الطلب' });
    } finally { setBusy(null); }
  };

  const retryInvoice = async () => {
    if (state.status !== 'ready') return;
    setBusy('invoice'); setMessage(null);
    try {
      const result = await api<{ status: 'sent' | 'failed'; message: string }>(`/admin/orders/${state.data.id}/invoice/retry`, { method: 'POST' });
      setMessage({ ok: result.status === 'sent', text: result.message });
      reload();
    } catch (cause) {
      setMessage({ ok: false, text: cause instanceof Error ? cause.message : 'تعذر إعادة إرسال الفاتورة' });
    } finally { setBusy(null); }
  };

  const order = state.status === 'ready' ? state.data : null;
  const delivery = order?.invoiceDelivery;

  return (
    <AdminDetailShell backHref="/admin" backLabel="لوحة التحكم" title={order ? `طلب #${order.id}` : `طلب #${id}`} subtitle={order ? dateTime(order.createdAt) : undefined}
      actions={<button type="button" onClick={reload} data-testid="button-refresh-order" className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[hsl(var(--border))] px-4 py-2.5 font-arabic text-xs font-bold text-[hsl(var(--primary))] hover:bg-[hsl(var(--muted))]"><RefreshCw className="h-4 w-4" />تحديث</button>}>
      {state.status === 'loading' && <DetailSkeleton />}
      {(state.status === 'missing' || state.status === 'error') && <DetailProblem kind={state.status} message={state.status === 'error' ? state.message : undefined} onRetry={reload} backHref="/admin" />}
      {order && <div className="space-y-5">
        {message && <p role="status" data-testid="status-order-action" className={`rounded-xl px-4 py-3 font-arabic text-xs font-bold ${message.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>{message.text}</p>}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[hsl(var(--primary))] p-5 text-[hsl(var(--primary-foreground))]">
          <div>
            <p className="font-arabic text-[11px] text-[hsl(var(--primary-foreground)/.7)]">العميل</p>
            <p className="mt-1 font-arabic text-base font-extrabold" data-testid="text-order-customer">{order.customerName || '—'}</p>
            <p className="font-sans text-xs text-[hsl(var(--primary-foreground)/.75)]" dir="ltr">{order.customerPhone}</p>
            {order.customerId ? <Link href={`/admin/customers/${order.customerId}`} data-testid="link-order-customer" className="focus-ring mt-2 inline-flex cursor-pointer items-center gap-1.5 font-arabic text-xs font-bold text-[hsl(var(--accent))] underline-offset-4 hover:underline"><UserRound className="h-3.5 w-3.5" />ملف العميل</Link> : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill value={order.paymentStatus} paid={order.paymentStatus === 'مدفوع'} />
            <select aria-label="تغيير حالة الطلب" data-testid="select-order-detail-status" disabled={busy !== null} value={order.status} onChange={(event) => void changeStatus(event.target.value)} className="focus-ring cursor-pointer rounded-xl border-0 bg-[hsl(var(--primary-foreground))] px-3 py-2 font-arabic text-xs font-bold text-[hsl(var(--primary))] outline-none disabled:opacity-60">{STATUSES.map((status) => <option key={status}>{status}</option>)}</select>
          </div>
        </section>
        <div className="grid gap-3 sm:grid-cols-4">
          <InfoTile label="الإجمالي شامل الضريبة" value={formatPrice(order.total)} testId="text-order-total" />
          <InfoTile label="طريقة الدفع" value={order.paymentMethod === 'cash_on_delivery' ? 'عند الاستلام' : order.paymentMethod === 'wallet' ? 'المحفظة + إلكتروني' : 'إلكتروني'} />
          <InfoTile label="الاستلام" value={order.fulfillmentMethod === 'pickup' ? 'من الفرع' : 'توصيل'} />
          <InfoTile label="الكراتين" value={order.totalCartons ?? order.items.reduce((sum, item) => sum + item.quantity, 0)} />
        </div>
        <section className="overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))]">
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-4 bg-[hsl(var(--muted))] px-5 py-3 font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]"><span>المنتج</span><span>السعر</span><span>الكمية</span><span>الإجمالي</span></div>
          {order.items.length ? order.items.map((item, index) => <div key={`${item.productId}-${index}`} data-testid={`row-admin-order-item-${item.productId}`} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 border-t border-[hsl(var(--border))] px-5 py-3.5 font-arabic text-xs"><strong className="text-[hsl(var(--primary))]">{item.productName}</strong><span className="text-[hsl(var(--muted-foreground))]">{formatPrice(Number(item.unitPrice))}</span><span>× {item.quantity}</span><strong>{formatPrice(Number(item.unitPrice) * item.quantity)}</strong></div>) : <p className="px-5 py-4 font-arabic text-xs text-[hsl(var(--muted-foreground))]">لا توجد منتجات مسجلة.</p>}
          <div className="space-y-1.5 border-t border-[hsl(var(--border))] px-5 py-4 font-arabic text-xs text-[hsl(var(--muted-foreground))]">
            {order.subtotal !== undefined && <div className="flex justify-between"><span>المجموع الفرعي</span><span>{formatPrice(order.subtotal)}</span></div>}
            {order.discountCode && <div className="flex justify-between text-green-700"><span>خصم {order.discountCode}</span><span>-{formatPrice(order.discountAmount ?? 0)}</span></div>}
            <div className="flex justify-between"><span>رسوم التوصيل</span><span>{order.deliveryFee ? formatPrice(order.deliveryFee) : 'مجاناً'}</span></div>
            {!!order.cashOnDeliveryFee && <div className="flex justify-between text-amber-700"><span>رسوم الدفع عند الاستلام</span><span>{formatPrice(order.cashOnDeliveryFee)}</span></div>}
            {!!order.walletAmount && <div className="flex justify-between text-green-700"><span>من المحفظة</span><span>{formatPrice(order.walletAmount)}</span></div>}
          </div>
        </section>
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5">
            <h2 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">التوصيل</h2>
            <p className="mt-2 font-arabic text-xs leading-6 text-[hsl(var(--muted-foreground))]">{order.customerCity || 'لم تُسجل مدينة'}{order.customerAddress ? ` · ${order.customerAddress}` : ''}</p>
            {order.fulfillmentMethod === 'delivery' && order.deliveryDate && <p className="mt-1 font-arabic text-xs text-[hsl(var(--primary))]">{new Date(`${order.deliveryDate}T12:00:00`).toLocaleDateString('ar-SA')} · {order.deliveryPeriod === 'evening' ? 'مساءً' : 'صباحًا'}</p>}
            {order.deliveryLatitude != null && order.deliveryLongitude != null && <a href={`https://www.openstreetmap.org/?mlat=${order.deliveryLatitude}&mlon=${order.deliveryLongitude}#map=18/${order.deliveryLatitude}/${order.deliveryLongitude}`} target="_blank" rel="noreferrer" className="mt-3 inline-flex cursor-pointer items-center gap-1 font-arabic text-xs font-bold text-[hsl(var(--primary))] underline"><MapPin className="h-3.5 w-3.5" />فتح الموقع على الخريطة</a>}
          </section>
          <section className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5" data-testid="section-invoice-delivery">
            <h2 className="font-arabic text-sm font-bold text-[hsl(var(--primary))]">إرسال الفاتورة بالبريد</h2>
            {delivery ? <dl className="mt-3 space-y-1.5 font-arabic text-xs text-[hsl(var(--muted-foreground))]">
              {delivery.status && <div className="flex justify-between"><dt>الحالة</dt><dd className="font-bold text-[hsl(var(--primary))]">{delivery.status}</dd></div>}
              {delivery.attempts !== undefined && <div className="flex justify-between"><dt>المحاولات</dt><dd>{delivery.attempts}</dd></div>}
              {delivery.lastAttemptAt && <div className="flex justify-between"><dt>آخر محاولة</dt><dd>{dateTime(delivery.lastAttemptAt)}</dd></div>}
              {delivery.nextAttemptAt && <div className="flex justify-between"><dt>المحاولة القادمة</dt><dd>{dateTime(delivery.nextAttemptAt)}</dd></div>}
              {delivery.sentAt && <div className="flex justify-between"><dt>أُرسلت</dt><dd>{dateTime(delivery.sentAt)}</dd></div>}
              {delivery.lastError && <p className="rounded-lg bg-red-50 p-2 text-red-700">{delivery.lastError}</p>}
            </dl> : <p className="mt-3 font-arabic text-xs text-[hsl(var(--muted-foreground))]">لا توجد بيانات إرسال لهذا الطلب.</p>}
            {!delivery?.sentAt && (delivery?.attempts ?? 0) >= 3 && (order.paymentStatus === 'مدفوع' || order.paymentMethod === 'cash_on_delivery') && <button type="button" disabled={busy !== null} onClick={() => void retryInvoice()} data-testid="button-order-retry-invoice" className="focus-ring mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-4 py-2.5 font-arabic text-xs font-bold text-[hsl(var(--primary-foreground))] disabled:opacity-60"><Send className="h-4 w-4" />{busy === 'invoice' ? 'جارٍ الإرسال...' : 'إعادة إرسال الفاتورة'}</button>}
          </section>
        </div>
      </div>}
    </AdminDetailShell>
  );
}
