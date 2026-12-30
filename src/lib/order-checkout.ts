export type PricedCheckoutLine = {
  unitPricePaise: number;
  quantity: number;
};

export type CheckoutAmounts = {
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  taxPaise: number;
  totalPaise: number;
};

export function calculateCheckoutAmounts(lines: readonly PricedCheckoutLine[]): CheckoutAmounts {
  if (!lines.length) throw new Error("Add at least one product before placing an order.");

  const subtotalPaise = lines.reduce((subtotal, line) => {
    if (
      !Number.isSafeInteger(line.unitPricePaise) || line.unitPricePaise < 0 ||
      !Number.isSafeInteger(line.quantity) || line.quantity < 1
    ) {
      throw new Error("The cart contains an invalid quantity or price.");
    }
    const lineTotal = line.unitPricePaise * line.quantity;
    if (!Number.isSafeInteger(lineTotal) || !Number.isSafeInteger(subtotal + lineTotal)) {
      throw new Error("The order total is outside the supported range.");
    }
    return subtotal + lineTotal;
  }, 0);

  const discountPaise = 0;
  const shippingPaise = 0;
  const taxPaise = 0;
  return {
    subtotalPaise,
    discountPaise,
    shippingPaise,
    taxPaise,
    totalPaise: subtotalPaise - discountPaise + shippingPaise + taxPaise,
  };
}
