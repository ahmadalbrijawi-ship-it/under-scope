export const VAT_RATE = 0.15;

export const INVOICE_TAX_LABELS = {
  beforeTax: "الإجمالي قبل الضريبة",
  vat: `ضريبة القيمة المضافة (${VAT_RATE * 100}٪)`,
  afterTax: "الإجمالي بعد الضريبة",
} as const;

function roundCurrency(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateInclusiveVat(total: number) {
  const totalAfterTax = roundCurrency(Number.isFinite(Number(total)) ? Number(total) : 0);
  const totalBeforeTax = roundCurrency(totalAfterTax / (1 + VAT_RATE));
  const vatAmount = roundCurrency(totalAfterTax - totalBeforeTax);
  return { totalBeforeTax, vatAmount, totalAfterTax };
}

export function calculateExclusiveVat(beforeTax: number) {
  const totalBeforeTax = roundCurrency(beforeTax);
  const vatAmount = roundCurrency(totalBeforeTax * VAT_RATE);
  return { totalBeforeTax, vatAmount, totalAfterTax: roundCurrency(totalBeforeTax + vatAmount) };
}