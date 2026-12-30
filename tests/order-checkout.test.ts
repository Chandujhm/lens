import assert from "node:assert/strict";
import test from "node:test";
import { calculateCheckoutAmounts } from "../src/lib/order-checkout";

test("checkout totals use validated integer paise and quantity values", () => {
  assert.deepEqual(calculateCheckoutAmounts([
    { unitPricePaise: 125_000, quantity: 2 },
    { unitPricePaise: 49_900, quantity: 1 },
  ]), {
    subtotalPaise: 299_900,
    discountPaise: 0,
    shippingPaise: 0,
    taxPaise: 0,
    totalPaise: 299_900,
  });
});

test("checkout totals reject empty, invalid, and overflowing carts", () => {
  assert.throws(() => calculateCheckoutAmounts([]), /at least one product/);
  assert.throws(() => calculateCheckoutAmounts([{ unitPricePaise: -1, quantity: 1 }]), /invalid quantity or price/);
  assert.throws(() => calculateCheckoutAmounts([{ unitPricePaise: 10, quantity: 0 }]), /invalid quantity or price/);
  assert.throws(() => calculateCheckoutAmounts([{ unitPricePaise: Number.MAX_SAFE_INTEGER, quantity: 2 }]), /outside the supported range/);
});
