import { calculateInclusiveVat, INVOICE_TAX_LABELS } from "@workspace/invoice-tax";

export function invoiceTaxRows(
  total: number,
  formatPrice: (value: number) => string,
) {
  const tax = calculateInclusiveVat(total);
  return `<tr><td style="padding:10px 6px 6px;border-top:1px solid #e7e1d7">${INVOICE_TAX_LABELS.beforeTax}</td><td style="padding:10px 6px 6px;border-top:1px solid #e7e1d7;text-align:left">${formatPrice(tax.totalBeforeTax)}</td></tr>
    <tr><td style="padding:6px">${INVOICE_TAX_LABELS.vat}</td><td style="padding:6px;text-align:left">${formatPrice(tax.vatAmount)}</td></tr>
    <tr><td style="padding:14px 6px 6px;font-size:16px;font-weight:700">${INVOICE_TAX_LABELS.afterTax}</td><td style="padding:14px 6px 6px;text-align:left;font-size:18px;font-weight:700;color:#b8872d">${formatPrice(tax.totalAfterTax)}</td></tr>`;
}