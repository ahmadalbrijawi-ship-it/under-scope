import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFile } from "node:fs/promises";
import { calculateInclusiveVat, INVOICE_TAX_LABELS, VAT_RATE } from "@workspace/invoice-tax";

describe("invoice tax presentation", () => {
  it("keeps inclusive VAT totals balanced to the nearest halala", () => {
    for (const total of [0, 0.01, 99.99, 115, 735.5, 1234.56]) {
      const tax = calculateInclusiveVat(total);
      assert.equal(Math.round((tax.totalBeforeTax + tax.vatAmount) * 100), Math.round(tax.totalAfterTax * 100));
      assert.ok(Math.abs(tax.vatAmount - tax.totalBeforeTax * VAT_RATE) <= 0.01);
    }
  });

  it("keeps the three tax rows in the invoice modal and PDF", async () => {
    const [app, pdf] = await Promise.all([
      readFile(new URL("../App.tsx", import.meta.url), "utf8"),
      readFile(new URL("./order-invoice-pdf.ts", import.meta.url), "utf8"),
    ]);
    for (const source of [app, pdf]) {
      assert.match(source, /INVOICE_TAX_LABELS\.beforeTax/);
      assert.match(source, /INVOICE_TAX_LABELS\.vat/);
      assert.match(source, /INVOICE_TAX_LABELS\.afterTax/);
      assert.match(source, /calculateInclusiveVat/);
    }
    assert.deepEqual(Object.values(INVOICE_TAX_LABELS), [
      "الإجمالي قبل الضريبة",
      "ضريبة القيمة المضافة (15٪)",
      "الإجمالي بعد الضريبة",
    ]);
  });
});