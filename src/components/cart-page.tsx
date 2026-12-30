"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { ShopNavigation } from "@/components/shop-navigation";
import { EyewearArt } from "@/components/eyewear-art";
import { formatINR, products, type StoreProduct } from "@/data/catalog";
import { readBag, useBag, writeBag } from "@/lib/bag-store";

export function CartPage() {
  const lines = useBag();
  const [databaseProducts, setDatabaseProducts] = useState<StoreProduct[]>([]);
  const [lookupStatus, setLookupStatus] = useState("");
  const missingIds = [...new Set(lines
    .filter((line) => !products.some((product) => product.id === line.productId))
    .map((line) => line.productId))];
  const missingIdKey = missingIds.join("|");

  useEffect(() => {
    if (!missingIdKey) return;
    let active = true;
    const idsToLoad = missingIdKey.split("|");
    async function loadMissingProducts() {
      setLookupStatus("Loading saved bag items…");
      try {
        const found: StoreProduct[] = [];
        let total = Number.POSITIVE_INFINITY;
        for (let page = 1; found.length < total && page <= 100; page += 1) {
          const response = await fetch(`/api/products?page=${page}&pageSize=36`, { cache: "no-store" });
          const result: unknown = await response.json();
          if (!response.ok || !isProductResponse(result)) {
            throw new Error(readProductError(result));
          }
          const previousLength = found.length;
          found.push(...result.products);
          total = result.total;
          if (previousLength === found.length && found.length < total) {
            throw new Error("The catalog did not return all saved bag items.");
          }
        }
        if (active) {
          const legacyLines = readBag();
          const normalizedLines = legacyLines.map((line) => {
            if (!idsToLoad.includes(line.productId)) return line;
            const databaseProduct = found.find((product) => product.id === line.productId);
            const catalogProduct = databaseProduct && products.find((product) => product.sku === databaseProduct.sku);
            return catalogProduct ? { ...line, productId: catalogProduct.id } : line;
          });
          if (normalizedLines.some((line, index) => line.productId !== legacyLines[index]?.productId)) {
            writeBag(normalizedLines);
          }
          setDatabaseProducts(found.filter((product) => idsToLoad.includes(product.id)));
          setLookupStatus("");
        }
      } catch (error) {
        if (active) setLookupStatus(error instanceof Error ? error.message : "Saved bag items could not be loaded.");
      }
    }
    void loadMissingProducts();
    return () => { active = false; };
  }, [missingIdKey]);

  const bagProducts = lines.flatMap((line) => {
    const product = products.find((item) => item.id === line.productId)
      ?? databaseProducts.find((item) => item.id === line.productId);
    const colorName = line.colorName ?? product?.colors[0].name;
    const color = product?.colors.find((item) => item.name === colorName) ?? product?.colors[0];
    return product && color ? [{ product, quantity: line.quantity, color }] : [];
  });
  const subtotal = bagProducts.reduce((total, line) => total + line.product.pricePaise * line.quantity, 0);

  function updateQuantity(productId: string, colorName: string, delta: number) {
    writeBag(lines
      .map((line) => line.productId === productId && (line.colorName ?? colorName) === colorName ? { ...line, quantity: line.quantity + delta } : line)
      .filter((line) => line.quantity > 0),
    );
  }

  return (
    <>
      <ShopNavigation />
      <main className="cart-page page-shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><span> / </span><span>Your bag</span></nav>
        <div className="cart-page__heading"><div><span className="eyebrow">YOUR SIRI EDIT</span><h1>Your bag</h1><p>Frame-only selections saved in this browser.</p></div><Link href="/shop"><ArrowLeft size={16} /> Continue browsing</Link></div>
        {bagProducts.length ? (
          <div className="cart-layout">
            <section className="cart-lines" aria-label="Bag items">
              {bagProducts.map(({ product, quantity, color }) => (
                <article className="cart-line" key={`${product.id}-${color.name}`}>
                  <Link className="cart-line__art" href={`/products/${product.slug}`}><EyewearArt color={color} shape={product.shape} tinted={product.category.slug === "sunglasses"} /></Link>
                  <div className="cart-line__info">
                    <span>{product.brand.name} · {product.category.name}</span>
                    <Link href={`/products/${product.slug}`}><b>{product.name}</b></Link>
                    <small>{product.shape} · {product.material} · {color.name} · {product.category.slug === "contact-lenses" ? "Prescription details required" : product.category.slug === "accessories" ? "Accessory" : "Frame only"}</small>
                    <div className="quantity-control">
                      <button aria-label={`Decrease ${product.name} quantity`} disabled={quantity <= 1} onClick={() => updateQuantity(product.id, color.name, -1)} type="button"><Minus size={13} /></button>
                      <span>{quantity}</span>
                      <button aria-label={`Increase ${product.name} quantity`} onClick={() => updateQuantity(product.id, color.name, 1)} type="button"><Plus size={13} /></button>
                    </div>
                  </div>
                  <div className="cart-line__total"><b>{formatINR(product.pricePaise * quantity)}</b><button aria-label={`Remove ${product.name} in ${color.name} from bag`} onClick={() => writeBag(lines.filter((line) => line.productId !== product.id || (line.colorName ?? product.colors[0].name) !== color.name))} type="button"><Trash2 size={15} /> Remove</button></div>
                </article>
              ))}
            </section>
            <aside className="cart-summary">
              <span className="eyebrow">A CLEARER NEXT STEP</span>
              <h2>Order summary</h2>
              <div><span>Estimated subtotal</span><b>{formatINR(subtotal)}</b></div>
              <div><span>Shipping and tax</span><small>Shown at checkout</small></div>
              <p>Prices and stock are rechecked against PostgreSQL before an order is placed.</p>
              <Link className="button button--primary button--full" href="/checkout">Proceed to checkout</Link>
              <Link className="button button--outline button--full" href="/shop">Continue shopping</Link>
            </aside>
          </div>
        ) : missingIds.length ? (
          <section className="cart-empty" role="status">
            {lookupStatus || "Loading saved bag items…"}
          </section>
        ) : (
          <section className="cart-empty">
            <span><ShoppingBag size={25} /></span><h2>Your bag is taking a breather</h2>
            <p>Explore the Siri collection and save a frame to see it here.</p>
            <Link className="button button--primary" href="/shop">Explore eyewear</Link>
          </section>
        )}
      </main>
      <footer className="shop-page-footer"><Link href="/">Siri Glasses</Link><span>Sample catalog · No live inventory is connected yet.</span></footer>
    </>
  );
}

function isProductResponse(value: unknown): value is { products: StoreProduct[]; total: number } {
  return Boolean(value && typeof value === "object"
    && "products" in value && Array.isArray(value.products)
    && "total" in value && typeof value.total === "number");
}

function readProductError(value: unknown) {
  return value && typeof value === "object" && "error" in value && typeof value.error === "string"
    ? value.error
    : "Saved bag items could not be loaded.";
}
