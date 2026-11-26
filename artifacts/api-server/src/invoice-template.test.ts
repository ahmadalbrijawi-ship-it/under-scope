import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateInclusiveVat, INVOICE_TAX_LABELS, VAT_RATE } from "@workspace/invoice-tax";
import { invoiceTaxRows } from "./invoice-template.ts";

describe("invoice email tax rows", () => {
  it("shows net, 15% VAT, and inclusive total with balanced currency rounding", () => {
    for (const total of [0.01, 99.99, 115, 735.5, 1234.56]) {
      const tax = calculateInclusiveVat(total);
      assert.equal(Math.round((tax.totalBeforeTax + tax.vatAmount) * 100), Math.round(tax.totalAfterTax * 100));
      assert.ok(Math.abs(tax.vatAmount - tax.totalBeforeTax * VAT_RATE) <= 0.01);

      const html = invoiceTaxRows(total, (value) => value.toFixed(2));
      assert.ok(html.includes(INVOICE_TAX_LABELS.beforeTax));
      assert.ok(html.includes(INVOICE_TAX_LABELS.vat));
      assert.ok(html.includes(INVOICE_TAX_LABELS.afterTax));
      assert.ok(html.includes(tax.totalBeforeTax.toFixed(2)));
      assert.ok(html.includes(tax.vatAmount.toFixed(2)));
      assert.ok(html.includes(tax.totalAfterTax.toFixed(2)));
    }
  });
});