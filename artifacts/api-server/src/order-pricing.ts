import { calculateExclusiveVat } from "@workspace/invoice-tax";

export type PaymentMethod = "online" | "cash_on_delivery";

export type OrderPricingInput = {
  subtotal: number;
  discountAmount?: number;
  totalCartons: number;
  productDeliveryFees?: readonly number[];
  paymentMethod: PaymentMethod;
  fulfillmentMethod?: "delivery" | "pickup";
};

export type OrderPricingTotals = {
  subtotal: number;
  discountAmount: number;
  totalCartons: number;
  deliveryFee: number;
  paymentMethod: PaymentMethod;
  cashOnDeliveryFee: number;
  total: number;
};

export function calculateOrderPricing(input: OrderPricingInput): OrderPricingTotals {
  const totalCartons = input.totalCartons;
  const deliveryFee = input.fulfillmentMethod === "pickup"
    ? 0
    : Math.round((input.productDeliveryFees ?? []).reduce((sum, fee) => sum + fee, 0) * 100) / 100;
  const cashOnDeliveryFee = input.paymentMethod === "cash_on_delivery" ? 10 : 0;
  const discountAmount = input.discountAmount ?? 0;
  const beforeTax = Math.max(
    0,
    Math.round((input.subtotal - discountAmount + deliveryFee + cashOnDeliveryFee) * 100) / 100,
  );
  const total = calculateExclusiveVat(beforeTax).totalAfterTax;

  return {
    subtotal: input.subtotal,
    discountAmount,
    totalCartons,
    deliveryFee,
    paymentMethod: input.paymentMethod,
    cashOnDeliveryFee,
    total,
  };
}

export function orderPricingStorageValues(pricing: OrderPricingTotals) {
  return {
    subtotal: pricing.subtotal.toFixed(2),
    discountAmount: pricing.discountAmount.toFixed(2),
    totalCartons: pricing.totalCartons,
    deliveryFee: pricing.deliveryFee.toFixed(2),
    paymentMethod: pricing.paymentMethod,
    cashOnDeliveryFee: pricing.cashOnDeliveryFee.toFixed(2),
    total: pricing.total.toFixed(2),
  };
}