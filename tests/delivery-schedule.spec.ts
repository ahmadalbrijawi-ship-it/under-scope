import { expect, test } from "@playwright/test";

const username = process.env.ADMIN_USERNAME;
const password = process.env.ADMIN_PASSWORD;

if (!username || !password) {
  throw new Error("ADMIN_USERNAME and ADMIN_PASSWORD are required for the delivery schedule test.");
}

test("يحفظ موعد التوصيل المسائي ويعرضه للعميل والإدارة", async ({ page }) => {
  const email = `delivery-${Date.now()}@example.test`;
  const deliveryDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString("en-CA", {
    timeZone: "Asia/Riyadh",
  });
  let orderId: number | undefined;

  const adminLogin = await page.request.post("/api/admin/login", {
    data: { username, password },
  });
  expect(adminLogin.ok()).toBeTruthy();

  try {
    const testLogin = await page.request.post("/api/admin/test/customer-session", {
      data: { email },
    });
    expect(testLogin.ok()).toBeTruthy();

    const profile = await page.request.patch("/api/customer/profile", {
      data: {
        name: "عميل موعد التوصيل",
        phone: "0500000000",
        city: "الدمام",
        address: "",
        deliveryLatitude: 26.4207,
        deliveryLongitude: 50.0888,
      },
    });
    expect(profile.ok()).toBeTruthy();

    await page.goto("/");
    const productsResponse = await page.request.get("/api/products");
    expect(productsResponse.ok()).toBeTruthy();
    const products = await productsResponse.json() as Array<{
      id: number;
      minimumQuantity?: number;
    }>;
    const product = products[0];
    expect(product).toBeTruthy();
    const productMinimum = product.minimumQuantity ?? 1;

    const productButton = page.getByTestId(`button-add-product-${product.id}`);
    await expect(productButton).toBeVisible();
    await productButton.click();
    await page.getByTestId("button-open-cart").click();
    await page.getByRole("button", { name: "توصيل إلى العنوان" }).click();
    await page.getByTestId("input-delivery-date").fill(deliveryDate);
    await page.getByTestId("button-delivery-evening").click();
    await page.getByTestId("button-pay-cod").click();
    await expect(page.getByTestId("button-checkout")).toBeEnabled();
    await page.getByTestId("button-checkout").click();

    const summaryHeading = page.getByRole("heading", { name: /ملخص الطلب #/ });
    await expect(summaryHeading).toBeVisible();
    orderId = Number((await summaryHeading.textContent())?.match(/#(\d+)/)?.[1]);
    expect(orderId).toBeGreaterThan(0);

    const customerOrders = await page.request.get("/api/customer/orders");
    expect(customerOrders.ok()).toBeTruthy();
    const savedOrder = (await customerOrders.json() as Array<{
      id: number;
      deliveryDate: string | null;
      deliveryPeriod: string | null;
    }>).find((order) => order.id === orderId);
    expect(savedOrder).toMatchObject({
      deliveryDate,
      deliveryPeriod: "evening",
    });

    await page.goto("/orders");
    const customerCard = page.getByTestId(`card-customer-order-${orderId}`);
    await expect(customerCard).toBeVisible();
    await customerCard.getByRole("button", { name: "التفاصيل" }).click();
    await expect(page.getByTestId(`details-customer-order-${orderId}`)).toContainText("مساءً");

    await page.goto("/admin");
    await page.getByRole("button", { name: "الطلبات" }).click();
    const adminCard = page.getByTestId(`card-admin-order-${orderId}`);
    await expect(adminCard).toBeVisible();
    await adminCard.getByTestId(`button-order-details-${orderId}`).click();
    await expect(page.getByTestId(`details-admin-order-${orderId}`)).toContainText("مساءً");
  } finally {
    const cleanup = await page.request.delete("/api/admin/test/customer-data", {
      data: { email },
    });
    expect(cleanup.status()).toBe(204);
  }
});