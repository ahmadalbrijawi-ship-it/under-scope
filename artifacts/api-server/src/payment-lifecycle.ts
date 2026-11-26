export function remainingPaymentMinor(total: string | number, walletAmountMinor: number) {
  return Math.round(Number(total) * 100) - walletAmountMinor;
}

export function paidOrderCancellationError(paymentStatus: string) {
  return paymentStatus === "مدفوع"
    ? "لا يمكن إلغاء طلب مدفوع قبل تنفيذ إجراء استرداد منفصل"
    : null;
}
