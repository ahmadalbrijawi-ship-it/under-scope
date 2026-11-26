import { formatPrice, type CustomerOrder } from '../App';

export function OrderItemsList({ order, compact = false }: { order: Pick<CustomerOrder, 'id' | 'items'>; compact?: boolean }) {
  if (!order.items.length) return <p className="font-arabic text-xs text-[hsl(var(--muted-foreground))]">لا توجد منتجات مسجلة لهذا الطلب.</p>;
  return (
    <ul className="space-y-1.5" data-testid={`list-order-items-${order.id}`}>
      {order.items.map((item, index) => (
        <li key={`${item.productId}-${index}`} className="flex items-center justify-between gap-3 font-arabic text-xs" data-testid={`row-order-item-${order.id}-${item.productId}`}>
          <span className="min-w-0 truncate text-[hsl(var(--foreground))]">{item.productName}</span>
          <span className="flex shrink-0 items-center gap-3">
            <span className="rounded-full bg-[hsl(var(--muted))] px-2 py-0.5 text-[10px] font-bold text-[hsl(var(--primary))]">الكمية {item.quantity}</span>
            {!compact && <strong className="text-[hsl(var(--primary))]">{formatPrice(Number(item.unitPrice) * item.quantity)}</strong>}
          </span>
        </li>
      ))}
    </ul>
  );
}
