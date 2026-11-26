import { useEffect, useState } from 'react';
import { api } from '../App';
import { useStore } from '../store-context';
import { User, MapPin, Settings, HelpCircle, Ticket, ShieldCheck, FileText, LogOut, Wallet, ChevronLeft, Send } from 'lucide-react';
import { useLocation } from 'wouter';

export function MorePage() {
  const { customerEmail, customerProfile, openAuth, openProfile, logout, setNotice } = useStore();
  const [location, setLocation] = useLocation();
  const [wallet, setWallet] = useState<{ balance: number; transactions: Array<{ id: number; kind: string; amount: number; balanceAfter: number; createdAt: string }> } | null>(null);
  const [topupAmount, setTopupAmount] = useState('100');
  const [walletError, setWalletError] = useState('');
  const [topupLoading, setTopupLoading] = useState(false);
  const [referral, setReferral] = useState<{ code: string; reward: number } | null>(null);
  const [whatsappNumber, setWhatsappNumber] = useState('0559187638');
  const [ticketCategory, setTicketCategory] = useState('استفسار عن طلب');
  const [ticketMessage, setTicketMessage] = useState('');

  useEffect(() => {
    if (!customerEmail) { setWallet(null); return; }
    const params = new URLSearchParams(window.location.search);
    const topupId = Number(params.get('topupId'));
    const load = async () => {
      if (params.get('topup') === 'success' && Number.isInteger(topupId)) {
        await api(`/wallet/topups/${topupId}/verify`, { method: 'POST' });
        window.history.replaceState({}, '', '/wallet');
      }
      const [nextWallet, nextReferral] = await Promise.all([
        api<{ balance: number; transactions: Array<{ id: number; kind: string; amount: number; balanceAfter: number; createdAt: string }> }>('/wallet'),
        api<{ code: string; reward: number }>('/customer/referral'),
      ]);
      setWallet(nextWallet);
      setReferral(nextReferral);
    };
    void load().catch((cause) => setWalletError(cause instanceof Error ? cause.message : 'تعذر تحميل المحفظة'));
  }, [customerEmail]);

  useEffect(() => {
    api<{ whatsappNumber: string }>('/contact-settings')
      .then((settings) => setWhatsappNumber(settings.whatsappNumber))
      .catch(() => undefined);
  }, []);

  const topup = async () => {
    setTopupLoading(true);
    setWalletError('');
    try {
      const { url } = await api<{ url: string }>('/wallet/topups', { method: 'POST', body: JSON.stringify({ amount: Number(topupAmount) }) });
      window.location.assign(url);
    } catch (cause) {
      setWalletError(cause instanceof Error ? cause.message : 'تعذر شحن المحفظة');
      setTopupLoading(false);
    }
  };

  const shareReferral = async () => {
    if (!referral) return;
    const text = `استخدم كود الإحالة ${referral.code} عند أول طلب لك من متجر غيث`;
    if (navigator.share) {
      await navigator.share({ title: 'دعوة إلى متجر غيث', text });
    } else {
      await navigator.clipboard.writeText(text);
      setNotice('تم نسخ كود الإحالة');
    }
  };

  const openCustomerService = (message = 'السلام عليكم، أحتاج مساعدة من خدمة عملاء غيث.') => {
    const number = whatsappNumber.replace(/\D/g, '').replace(/^0/, '966');
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  };

  const submitTicket = () => {
    if (ticketMessage.trim().length < 10) {
      setNotice('اكتب تفاصيل التذكرة بما لا يقل عن 10 أحرف');
      return;
    }
    const customer = customerProfile?.name || customerEmail || 'عميل غيث';
    openCustomerService(`تذكرة دعم جديدة من ${customer}\nالتصنيف: ${ticketCategory}\nالتفاصيل: ${ticketMessage.trim()}`);
  };

  const ListItem = ({ icon: Icon, label, onClick, className = '' }: { icon: any, label: string, onClick: () => void, className?: string }) => (
    <button 
      onClick={onClick}
      className={`flex w-full items-center justify-between border-b border-[hsl(var(--border))] bg-white p-4 last:border-0 hover:bg-slate-50 transition-colors ${className}`}
    >
      <div className="flex items-center gap-3">
        <Icon className="h-5 w-5 text-cyan-400" strokeWidth={1.5} />
        <span className="font-arabic text-sm font-bold text-[hsl(var(--foreground))]">{label}</span>
      </div>
      <ChevronLeft className="h-4 w-4 text-[hsl(var(--muted-foreground))]" />
    </button>
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-24 pt-8" dir="rtl">
      <div className="mx-auto max-w-2xl px-5">
        <h1 className="mb-6 text-center font-arabic text-xl font-bold text-[hsl(var(--foreground))]">{location === '/wallet' ? 'المحفظة' : location === '/tickets' ? 'التذاكر' : 'المزيد'}</h1>

        <p className="mb-6 text-center font-arabic text-xs text-[hsl(var(--muted-foreground))]">الرقم الضريبي: <bdi className="font-sans font-semibold">314746852900003</bdi></p>

        {customerEmail && location === '/tickets' ? (
          <div className="space-y-5">
            <button type="button" onClick={() => setLocation('/more')} className="flex items-center gap-2 font-arabic text-xs font-bold text-[hsl(var(--primary))]"><ChevronLeft className="h-4 w-4 rotate-180" />العودة إلى المزيد</button>
            <section className="rounded-3xl border border-[hsl(var(--border))] bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-50 text-cyan-600"><Ticket className="h-6 w-6" /></div><div><h2 className="font-arabic text-base font-extrabold text-[hsl(var(--primary))]">فتح تذكرة دعم</h2><p className="mt-1 font-arabic text-[10px] text-[hsl(var(--muted-foreground))]">أرسل تفاصيل المشكلة إلى خدمة العملاء عبر واتساب.</p></div></div>
              <label className="mt-6 block font-arabic text-xs font-bold text-[hsl(var(--foreground))]">نوع التذكرة<select value={ticketCategory} onChange={(event) => setTicketCategory(event.target.value)} className="mt-2 w-full rounded-xl border border-[hsl(var(--border))] bg-white px-4 py-3 font-arabic text-xs outline-none focus:border-[hsl(var(--primary))]"><option>استفسار عن طلب</option><option>مشكلة في الدفع</option><option>مشكلة في التوصيل</option><option>اقتراح أو شكوى</option></select></label>
              <label className="mt-4 block font-arabic text-xs font-bold text-[hsl(var(--foreground))]">تفاصيل التذكرة<textarea value={ticketMessage} onChange={(event) => setTicketMessage(event.target.value)} rows={5} placeholder="اكتب رقم الطلب وتفاصيل المشكلة..." className="mt-2 w-full resize-none rounded-xl border border-[hsl(var(--border))] bg-white px-4 py-3 font-arabic text-xs leading-6 outline-none focus:border-[hsl(var(--primary))]" /></label>
              <button type="button" onClick={submitTicket} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[hsl(var(--primary))] px-5 py-3.5 font-arabic text-xs font-bold text-white"><Send className="h-4 w-4" />إرسال التذكرة لخدمة العملاء</button>
            </section>
          </div>
        ) : customerEmail ? (
          <>
            {/* Wallet Card */}
            <div className="mb-6 overflow-hidden rounded-3xl border border-[#e4c66d] bg-gradient-to-br from-[#6e5210] via-[#b88a24] to-[#f0d47a] p-6 text-white shadow-xl shadow-[#b88a24]/25">
              <div className="flex items-center justify-between">
              <div className="text-right">
                <p className="font-arabic text-sm font-bold opacity-90">محفظة غيث الذهبية</p>
                <p className="mt-1 font-arabic text-2xl font-extrabold" dir="ltr">{(wallet?.balance ?? 0).toFixed(2)} ر.س</p>
              </div>
              <div className="flex items-center justify-center rounded-2xl bg-white/95 p-3 text-[#9a7219]">
                <Wallet className="h-6 w-6" />
              </div>
              </div>
              <div className="mt-5 flex gap-2">
                <input type="number" min="10" max="5000" step="1" value={topupAmount} onChange={(event) => setTopupAmount(event.target.value)} className="min-w-0 flex-1 rounded-xl border border-white/30 bg-white/95 px-3 py-3 font-sans text-sm font-bold text-[#6e5210] outline-none" aria-label="مبلغ شحن المحفظة" />
                <button type="button" disabled={topupLoading} onClick={() => void topup()} className="rounded-xl bg-[#10233a] px-5 py-3 font-arabic text-xs font-bold text-white disabled:opacity-60">{topupLoading ? 'جارٍ التحويل...' : 'شحن المحفظة'}</button>
              </div>
              <p className="mt-2 font-arabic text-[10px] text-white/80">الحد الأدنى للشحن 10 ر.س، ويتم تأكيد الرصيد بعد نجاح الدفع.</p>
            </div>
            {referral && <div className="mb-6 rounded-3xl border border-cyan-100 bg-cyan-50 p-5 text-center shadow-sm"><p className="font-arabic text-base font-extrabold text-[hsl(var(--primary))]">تبي رصيد مجاني؟</p><p className="mt-2 font-arabic text-xs leading-6 text-[hsl(var(--muted-foreground))]">شارك كودك مع أصدقائك. عند إتمام أول طلب مؤهل باستخدامه، تحصل على {referral.reward} ر.س في محفظتك.</p><div className="mt-4 flex overflow-hidden rounded-xl border border-cyan-200 bg-white"><bdi className="flex-1 px-4 py-3 font-sans text-sm font-extrabold tracking-widest text-[hsl(var(--primary))]">{referral.code}</bdi><button type="button" onClick={() => void navigator.clipboard.writeText(referral.code).then(() => setNotice('تم نسخ كود الإحالة'))} className="border-r border-cyan-200 px-4 font-arabic text-xs font-bold text-[hsl(var(--primary))]">نسخ</button><button type="button" onClick={() => void shareReferral()} className="border-r border-cyan-200 px-4 font-arabic text-xs font-bold text-[hsl(var(--primary))]">مشاركة</button></div></div>}
            {walletError && <p className="mb-4 rounded-xl bg-red-50 p-3 font-arabic text-xs text-red-700">{walletError}</p>}
            {!!wallet?.transactions.length && <div className="mb-6 rounded-2xl border border-[#e4c66d]/60 bg-white p-4"><h3 className="font-arabic text-sm font-bold text-[#6e5210]">آخر العمليات</h3><div className="mt-3 divide-y">{wallet.transactions.slice(0, 5).map((transaction) => <div key={transaction.id} className="flex items-center justify-between py-3"><div><p className="font-arabic text-xs font-bold">{transaction.kind === 'topup' ? 'شحن المحفظة' : transaction.kind === 'referral' ? 'مكافأة إحالة' : 'شراء من المحفظة'}</p><p className="mt-1 font-arabic text-[9px] text-slate-500">{new Date(transaction.createdAt).toLocaleDateString('ar-SA')}</p></div><strong className={`font-sans text-xs ${transaction.amount > 0 ? 'text-green-700' : 'text-red-600'}`}>{transaction.amount > 0 ? '+' : ''}{transaction.amount.toFixed(2)} ر.س</strong></div>)}</div></div>}

            {/* Group 1 */}
            <div className="mb-4 overflow-hidden rounded-2xl border border-[hsl(var(--border))] shadow-sm">
              <ListItem icon={User} label="الملف الشخصي" onClick={openProfile} />
              <ListItem icon={MapPin} label="العناوين" onClick={openProfile} />
            </div>

            {/* Group 2 */}
            <div className="mb-4 overflow-hidden rounded-2xl border border-[hsl(var(--border))] shadow-sm">
              <ListItem icon={Settings} label="الإعدادات" onClick={openProfile} />
              <ListItem icon={HelpCircle} label="خدمة العملاء" onClick={() => openCustomerService()} />
              <ListItem icon={Ticket} label="التذاكر" onClick={() => setLocation('/tickets')} />
            </div>

            {/* Group 3 */}
            <div className="mb-4 overflow-hidden rounded-2xl border border-[hsl(var(--border))] shadow-sm">
              <ListItem icon={ShieldCheck} label="سياسة الخصوصية" onClick={() => setLocation('/privacy')} />
              <ListItem icon={FileText} label="شروط الاستخدام" onClick={() => setLocation('/terms')} />
            </div>

            {/* Logout */}
            <div className="overflow-hidden rounded-2xl border border-[hsl(var(--border))] shadow-sm">
              <button 
                onClick={() => { logout(); setLocation('/'); }}
                className="flex w-full items-center justify-center gap-3 bg-white p-4 text-red-500 transition-colors hover:bg-red-50"
              >
                <LogOut className="h-5 w-5" strokeWidth={1.5} />
                <span className="font-arabic text-sm font-bold">تسجيل الخروج</span>
              </button>
            </div>
          </>
        ) : (
          <div className="mt-10 flex flex-col items-center justify-center text-center">
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[hsl(var(--muted))] text-[hsl(var(--primary))]">
              <User className="h-8 w-8" />
            </div>
            <h2 className="mb-2 font-arabic text-lg font-bold text-[hsl(var(--foreground))]">أهلاً بك في غيث</h2>
            <p className="mb-6 font-arabic text-sm text-[hsl(var(--muted-foreground))]">قم بتسجيل الدخول للوصول إلى كافة الخدمات</p>
            <button 
              onClick={openAuth}
              className="w-full max-w-[200px] rounded-2xl bg-[hsl(var(--primary))] py-3.5 font-arabic text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5"
            >
              تسجيل الدخول
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
