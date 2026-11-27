import { calculateInclusiveVat, INVOICE_TAX_LABELS } from "@workspace/invoice-tax";

export type OrderInvoice = {
  id: number;
  customerName: string;
  customerPhone: string;
  customerCity?: string;
  customerAddress?: string;
  total: number;
  subtotal?: number;
  discountCode?: string | null;
  discountPercentage?: number | null;
  discountAmount?: number;
  deliveryFee?: number;
  cashOnDeliveryFee?: number;
  paymentMethod?: string;
  status: string;
  paymentStatus: string;
  createdAt: string;
  items: Array<{
    productName: string;
    quantity: number;
    unitPrice: string | number;
  }>;
};

const PAGE_WIDTH = 1240;
const PAGE_HEIGHT = 1754;
const RENDER_SCALE = 1.5;
const RENDER_WIDTH = PAGE_WIDTH * RENDER_SCALE;
const RENDER_HEIGHT = PAGE_HEIGHT * RENDER_SCALE;
const PDF_WIDTH = 595.28;
const PDF_HEIGHT = 841.89;
const ITEMS_PER_PAGE = 10;
const FONT_STACK = '"Noto Kufi Arabic", Arial, sans-serif';
const encoder = new TextEncoder();
function price(value: number) {
  return `${value.toLocaleString("ar-SA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ر.س`;
}

function date(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? "—"
    : parsed.toLocaleDateString("ar-SA-u-ca-gregory", { day: "numeric", month: "long", year: "numeric" });
}

function text(context: CanvasRenderingContext2D, value: string, x: number, y: number, align: CanvasTextAlign = "right") {
  context.direction = "rtl";
  context.textAlign = align;
  context.fillText(value, x, y);
}

function truncate(context: CanvasRenderingContext2D, value: string, width: number) {
  if (context.measureText(value).width <= width) return value;
  let result = value;
  while (result.length > 1 && context.measureText(`${result}…`).width > width) result = result.slice(0, -1);
  return `${result}…`;
}

function roundRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
}

