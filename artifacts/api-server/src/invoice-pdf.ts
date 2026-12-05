import PDFDocument from "pdfkit";
import { fileURLToPath } from "node:url";
import { calculateInclusiveVat } from "@workspace/invoice-tax";

const arabicFont = fileURLToPath(new URL("../assets/NotoNaskhArabic.ttf", import.meta.url));
const TAX_NUMBER = "314746852900003";

export type PdfInvoice = {
  id: number;
  createdAt: Date;
  customerName: string;
  items: readonly { productName: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  discountAmount: number;
  discountCode?: string | null;
  deliveryFee: number;
  cashOnDeliveryFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
};

const money = (amount: number) => `${amount.toFixed(2)} ر.س`;

export async function createInvoicePdf(invoice: PdfInvoice): Promise<Buffer> {
  const pdf = new PDFDocument({ size: "A4", margin: 46, tagged: true, info: {
    Title: `فاتورة غيث رقم ${invoice.id}`,
    Author: "غيث",
  } });
  pdf.registerFont("arabic", arabicFont).font("arabic");
  const chunks: Buffer[] = [];
  pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve, reject) => {
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });

  const left = 46;
  const right = 549;
  const width = right - left;
  const drawText = (value: string, y: number, size = 11, color = "#10233a", rightEdge = right, leftEdge = left) => {
    pdf.font("arabic").fillColor(color).fontSize(size);
    let x = rightEdge;
    for (const word of value.trim().split(/\s+/)) {
      const wordWidth = pdf.widthOfString(word);
      if (x - wordWidth < leftEdge) break;
      x -= wordWidth;
      // Font shaping changes Arabic glyph IDs. Mark the original Unicode word
      // so PDF viewers can copy/search it without receiving reversed glyphs.
      // PDF extractors apply bidi reordering to the marked RTL span. Supply
      // code points in visual order so the extracted text reads correctly.
      const actual = word === "ر.س"
        ? word
        : /[\u0600-\u06ff]/.test(word) ? Array.from(word).reverse().join("") : word;
      pdf.markContent("Span", { actual });
      pdf.text(word, x, y, { lineBreak: false });
      pdf.endMarkedContent();
      x -= size * 0.45;
    }
  };
  const wrapText = (value: string, size: number, maxWidth: number) => {
    pdf.font("arabic").fontSize(size);
    const lines: string[] = [];
    let line = "";
    const words = value.trim().split(/\s+/);
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      const candidateWidth = candidate.split(/\s+/).reduce((total, part) => total + pdf.widthOfString(part) + size * 0.45, 0);
      if (candidateWidth <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      // A single unbroken product name can also exceed a column. Split it
      // rather than silently dropping characters from the invoice.
      let segment = "";
      for (const char of word) {
        if (segment && pdf.widthOfString(segment + char) > maxWidth) {
          lines.push(segment);
          segment = "";
        }
        segment += char;
      }
      line = segment;
    }
    if (line) lines.push(line);
    return lines;
  };
  const heading = () => {
    pdf.rect(0, 0, 595, 128).fill("#10233a");
    drawText("غيث · GHAYTH", 30, 14, "#d4ad62");
    drawText("فاتورة مبيعات", 59, 22, "#ffffff");
    drawText(`طلب رقم #${invoice.id}`, 96, 10, "#d6dde5");
    pdf.fontSize(10).fillColor("#d6dde5").text(invoice.createdAt.toISOString().slice(0, 10), left, 96, { lineBreak: false });
    pdf.fillColor("#10233a");
  };
  heading();
  let y = 155;
  const customerLines = wrapText(`العميل: ${invoice.customerName}`, 12, width);
  for (const line of customerLines) {
    drawText(line, y, 12);
    y += 18;
  }
  y += 18;

  const row = (label: string, value: string, height = 34) => {
    drawText(label, y + 7, 11, "#10233a", 539, 259);
    drawText(value, y + 7, 11, "#10233a", 223, 52);
    pdf.strokeColor("#e7e1d7").moveTo(left, y + height).lineTo(right, y + height).stroke();
    y += height;
  };
  const tableHeader = () => {
    pdf.rect(left, y, width, 31).fill("#f3f0ea");
    drawText("المنتج", y + 7, 10, "#10233a", 539, 280);
    drawText("الكمية", y + 7, 10, "#10233a", 275, 225);
    drawText("الإجمالي", y + 7, 10, "#10233a", 223, 52);
    y += 34;
  };
  tableHeader();
  for (const item of invoice.items) {
    const nameLines = wrapText(item.productName, 11, 259);
    const rowHeight = Math.max(32, nameLines.length * 16 + 12);
    if (y + rowHeight > 740) {
      pdf.addPage();
      y = 48;
      drawText(`فاتورة طلب #${invoice.id} — متابعة`, y, 15);
      y += 42;
      tableHeader();
    }
    nameLines.forEach((line, index) => drawText(line, y + 5 + index * 16, 11, "#10233a", 539, 280));
    drawText(String(item.quantity), y + 5, 11, "#10233a", 275, 225);
    drawText(money(item.quantity * item.unitPrice), y + 5, 11, "#10233a", 223, 52);
    pdf.strokeColor("#e7e1d7").moveTo(left, y + rowHeight).lineTo(right, y + rowHeight).stroke();
    y += rowHeight;
  }
  const totalsHeight = (4 + Number(invoice.discountAmount > 0) + Number(invoice.cashOnDeliveryFee > 0)) * 34 + 10 + 48 + 111;
  if (y + totalsHeight > 760) {
    pdf.addPage();
    y = 48;
    drawText(`فاتورة طلب #${invoice.id} — الإجمالي`, y, 15);
    y += 44;
  } else y += 16;
  row("المجموع الفرعي", money(invoice.subtotal));
  if (invoice.discountAmount > 0) row(`خصم كود ${invoice.discountCode ?? ""}`, `-${money(invoice.discountAmount)}`);
  row("رسوم التوصيل", invoice.deliveryFee > 0 ? money(invoice.deliveryFee) : "مجانًا");
  if (invoice.cashOnDeliveryFee > 0) row("رسوم الدفع عند الاستلام", money(invoice.cashOnDeliveryFee));
  const tax = calculateInclusiveVat(invoice.total);
  row("الإجمالي قبل الضريبة", money(tax.totalBeforeTax));
  row("ضريبة القيمة المضافة", money(tax.vatAmount));
  pdf.markContent("Span", { actual: "15%" });
  pdf.font("Helvetica").fontSize(10).fillColor("#10233a").text("15%", 263, y - 27, { lineBreak: false });
  pdf.endMarkedContent();
  y += 10;
  drawText("الإجمالي بعد الضريبة", y, 16);
  drawText(money(tax.totalAfterTax), y, 16, "#b8872d", 224, 52);
  y += 48;
  pdf.roundedRect(left, y, width, 94, 10).fill("#f7f5f0");
  drawText(`طريقة الدفع: ${invoice.paymentMethod}`, y + 12, 11);
  drawText(`حالة الدفع: ${invoice.paymentStatus}`, y + 37, 11);
  drawText(`الرقم الضريبي: ${TAX_NUMBER}`, y + 62, 11);
  y += 111;
  drawText("هذه فاتورة إلكترونية صادرة من منصة غيث لتوصيل المياه.", y, 10, "#667180");
  pdf.end();
  return finished;
}