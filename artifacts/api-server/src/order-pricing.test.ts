import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateOrderPricing, orderPricingStorageValues } from "./order-pricing.ts";

describe("order pricing", () => {
  it("allows one carton when the selected product minimum is one", () => {
    const quote = calculateOrderPricing({
      subtotal: 13,
      totalCartons: 1,
      paymentMethod: "online",
      fulfillmentMethod: "pickup",
    });
    assert.equal(quote.totalCartons, 1);
    assert.equal(quote.total, 14.95);
  });

  it("charges the configured fee once for each product in the cart", () => {
    const quote = calculateOrderPricing({
      subtotal: 630,
      totalCartons: 21,
      paymentMethod: "online",
      productDeliveryFees: [7.5, 12],
    });

    assert.equal(quote.deliveryFee, 19.5);
    assert.equal(quote.total, 746.93);
  });

  it("supports free delivery for products configured with a zero fee", () => {
    const quote = calculateOrderPricing({
      subtotal: 780,
      totalCartons: 26,
      paymentMethod: "online",
      productDeliveryFees: [0, 0],
    });

    assert.equal(quote.deliveryFee, 0);
    assert.equal(quote.total, 897);
  });

  it("does not charge delivery for branch pickup", () => {
    const quote = calculateOrderPricing({
      subtotal: 315,
      totalCartons: 10,
      paymentMethod: "online",
      fulfillmentMethod: "pickup",
    });

    assert.equal(quote.deliveryFee, 0);
    assert.equal(quote.total, 362.25);
  });

  it("adds the configured fees for mixed products", () => {
    const quote = calculateOrderPricing({
      subtotal: 700,
      totalCartons: 22,
      paymentMethod: "online",
      productDeliveryFees: [5, 9],
    });

    assert.equal(quote.deliveryFee, 14);
    assert.equal(quote.total, 821.1);
  });

  it("adds the 10 SAR cash-on-delivery fee exactly once for a mixed cart", () => {
    const quote = calculateOrderPricing({
      subtotal: 630,
      totalCartons: 21,
      paymentMethod: "cash_on_delivery",
      productDeliveryFees: [6, 8],
    });

    assert.equal(quote.deliveryFee, 14);
    assert.equal(quote.cashOnDeliveryFee, 10);
    assert.equal(quote.total, 752.1);
  });

  it("adds 15% VAT to the discounted amount and all fees before charging", () => {
    const quote = calculateOrderPricing({
      subtotal: 735.5,
      discountAmount: 35.25,
      totalCartons: 10,
      paymentMethod: "cash_on_delivery",
      productDeliveryFees: [8.25],
    });

    assert.equal(quote.total, 826.28); // 718.50 + 107.78 VAT
    assert.equal(calculateOrderPricing({
      subtotal: 1,
      totalCartons: 10,
      paymentMethod: "online",
      fulfillmentMethod: "pickup",
    }).total, 1.15);
  });

  it("keeps stored order amounts identical to the quote", () => {
    const quote = calculateOrderPricing({
      subtotal: 735.5,
      discountAmount: 35.25,
      totalCartons: 23,
      paymentMethod: "cash_on_delivery",
      productDeliveryFees: [8.25, 0],
    });
    const stored = orderPricingStorageValues(quote);

    assert.deepEqual(
      {
        subtotal: Number(stored.subtotal),
        discountAmount: Number(stored.discountAmount),
        totalCartons: stored.totalCartons,
        deliveryFee: Number(stored.deliveryFee),
        paymentMethod: stored.paymentMethod,
        cashOnDeliveryFee: Number(stored.cashOnDeliveryFee),
        total: Number(stored.total),
      },
      quote,
    );
  });
});