function buildInvoicePage(order: OrderInvoice, items: OrderInvoice["items"], pageNumber: number, pageCount: number, isFinalPage: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = RENDER_WIDTH;
  canvas.height = RENDER_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("تعذر تجهيز صفحة الفاتورة");
  context.scale(RENDER_SCALE, RENDER_SCALE);

  const navy = "#18273A";
  const deepNavy = "#111D2C";
  const gold = "#B69962";
  const ink = "#30231E";
  const muted = "#776B60";
  const border = "#DED2C3";
  const soft = "#F3EBE1";
  const paid = order.paymentStatus === "مدفوع";
  const { totalBeforeTax, vatAmount } = calculateInclusiveVat(order.total);

  context.fillStyle = "#FFFFFF";
  context.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);

  context.fillStyle = navy;
  context.fillRect(0, 0, PAGE_WIDTH, 236);
  context.fillStyle = gold;
  context.fillRect(0, 226, PAGE_WIDTH, 10);

  context.strokeStyle = gold;
  context.lineWidth = 4;
  context.beginPath();
  context.arc(1080, 92, 42, 0, Math.PI * 2);
  context.stroke();
  context.lineWidth = 2;
  context.beginPath();
  context.arc(1080, 92, 28, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = gold;
  context.beginPath();
  context.ellipse(1080, 92, 8, 18, Math.PI / 4, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#F3EBE1";
  context.font = `700 42px ${FONT_STACK}`;
  text(context, "أندر سكوب", 1015, 88);
  context.fillStyle = "#B69962";
  context.font = `500 17px ${FONT_STACK}`;
  text(context, "UNDER SCOPE", 1015, 122);

  context.fillStyle = "#F3EBE1";
  context.font = `700 40px ${FONT_STACK}`;
  text(context, pageNumber === 1 ? "فاتورة مبيعات" : "فاتورة مبيعات — متابعة", 130, 90, "left");
  context.fillStyle = "#B69962";
  context.font = `500 20px ${FONT_STACK}`;
  text(context, `INV-${String(order.id).padStart(5, "0")}`, 130, 126, "left");

  context.fillStyle = ink;
  context.font = `700 34px ${FONT_STACK}`;
  text(context, `فاتورة الطلب #${order.id}`, 1120, 314);
  context.fillStyle = muted;
  context.font = `500 22px ${FONT_STACK}`;
  text(context, `تاريخ الإصدار: ${date(order.createdAt)}`, 1120, 354);

  context.fillStyle = soft;
  roundRect(context, 690, 388, 430, 164, 18);
  context.fillStyle = muted;
  context.font = `600 18px ${FONT_STACK}`;
  text(context, "الفاتورة إلى", 1080, 426);
  context.fillStyle = ink;
  context.font = `700 26px ${FONT_STACK}`;
  text(context, order.customerName || "عميل", 1080, 464);
  context.fillStyle = muted;
  context.font = `500 19px ${FONT_STACK}`;
  text(context, order.customerPhone || "—", 1080, 495);
  context.font = `500 17px ${FONT_STACK}`;
  text(context, truncate(context, [order.customerCity, order.customerAddress].filter(Boolean).join(" — ") || "—", 360), 1080, 527);

  context.fillStyle = paid ? "#EAF8EF" : "#FFF7E5";
  roundRect(context, 120, 408, 250, 74, 37);
  context.fillStyle = paid ? "#167343" : "#9A6100";
  context.font = `700 22px ${FONT_STACK}`;
  text(context, paid ? "● مدفوع" : `● ${order.paymentStatus}`, 245, 455, "center");

  const tableTop = 564;
  context.fillStyle = deepNavy;
  roundRect(context, 80, tableTop, 1080, 64, 14);
  context.fillStyle = "#FFFFFF";
  context.font = `700 19px ${FONT_STACK}`;
  text(context, "الصنف", 1105, tableTop + 40);
  text(context, "الكمية", 715, tableTop + 40);
  text(context, "سعر الوحدة", 495, tableTop + 40);
  text(context, "الإجمالي", 205, tableTop + 40);

  const rowHeight = 72;
  items.forEach((item, index) => {
    const rowTop = tableTop + 64 + index * rowHeight;
    context.fillStyle = index % 2 === 0 ? "#F8F5EF" : soft;
    context.fillRect(80, rowTop, 1080, rowHeight);
    context.strokeStyle = border;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(80, rowTop + rowHeight);
    context.lineTo(1160, rowTop + rowHeight);
    context.stroke();

    context.fillStyle = ink;
    context.font = `600 21px ${FONT_STACK}`;
    text(context, truncate(context, item.productName, 350), 1105, rowTop + 45);
    context.fillStyle = muted;
    context.font = `600 20px ${FONT_STACK}`;
    text(context, `× ${item.quantity}`, 715, rowTop + 45);
    text(context, price(Number(item.unitPrice)), 495, rowTop + 45);
    context.fillStyle = ink;
    context.font = `700 20px ${FONT_STACK}`;
    text(context, price(Number(item.unitPrice) * item.quantity), 205, rowTop + 45);
  });

  const bottom = tableTop + 64 + Math.max(items.length, 1) * rowHeight;
  if (isFinalPage) {
    context.fillStyle = "#F3EDF6";
    roundRect(context, 620, bottom + 50, 540, 280, 22);

    let yOffset = bottom + 90;

    if (order.subtotal !== undefined) {
      context.fillStyle = muted;
      context.font = `600 18px ${FONT_STACK}`;
      text(context, "المجموع الفرعي", 1105, yOffset);
      text(context, price(order.subtotal), 700, yOffset);
      yOffset += 30;

      if (order.discountCode) {
         context.fillStyle = "#167343";
         text(context, `خصم كود ${order.discountCode}`, 1105, yOffset);
         text(context, `-${price(order.discountAmount || 0)}`, 700, yOffset);
         yOffset += 30;
      }
      if (order.deliveryFee !== undefined) {
         context.fillStyle = muted;
         text(context, "رسوم التوصيل", 1105, yOffset);
         text(context, order.deliveryFee > 0 ? price(order.deliveryFee) : "مجاناً", 700, yOffset);
         yOffset += 30;
      }
      if (order.cashOnDeliveryFee !== undefined && order.cashOnDeliveryFee > 0) {
         context.fillStyle = "#9A6100";
         text(context, "رسوم الدفع عند الاستلام", 1105, yOffset);
         text(context, price(order.cashOnDeliveryFee), 700, yOffset);
         yOffset += 30;
      }
    }

    context.fillStyle = muted;
    context.font = `600 18px ${FONT_STACK}`;
    text(context, INVOICE_TAX_LABELS.beforeTax, 1105, yOffset);
    text(context, price(totalBeforeTax), 700, yOffset);
    yOffset += 30;
    text(context, INVOICE_TAX_LABELS.vat, 1105, yOffset);
    text(context, price(vatAmount), 700, yOffset);
    yOffset += 40;

      context.fillStyle = navy;
    context.font = `700 23px ${FONT_STACK}`;
    text(context, INVOICE_TAX_LABELS.afterTax, 1105, yOffset);
    context.font = `700 42px ${FONT_STACK}`;
    text(context, price(order.total), 700, yOffset + 10);

    context.fillStyle = muted;
    context.font = `600 18px ${FONT_STACK}`;
    text(context, `حالة الطلب: ${order.status}`, 600, bottom + 104, "left");
    text(context, `طريقة الدفع: ${order.paymentMethod === 'wallet' ? 'رصيد المحفظة' : order.paymentMethod === 'cash_on_delivery' ? 'الدفع عند الاستلام' : 'دفع إلكتروني'}`, 600, bottom + 142, "left");
    text(context, `حالة الدفع: ${order.paymentStatus}`, 600, bottom + 180, "left");
  }

  context.strokeStyle = border;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(80, 1590);
  context.lineTo(1160, 1590);
  context.stroke();
  context.fillStyle = navy;
  context.font = `700 21px ${FONT_STACK}`;
  text(context, "شكراً لتعاملكم مع أندر سكوب", 1120, 1642);
  context.fillStyle = muted;
  context.font = `500 17px ${FONT_STACK}`;
  text(context, "فاتورة إلكترونية صادرة عن أندر سكوب", 1120, 1680);
  text(context, `صفحة ${pageNumber} من ${pageCount}`, 120, 1660, "left");

  return canvas;
}

function encode(value: string) {
  return encoder.encode(value);
}

function merge(parts: Uint8Array[]) {
  const size = parts.reduce((total, part) => total + part.length, 0);
  const output = new Uint8Array(size);
  let cursor = 0;
  parts.forEach((part) => {
    output.set(part, cursor);
    cursor += part.length;
  });
  return output;
}

async function canvasToJpeg(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.94));
  if (!blob) throw new Error("تعذر تجهيز صورة الفاتورة");
  return new Uint8Array(await blob.arrayBuffer());
}

