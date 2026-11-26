import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { describe, it } from "node:test";
import { createInvoicePdf } from "./invoice-pdf.ts";

const pdfText = (pdf: Buffer) =>
  execFileSync("pdftotext", ["-raw", "-", "-"], { input: pdf }).toString("utf8");

const invoice = {
  id: 144,
  createdAt: new Date("2026-09-23T12:00:00Z"),
  customerName: "عميل غيث",
  items: [{ productName: "كرتون مياه", quantity: 1, unitPrice: 10 }],
  subtotal: 10,
  discountAmount: 0,
  deliveryFee: 0,
  cashOnDeliveryFee: 0,
  total: 11.5,
  paymentMethod: "دفع إلكتروني",
  paymentStatus: "مدفوع",
};

describe("emailed invoice PDF", () => {
  it("produces a PDF containing the order's invoice data", async () => {
    const pdf = await createInvoicePdf(invoice);
    assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
    assert.ok(pdf.length > 3000);
    assert.match(pdf.toString("latin1"), /\/Type \/Page\b/);
    const text = pdfText(pdf);
    for (const expected of ["فاتورة", "مبيعات", "كرتون", "مياه", "ضريبة", "11.50", "314746852900003"]) {
      assert.ok(text.includes(expected), `Invoice PDF is missing ${expected}`);
    }
  });

  it("paginates long invoices without dropping product names or totals", async () => {
    const pdf = await createInvoicePdf({
      ...invoice,
      items: Array.from({ length: 30 }, (_, i) => ({
        productName: `كرتون مياه معدنية طبيعية معبأة للاستخدام اليومي والمناسبات رقم ${i + 1}`,
        quantity: 1,
        unitPrice: 10,
      })),
      subtotal: 300,
      total: 345,
    });
    assert.ok((pdf.toString("latin1").match(/\/Type \/Page\b/g) ?? []).length >= 2);
    const text = pdfText(pdf);
    assert.equal((text.match(/معبأة/g) ?? []).length, 30);
    assert.equal((text.match(/والمناسبات/g) ?? []).length, 30);
    assert.ok(text.includes("345.00"));
  });

  it("includes discount, delivery, cash-on-delivery fee and VAT amounts", async () => {
    const pdf = await createInvoicePdf({
      ...invoice,
      subtotal: 676,
      items: [{ productName: "مياه", quantity: 2, unitPrice: 338 }],
      discountAmount: 25,
      discountCode: "SAVE25",
      deliveryFee: 12,
      cashOnDeliveryFee: 10,
      total: 773.95,
      paymentMethod: "الدفع عند الاستلام",
    });
    const text = pdfText(pdf);
    for (const expected of ["SAVE25", "-25.00", "12.00", "10.00", "673.00", "100.95", "773.95", "15%"]) {
      assert.ok(text.includes(expected), `Invoice PDF is missing ${expected}`);
    }
  });
});