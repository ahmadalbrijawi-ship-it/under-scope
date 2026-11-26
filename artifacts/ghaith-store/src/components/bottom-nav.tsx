import { Link, useLocation } from 'wouter';
import { Home, Tag, Package, MoreHorizontal, Wallet, Boxes } from 'lucide-react';

export function BottomNav() {
  const [location] = useLocation();

  const links = [
    { href: '/', icon: Home, label: 'الرئيسية' },
    { href: '/wholesale', icon: Boxes, label: 'الجملة' },
    { href: '/offers', icon: Tag, label: 'العروض' },
    { href: '/wallet', icon: Wallet, label: 'المحفظة' },
    { href: '/orders', icon: Package, label: 'الطلبات' },
    { href: '/more', icon: MoreHorizontal, label: 'المزيد' },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-between border-t border-[hsl(var(--border))] bg-[hsl(var(--card))] px-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] pt-2 md:hidden" dir="rtl">
      {links.map(({ href, icon: Icon, label }) => {
        const isActive = location === href;
        return (
          <Link key={href} href={href} className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-2 transition ${isActive ? 'text-[hsl(var(--primary))]' : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))]'}`}>
            <Icon className="h-6 w-6" strokeWidth={isActive ? 2.5 : 2} />
            <span className="font-arabic text-[10px] font-bold">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
