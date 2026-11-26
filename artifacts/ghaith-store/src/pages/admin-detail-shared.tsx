import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'wouter';
import { ArrowRight, RefreshCw } from 'lucide-react';

export type DetailState<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'missing' } | { status: 'error'; message: string };

export function useAdminDetail<T>(path: string) {
  const [state, setState] = useState<DetailState<T>>({ status: 'loading' });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((value) => value + 1), []);
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    setState((current) => current.status === 'ready' ? current : { status: 'loading' });
    fetch(`/api${path}`, { credentials: 'include', cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (cancelled) return;
        if (response.status === 404) { setState({ status: 'missing' }); return; }
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.error ?? 'تعذر تحميل البيانات');
        }
        const data = await response.json() as T;
        if (!cancelled) setState({ status: 'ready', data });
      })
      .catch((cause) => { if (!cancelled) setState({ status: 'error', message: cause instanceof Error && cause.name !== 'AbortError' ? cause.message : 'انتهت مهلة التحميل' }); })
      .finally(() => window.clearTimeout(timeout));
    return () => { cancelled = true; controller.abort(); window.clearTimeout(timeout); };
  }, [path, tick]);
  return { state, reload };
}

export function AdminDetailShell({ backHref, backLabel, title, subtitle, actions, children }: { backHref: string; backLabel: string; title: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-[hsl(var(--background))] pb-16" dir="rtl">
      <header className="border-b border-[hsl(var(--border))] bg-[hsl(var(--card))]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <div>
            <Link href={backHref} data-testid="link-admin-back" className="focus-ring inline-flex cursor-pointer items-center gap-2 font-arabic text-xs font-bold text-[hsl(var(--muted-foreground))] transition hover:text-[hsl(var(--primary))]"><ArrowRight className="h-4 w-4" />{backLabel}</Link>
            <h1 className="mt-2 font-arabic text-xl font-black text-[hsl(var(--primary))]">{title}</h1>
            {subtitle && <div className="mt-1 font-arabic text-xs text-[hsl(var(--muted-foreground))]">{subtitle}</div>}
          </div>
          {actions}
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 pt-6 sm:px-8">{children}</main>
    </div>
  );
}

export function DetailSkeleton() {
  return <div className="space-y-4" aria-busy="true"><div className="h-28 animate-pulse rounded-2xl bg-[hsl(var(--muted))]" /><div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-[hsl(var(--muted))]" />)}</div><div className="h-56 animate-pulse rounded-2xl bg-[hsl(var(--muted))]" /></div>;
}

export function DetailProblem({ kind, message, onRetry, backHref }: { kind: 'missing' | 'error'; message?: string; onRetry: () => void; backHref: string }) {
  return <div role="alert" data-testid={`status-detail-${kind}`} className={`rounded-2xl p-10 text-center ${kind === 'error' ? 'bg-red-50 text-red-700' : 'border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--primary))]'}`}>
    <p className="font-arabic text-sm font-bold">{kind === 'missing' ? 'لم يتم العثور على السجل المطلوب' : message}</p>
    <div className="mt-5 flex justify-center gap-2">
      {kind === 'error' && <button type="button" onClick={onRetry} data-testid="button-detail-retry" className="focus-ring inline-flex cursor-pointer items-center gap-2 rounded-xl bg-red-100 px-5 py-2.5 font-arabic text-xs font-bold hover:bg-red-200"><RefreshCw className="h-4 w-4" />إعادة المحاولة</button>}
      <Link href={backHref} className="focus-ring inline-flex cursor-pointer rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] px-5 py-2.5 font-arabic text-xs font-bold text-[hsl(var(--primary))]">العودة للقائمة</Link>
    </div>
  </div>;
}

export function StatusPill({ value, paid }: { value: string; paid?: boolean }) {
  return <span className={`rounded-full px-3 py-1 font-arabic text-[10px] font-bold ${paid === undefined ? 'bg-[hsl(var(--muted))] text-[hsl(var(--primary))]' : paid ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>{value}</span>;
}

export function InfoTile({ label, value, testId }: { label: string; value: ReactNode; testId?: string }) {
  return <div className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-4"><p className="font-arabic text-[10px] font-bold text-[hsl(var(--muted-foreground))]">{label}</p><div className="mt-1 font-arabic text-sm font-extrabold text-[hsl(var(--primary))]" data-testid={testId}>{value}</div></div>;
}
