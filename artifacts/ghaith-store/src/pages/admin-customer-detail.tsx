import { useRoute } from 'wouter';
import { RefreshCw } from 'lucide-react';
import { formatPrice } from '../App';
import { AdminDetailShell, DetailProblem, DetailSkeleton, InfoTile, StatusPill, useAdminDetail } from './admin-detail-shared';

type AdminCustomerDetail = { id: number; name: string; phone: string; email: string; city: string; address: string; marketingConsent: boolean; deliveryLatitude: number | null; deliveryLongitude: number | null; updatedAt: string; walletBalance: number };

export function AdminCustomerDetailPage() {
  const [, params] = useRoute('/admin/customers/:id');
  const id = params?.id ?? '';
  const { state, reload } = useAdminDetail<AdminCustomerDetail>(`/admin/customers/${encodeURIComponent(id)}`);
  const customer = state.status === 'ready' ? state.data : null;

  return (
    <AdminDetailShell backHref="/admin" backLabel="لوحة التحكم" title={customer ? customer.name || 'عميل بدون اسم' : 'ملف العميل'} subtitle={customer ? <span dir="ltr">{customer.email}</span> : undefined}
      actions={<button type="button" onClick={reload} data-testid="button-refresh-customer" className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[hsl(var(--border))] px-4 py-2.5 font-arabic text-xs font-bold text-[hsl(var(--primary))] hover:bg-[hsl(var(--muted))]"><RefreshCw className="h-4 w-4" />تحديث</button>}>
      {state.status === 'loading' && <DetailSkeleton />}
      {(state.status === 'missing' || state.status === 'error') && <DetailProblem kind={state.status} message={state.status === 'error' ? state.message : undefined} onRetry={reload} backHref="/admin" />}
      {customer && <div className="space-y-5">
        <div className="grid gap-3">
          <InfoTile label="رصيد المحفظة" value={formatPrice(customer.walletBalance)} testId="text-customer-wallet" />
        </div>
        <section className="grid gap-3 rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5 font-arabic text-xs sm:grid-cols-2">
          <div><p className="text-[10px] font-bold text-[hsl(var(--muted-foreground))]">الجوال</p><p className="mt-1 font-sans font-bold text-[hsl(var(--primary))]" dir="ltr">{customer.phone || '—'}</p></div>
          <div><p className="text-[10px] font-bold text-[hsl(var(--muted-foreground))]">المدينة والعنوان</p><p className="mt-1 font-bold text-[hsl(var(--primary))]">{customer.city || '—'}{customer.address ? ` · ${customer.address}` : ''}</p></div>
          <div><p className="text-[10px] font-bold text-[hsl(var(--muted-foreground))]">التواصل التسويقي</p><div className="mt-1"><StatusPill value={customer.marketingConsent ? 'موافق' : 'غير موافق'} paid={customer.marketingConsent} /></div></div>
          <div><p className="text-[10px] font-bold text-[hsl(var(--muted-foreground))]">آخر تحديث</p><p className="mt-1 text-[hsl(var(--primary))]">{new Date(customer.updatedAt).toLocaleString('ar-SA-u-ca-gregory')}</p></div>
        </section>
      </div>}
    </AdminDetailShell>
  );
}
