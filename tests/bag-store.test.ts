import assert from "node:assert/strict";
import { test } from "node:test";
import { addToBag, readBag, writeBag } from "../src/lib/bag-store";

function withBagStorage<T>(run: () => T): T {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const storage = new Map<string, string>();
  const fakeWindow = {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    },
    dispatchEvent: () => true,
  };
  Object.defineProperty(globalThis, "window", { configurable: true, value: fakeWindow });

  try {
    return run();
  } finally {
    if (previousWindow) {
      Object.defineProperty(globalThis, "window", previousWindow);
    } else {
      Reflect.deleteProperty(globalThis, "window");
    }
  }
}

test("bag quantities persist and distinct frame colors remain separate", () => {
  withBagStorage(() => {
    addToBag("frame-one", "Ink");
    addToBag("frame-one", "Ink");
    addToBag("frame-one", "Tortoise");

    assert.deepEqual(readBag(), [
      { productId: "frame-one", quantity: 2, colorName: "Ink" },
      { productId: "frame-one", quantity: 1, colorName: "Tortoise" },
    ]);
  });
});

test("bag writes round-trip through browser storage", () => {
  withBagStorage(() => {
    const lines = [{ productId: "frame-two", quantity: 3, colorName: "Rosewood" }];

    writeBag(lines);

    assert.deepEqual(readBag(), lines);
  });
});

test("database product IDs are normalized to the stable storefront catalog ID", () => {
  withBagStorage(() => {
    addToBag("database-product-id", "Ink", "SG-0001");

    assert.deepEqual(readBag(), [
      { productId: "siri-product-001", quantity: 1, colorName: "Ink" },
    ]);
  });
});