function createPdf(images: Uint8Array[]) {
  const objectCount = 2 + images.length * 3;
  const objects: Array<Uint8Array[] | undefined> = Array.from({ length: objectCount + 1 });
  const pageReferences = images.map((_, index) => `${3 + index * 3} 0 R`).join(" ");
  objects[1] = [encode("<< /Type /Catalog /Pages 2 0 R >>")];
  objects[2] = [encode(`<< /Type /Pages /Kids [${pageReferences}] /Count ${images.length} >>`)];

  images.forEach((image, index) => {
    const pageObject = 3 + index * 3;
    const contentObject = pageObject + 1;
    const imageObject = pageObject + 2;
    objects[pageObject] = [encode(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_WIDTH} ${PDF_HEIGHT}] /Resources << /XObject << /Im0 ${imageObject} 0 R >> >> /Contents ${contentObject} 0 R >>`)];
    const content = `q\n${PDF_WIDTH} 0 0 ${PDF_HEIGHT} 0 0 cm\n/Im0 Do\nQ\n`;
    objects[contentObject] = [encode(`<< /Length ${encode(content).length} >>\nstream\n${content}endstream`)];
    objects[imageObject] = [
      encode(`<< /Type /XObject /Subtype /Image /Width ${RENDER_WIDTH} /Height ${RENDER_HEIGHT} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`),
      image,
      encode("\nendstream"),
    ];
  });

  const output: Uint8Array[] = [encode("%PDF-1.4\n%âãÏÓ\n")];
  const offsets: number[] = [0];
  let length = output[0].length;
  for (let index = 1; index <= objectCount; index += 1) {
    offsets[index] = length;
    const start = encode(`${index} 0 obj\n`);
    const content = objects[index] ?? [];
    const end = encode("\nendobj\n");
    output.push(start, ...content, end);
    length += start.length + content.reduce((total, part) => total + part.length, 0) + end.length;
  }

  const xrefOffset = length;
  const xref = [
    `xref\n0 ${objectCount + 1}\n`,
    "0000000000 65535 f \n",
    ...offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`),
    `trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`,
  ].join("");
  output.push(encode(xref));
  return new Blob([merge(output)], { type: "application/pdf" });
}

async function waitForInvoiceFont() {
  if (!document.fonts) return;
  await document.fonts.load(`700 42px ${FONT_STACK}`, "فاتورة مبيعات");
  await document.fonts.load(`500 20px ${FONT_STACK}`, "12345 ر.س");
  await document.fonts.ready;
}

export async function downloadOrderInvoicePdf(order: OrderInvoice) {
  await waitForInvoiceFont();
  const items = order.items.length ? order.items : [{ productName: "تفاصيل الطلب", quantity: 1, unitPrice: order.total }];
  const chunks = Array.from({ length: Math.ceil(items.length / ITEMS_PER_PAGE) }, (_, index) => items.slice(index * ITEMS_PER_PAGE, (index + 1) * ITEMS_PER_PAGE));
  const canvases = chunks.map((chunk, index) => buildInvoicePage(order, chunk, index + 1, chunks.length, index === chunks.length - 1));
  const images = await Promise.all(canvases.map(canvasToJpeg));
  const pdf = createPdf(images);
  const url = URL.createObjectURL(pdf);
  const link = document.createElement("a");
  link.href = url;
  link.download = `underscope-invoice-${order.id}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}