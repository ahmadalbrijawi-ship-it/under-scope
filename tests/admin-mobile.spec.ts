import { expect, test, type Locator, type Page } from "@playwright/test";

const username = process.env.ADMIN_USERNAME;
const password = process.env.ADMIN_PASSWORD;

if (!username || !password) {
  throw new Error("ADMIN_USERNAME and ADMIN_PASSWORD are required for the authenticated admin test.");
}

const fixtures = {
  summary: {
    revenue: 0,
    paidOrders: 0,
    averageOrder: 0,
    customers: 0,
    orders: 1,
    pendingPaymentOrders: 1,
    shippedOrders: 0,
    completedOrders: 0,
    statusCounts: [],
    dailySales: [],
    topProducts: [],
    recentOrders: [],
    invoiceDeliveryFailures: [],
  },
  products: [{
    id: 910001,
    name: "منتج اختبار العرض",
    detail: "بيانات للعرض فقط",
    price: 10,
    category: "عبوات المياه",
    catalog: "regular",
    visual: "bottle",
    badge: "",
    imageUrl: "",
    isActive: true,
    companyId: 920001,
  }],
  companies: [{
    id: 920001,
    name: "شركة اختبار العرض",
    logoUrl: "",
    isActive: true,
    sortOrder: 1,
  }],
  advertisements: [{
    id: 930001,
    title: "إعلان اختبار العرض",
    description: "بيانات للعرض فقط",
    imageUrl: "/ghayth-logo.jpeg",
    linkUrl: "/offers",
    isActive: true,
    sortOrder: 1,
  }],
  discountCodes: [{
    id: 940001,
    code: "DISPLAY10",
    percentage: 10,
    maxDiscount: null,
    startsAt: null,
    expiresAt: null,
    isActive: true,
  }],
  orders: [{
    id: 950001,
    customerName: "عميل اختبار العرض",
    customerPhone: "0500000000",
    total: 10,
    status: "بانتظار الدفع",
    paymentStatus: "بانتظار الدفع",
  }],
};

async function expectNoHorizontalPageClipping(page: Page) {
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(dimensions.content, "admin page must not overflow the phone viewport").toBeLessThanOrEqual(dimensions.viewport + 1);
}

async function expectFormReachable(page: Page, form: Locator, actionLabel: string) {
  await expect(form).toBeVisible();
  const formBox = await form.boundingBox();
  expect(formBox).not.toBeNull();
  expect(formBox!.x).toBeGreaterThanOrEqual(-1);
  expect(formBox!.x + formBox!.width).toBeLessThanOrEqual((page.viewportSize()?.width ?? 390) + 1);

  const action = form.getByRole("button", { name: actionLabel });
  await action.scrollIntoViewIfNeeded();
  await expect(action).toBeVisible();
  const actionBox = await action.boundingBox();
  expect(actionBox).not.toBeNull();
  expect(actionBox!.y).toBeGreaterThanOrEqual(0);
  expect(actionBox!.y + actionBox!.height).toBeLessThanOrEqual(page.viewportSize()?.height ?? 844);
  await expectNoHorizontalPageClipping(page);
}

test("تبقى أقسام ونماذج الإدارة كاملة على الهاتف دون تغيير البيانات", async ({ page }) => {
  await page.goto("/admin");
  await page.locator('input[autocomplete="username"]').fill(username);
  await page.locator('input[autocomplete="current-password"]').fill(password);
  await page.getByTestId("button-admin-login").click();
  await expect(page.getByRole("heading", { name: "نظرة عامة" })).toBeVisible();

  let blockedWrites = 0;
  await page.route("**/api/admin/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (request.method() !== "GET") {
      blockedWrites += 1;
      await route.abort("blockedbyclient");
      return;
    }

    const bodies: Record<string, unknown> = {
      "/api/admin/summary": fixtures.summary,
      "/api/admin/products": fixtures.products,
      "/api/admin/companies": fixtures.companies,
      "/api/admin/advertisements": fixtures.advertisements,
      "/api/admin/discount-codes": fixtures.discountCodes,
      "/api/admin/orders": fixtures.orders,
      "/api/admin/contact-settings": { whatsappNumber: "0500000000" },
    };
    if (path in bodies) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(bodies[path]) });
      return;
    }
    await route.continue();
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "نظرة عامة" })).toBeVisible();

  await page.getByRole("button", { name: "الطلبات" }).click();
  await expect(page.getByRole("heading", { name: "الطلبات" })).toBeVisible();
  await expect(page.getByLabel("تغيير حالة الطلب 950001")).toBeVisible();
  await expectNoHorizontalPageClipping(page);

  await page.getByRole("button", { name: "المنتجات" }).click();
  await page.getByRole("button", { name: "إضافة منتج" }).click();
  await expectFormReachable(page, page.getByRole("heading", { name: "إضافة منتج جديد" }).locator(".."), "حفظ المنتج");
  await page.getByRole("button", { name: "إلغاء" }).click();
  await page.getByRole("button", { name: "تعديل منتج اختبار العرض" }).click();
  await expectFormReachable(page, page.getByRole("heading", { name: "تعديل منتج" }).locator(".."), "حفظ المنتج");

  await page.getByRole("button", { name: "الشركات" }).click();
  await page.getByRole("button", { name: "إضافة شركة" }).click();
  await expectFormReachable(page, page.getByRole("heading", { name: "إضافة شركة جديدة" }).locator(".."), "حفظ الشركة");
  await page.getByRole("button", { name: "إلغاء" }).click();
  await page.getByRole("button", { name: "تعديل شركة اختبار العرض" }).click();
  await expectFormReachable(page, page.getByRole("heading", { name: "تعديل شركة" }).locator(".."), "حفظ الشركة");

  await page.getByRole("button", { name: "الإعلانات" }).click();
  await page.getByRole("button", { name: "إضافة إعلان" }).click();
  await expectFormReachable(page, page.getByRole("heading", { name: "إضافة إعلان جديد" }).locator(".."), "حفظ الإعلان");
  await page.getByRole("button", { name: "إلغاء" }).click();
  await page.getByRole("button", { name: "تعديل إعلان اختبار العرض" }).click();
  await expectFormReachable(page, page.getByRole("heading", { name: "تعديل الإعلان" }).locator(".."), "حفظ الإعلان");

  await page.getByRole("button", { name: "أكواد الخصم" }).click();
  await page.getByRole("button", { name: "إضافة كود خصم" }).click();
  await expectFormReachable(page, page.getByRole("heading", { name: "إضافة كود خصم جديد" }).locator(".."), "حفظ كود الخصم");
  await page.getByRole("button", { name: "إلغاء" }).click();
  await page.getByTitle("تعديل الكود").click();
  await expectFormReachable(page, page.getByRole("heading", { name: "تعديل كود الخصم" }).locator(".."), "حفظ كود الخصم");

  await page.getByRole("button", { name: "إعدادات التواصل" }).click();
  await expectFormReachable(page, page.getByRole("button", { name: "حفظ إعدادات التواصل" }).locator("xpath=ancestor::form"), "حفظ إعدادات التواصل");

  expect(blockedWrites, "the layout test must not attempt any admin mutation").toBe(0);
});