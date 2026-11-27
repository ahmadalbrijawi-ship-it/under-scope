import { expect, test } from "@playwright/test";

test("public site shows the approved profile, partners, WhatsApp and short project inquiry form", async ({ page, request }) => {
  for (const path of ["/api/admin/site-content", "/api/admin/service-requests", "/api/admin/service-request-settings"]) {
    expect((await request.get(path)).status()).toBe(401);
  }
  expect((await request.put("/api/admin/site-content", { data: {} })).status()).toBe(401);
  expect((await request.post("/api/service-requests", { data: { companyName: "invalid" } })).status()).toBe(400);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "نرى الصورة كاملة." })).toBeVisible();
  await expect(page.locator("#partners img")).toHaveCount(10);
  expect(await page.locator("#partners img").evaluateAll((images) => images.every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
  await expect(page.getByText("السجل التجاري: 7055587682")).toBeVisible();
  await expect(page.locator('a[href="https://wa.me/966554894419"]')).toHaveCount(1);
  await expect(page.locator('a[href="https://wa.me/966501169262"]')).toHaveCount(1);
  await expect(page.locator("#logistics")).toContainText("الإدارة المالية");
  await expect(page.locator("#logistics")).toContainText("المخالفات التجارية");
  await page.locator("#service-request summary").click();
  await page.getByRole("button", { name: "إرسال طلب الخدمة" }).click();
  await expect(page.getByRole("alert")).toContainText("يرجى مراجعة الحقول");
  const fields = {
    contactName: "مسؤول اختبار آلي",
    companyName: "منشأة اختبار آلي أندر سكوب",
    tradeName: "الاسم التجاري للاختبار",
    unifiedNationalNumber: "7000000000",
    commercialRegisterNumber: "1010101010",
    entityType: "مؤسسة",
    businessActivity: "إدارة مشاريع",
    city: "الخبر",
    nationalAddress: "عنوان وطني للاختبار",
    employeeCount: "12",
    email: "underscope-test@example.com",
    phone: "+966551234567",
    serviceDetails: "استفسار اختبار مؤقت للتحقق من إرسال النموذج.",
  };
  for (const [name, value] of Object.entries(fields)) await page.locator(`[name="${name}"]`).fill(value);
  await page.locator('[name="requestedService"]').selectOption({ label: "الإدارة المالية" });
  let submittedData: Record<string, unknown> | undefined;
  await page.route("**/api/service-requests", async (route) => {
    submittedData = route.request().postDataJSON();
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: 910002 }) });
  });
  const responsePromise = page.waitForResponse((response) => response.url().endsWith("/api/service-requests") && response.request().method() === "POST");
  await page.getByRole("button", { name: "إرسال طلب الخدمة" }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(201);
  expect(submittedData).toMatchObject({
    contactName: fields.contactName,
    companyName: fields.companyName,
    tradeName: fields.tradeName,
    unifiedNationalNumber: fields.unifiedNationalNumber,
    commercialRegisterNumber: fields.commercialRegisterNumber,
    entityType: fields.entityType,
    businessActivity: fields.businessActivity,
    city: fields.city,
    nationalAddress: fields.nationalAddress,
    employeeCount: 12,
    email: fields.email,
    phone: fields.phone,
    requestedService: "الإدارة المالية",
  });
  expect(submittedData).not.toHaveProperty("preferredContact");
  await expect(page.getByRole("status")).toContainText("وصل طلبك بنجاح");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("content editor, private inbox and notification settings work with authenticated API fixtures", async ({ page, request }) => {
  let content = await (await request.get("/api/site-content")).json();
  let settings = { notificationEmail: "", fromEmail: "", siteUrl: "" };
  let serviceRequest = {
    id: 910001, contactName: "مسؤول اختبار الإدارة", preferredContact: "email", contactValue: "admin-test@example.com",
    companyName: "منشأة اختبار الإدارة", tradeName: "اختبار الإدارة", city: "الخبر",
    entityType: "مؤسسة", businessActivity: "خدمات", unifiedNationalNumber: "7000000000",
    commercialRegisterNumber: "1000000000", nationalAddress: "عنوان اختباري",
    employeeCount: 12, email: "admin-test@example.com", phone: "0130000000",
    requestedService: "الإدارة المالية", serviceDetails: "بيانات اختبار غير حقيقية",
    status: "new", notificationStatus: "failed", notificationError: null,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  };
  await page.route("**/api/admin/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    let body: unknown;
    if (path.endsWith("/session")) body = { authenticated: true };
    else if (path.endsWith("/site-content")) {
      if (route.request().method() === "PUT") content = route.request().postDataJSON();
      body = content;
    } else if (path.endsWith("/service-request-settings")) {
      if (route.request().method() === "PATCH") settings = route.request().postDataJSON();
      body = settings;
    } else if (path.endsWith("/service-requests")) body = [serviceRequest];
    else if (path.endsWith("/910001/notify")) {
      serviceRequest = { ...serviceRequest, notificationStatus: "sent" };
      body = serviceRequest;
    } else if (path.endsWith("/910001")) {
      serviceRequest = { ...serviceRequest, ...route.request().postDataJSON() };
      body = serviceRequest;
    } else return route.fulfill({ status: 404, json: { error: "No fixture" } });
    return route.fulfill({ status: 200, json: body });
  });
  await page.goto("/admin/site-content");
  await expect(page.getByRole("heading", { name: "محرر المحتوى" })).toBeVisible();
  await expect(page.getByRole("button", { name: "المنتجات", exact: true })).toHaveCount(0);
  const registryInput = page.locator('input[value="7055587682"]');
  await expect(registryInput).toHaveCount(1);
  await registryInput.fill("7055587683");
  await page.getByRole("button", { name: "حفظ التغييرات" }).click();
  await expect(page.getByRole("status")).toContainText("تم حفظ محتوى الموقع");
  await page.reload();
  await expect(page.locator('input[value="7055587683"]')).toHaveCount(1);
  await page.goto("/admin/service-requests?request=910001");
  await expect(page.getByRole("heading", { name: "مسؤول اختبار الإدارة" })).toBeVisible();
  await page.getByRole("combobox", { name: "حالة الطلب" }).selectOption("in_progress");
  await expect(page.getByRole("combobox", { name: "حالة الطلب" })).toHaveValue("in_progress");
  await page.getByRole("button", { name: "إرسال تنبيه بالبريد" }).click();
  await expect(page.getByText("تم إرسال التنبيه", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "الإشعارات", exact: true }).click();
  await page.getByLabel("البريد المستقبِل للتنبيهات").fill("owner@example.com");
  await page.getByLabel("عنوان المرسل الموثّق في Resend").fill("notifications@example.com");
  await page.getByLabel("رابط الموقع الذي تُفتح منه لوحة الإدارة").fill("https://example.com");
  await page.getByRole("button", { name: "حفظ الإعدادات" }).click();
  await expect(page.getByRole("status")).toContainText("تم حفظ إعدادات التنبيه");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
