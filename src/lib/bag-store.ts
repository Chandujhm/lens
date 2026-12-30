"use client";

import { useEffect, useState } from "react";
import { products } from "@/data/catalog";

export type BagLine = {
  productId: string;
  quantity: number;
  colorName?: string;
};

const storageKey = "siri-glasses-bag";
const changeEvent = "siri-glasses-bag-change";

function isBagLine(value: unknown): value is BagLine {
  if (!value || typeof value !== "object") return false;
  const line = value as Record<string, unknown>;
  return typeof line.productId === "string"
    && typeof line.quantity === "number"
    && Number.isInteger(line.quantity)
    && line.quantity > 0
    && (line.colorName === undefined || typeof line.colorName === "string");
}

export function readBag(): BagLine[] {
  const serialized = window.localStorage.getItem(storageKey);
  if (!serialized) return [];

  const parsed: unknown = JSON.parse(serialized);
  if (!Array.isArray(parsed)) {
    throw new Error("The saved Siri Glasses bag has an invalid format.");
  }

  return parsed.filter(isBagLine);
}

export function writeBag(lines: BagLine[]) {
  window.localStorage.setItem(storageKey, JSON.stringify(lines));
  window.dispatchEvent(new Event(changeEvent));
}

export function addToBag(productId: string, colorName?: string, sku?: string) {
  const stableProductId = sku
    ? products.find((product) => product.sku === sku)?.id ?? productId
    : productId;
  const lines = readBag();
  const isMatchingLine = (line: BagLine) => line.productId === stableProductId
    && (line.colorName === colorName || (!line.colorName && colorName !== undefined));
  const existing = lines.find(isMatchingLine);
  writeBag(existing
    ? lines.map((line) => isMatchingLine(line) ? { ...line, colorName: colorName ?? line.colorName, quantity: line.quantity + 1 } : line)
    : [...lines, { productId: stableProductId, quantity: 1, colorName }],
  );
}

export function useBag() {
  const [lines, setLines] = useState<BagLine[]>([]);

  useEffect(() => {
    const refresh = () => setLines(readBag());
    refresh();
    window.addEventListener(changeEvent, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(changeEvent, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return lines;
}
