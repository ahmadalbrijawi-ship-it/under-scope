import assert from "node:assert/strict";
import { inflateSync } from "node:zlib";
import { describe, it } from "node:test";
import { createInvoicePdf } from "./invoice-pdf.ts";

function decodePdfString(value: string) {
  const bytes: number[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const character = value.charCodeAt(index);
    if (character !== 0x5c) {
      bytes.push(character);
      continue;
    }

    const escaped = value[++index];
    if (escaped === undefined) break;
    const octal = escaped.match(/[0-7]/) ? `${escaped}${value.slice(index + 1, index + 3).match(/^[0-7]{0,2}/)?.[0] ?? ""}` : "";
    if (octal) {
      bytes.push(Number.parseInt(octal, 8));
      index += octal.length - 1;
    } else {
      bytes.push(({ n: 0x0a, r: 0x0d, t: 0x09, b: 0x08, f: 0x0c } as Record<string, number>)[escaped] ?? escaped.charCodeAt(0));
    }
  }

  const data = Buffer.from(bytes);
  if (data[0] === 0xfe && data[1] === 0xff) {
    let decoded = "";
    for (let index = 2; index + 1 < data.length; index += 2) {
      decoded += String.fromCharCode((data[index]! << 8) | data[index + 1]!);
    }
    return decoded;
  }
  return data.toString("utf8");
}

function pdfText(pdf: Buffer) {
  const source = pdf.toString("latin1");
  const actualText: string[] = [];
  let cursor = 0;
  while (cursor < source.length) {
    const streamMatch = /stream\r?\n/g;
    streamMatch.lastIndex = cursor;
    const stream = streamMatch.exec(source);
    if (!stream || stream.index === undefined) break;
    const streamIndex = stream.index;
    const dictionaryEnd = source.lastIndexOf(">>", streamIndex);
    const dictionaryStart = source.lastIndexOf("<<", dictionaryEnd);
    const dictionary = source.slice(dictionaryStart, dictionaryEnd + 2);
    const length = Number(dictionary.match(/\/Length\s+(\d+)\b/)?.[1]);
    if (!Number.isSafeInteger(length) || length < 0) {
      cursor = streamIndex + stream[0].length;
      continue;
    }

    // Compressed bytes can contain the word "endstream"; trust the declared byte length.
    const contentStart = streamIndex + stream[0].length;
    const bytes = pdf.subarray(contentStart, contentStart + length);
    const endStream = source.indexOf("endstream", contentStart + length);
    if (endStream < 0) break;
    cursor = endStream + "endstream".length;

    let content: string;
    try {
      content = inflateSync(bytes).toString("latin1");
    } catch {
      content = bytes.toString("latin1");
    }
    const spans = [...content.matchAll(/\/ActualText\s*\(((?:\\.|[^\\)])*)\)/g)];
    for (const span of spans) {
      const value = decodePdfString(span[1]!);
      // The invoice generator reverses Arabic words for correct bidi extraction.
      actualText.push(/[\u0600-\u06ff]/u.test(value) ? Array.from(value).reverse().join("") : value);
    }
  }
  return actualText.join(" ");
}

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