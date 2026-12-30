"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronRight, MapPin, Minus, Plus, Rotate3D, Ruler, ShieldCheck, ShoppingBag, Star, X, ZoomIn } from "lucide-react";
import { ProductCard } from "@/components/product-card";
import { ShopNavigation } from "@/components/shop-navigation";
import { EyewearArt } from "@/components/eyewear-art";
import { categories, formatINR, products, sampleReviews, stores, type StoreProduct } from "@/data/catalog";
import { addToBag } from "@/lib/bag-store";

export function ProductDetail({ product: initialProduct, slug }: { product: StoreProduct | null; slug: string }) {
  const [loadedProduct, setProduct] = useState(initialProduct);
  const [databaseProduct, setDatabaseProduct] = useState(false);
  const [databaseMessage, setDatabaseMessage] = useState("");
  const [colorIndex, setColorIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [pincode, setPincode] = useState("");
  const [deliveryMessage, setDeliveryMessage] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/products/${encodeURIComponent(slug)}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) {
          const message = result && typeof result === "object" && "error" in result && typeof result.error === "string"
            ? result.error
            : "This product could not be loaded.";
          throw new Error(message);
        }
        if (!result || typeof result !== "object" || !("product" in result) || !result.product || typeof result.product !== "object") {
          throw new Error("The product response was invalid.");
        }
        setProduct(result.product as StoreProduct);
        setDatabaseProduct(true);
        setDatabaseMessage("");
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (!initialProduct) {
          setProduct(null);
          setDatabaseMessage(error instanceof Error ? error.message : "The product could not be loaded.");
        } else {
          setDatabaseMessage("Live product data is unavailable. Showing sample product details.");
        }
      });
    return () => controller.abort();
  }, [initialProduct, slug]);

  if (!loadedProduct) {
    return (
      <>
        <ShopNavigation />
        <main className="product-page page-shell"><div className="empty-results" role="status">{databaseMessage || "Loading this Siri frame…"}</div><div className="empty-results"><Link href="/shop">Return to the collection</Link></div></main>
      </>
    );
  }

  const product = loadedProduct;
  const isTinted = product.category.slug === "sunglasses";
  const similarProducts = products
    .filter((item) => item.category.slug === product.category.slug && item.id !== product.id)
    .slice(0, 4);

  function checkDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(pincode)) {
      setDeliveryMessage("Enter a valid six-digit PIN code.");
      return;
    }
    const location = stores.find((store) => store.postalCode === pincode);
    setDeliveryMessage(location
      ? `A sample Siri Studio is listed in ${location.city}. Online delivery dates are not connected in this preview.`
      : "This sample preview has no live delivery coverage lookup for that PIN code.");
  }

  function handleAddToBag() {
    for (let count = 0; count < quantity; count += 1) addToBag(product.id, product.colors[colorIndex].name, product.sku);
    setNotice(`${product.name} added to your local bag as a frame-only selection.`);
  }

  return (
    <>
      <ShopNavigation />
      <main className="product-page">
        <div className="page-shell">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link href="/">Home</Link><ChevronRight size={14} />
            <Link href={`/shop/${product.category.slug}`}>{product.category.name}</Link><ChevronRight size={14} />
            <span>{product.name}</span>
          </nav>
          {databaseMessage && <p className="catalog-data-note" role="status">{databaseMessage}</p>}
          <div className="product-detail-layout">
            <section className="product-gallery" aria-label={`${product.name} product images`} id="frame-preview">
              <div className={`product-gallery__main product-card__art--${product.category.slug}`}>
                <span className="product-detail-badge">{product.isBestseller ? "Bestseller" : product.isNew ? "Just in" : "Siri edit"}</span>
                <button aria-label="Enlarge product image" className="product-gallery__zoom" onClick={() => setZoomOpen(true)} type="button"><ZoomIn size={18} /></button>
                <EyewearArt className="product-gallery__artwork" color={product.colors[colorIndex]} shape={product.shape} tinted={isTinted} />
              </div>
              <div className="product-gallery__thumbnails" aria-label="Choose a frame color">
                {product.colors.map((color, index) => (
                  <button
                    aria-label={`View ${color.name} frame`}
                    aria-pressed={colorIndex === index}
                    className={colorIndex === index ? "is-selected" : ""}
                    key={color.name}
                    onClick={() => setColorIndex(index)}
                    type="button"
                  >
                    <EyewearArt color={color} shape={product.shape} tinted={isTinted} />
                  </button>
                ))}
              </div>
              <p className="product-gallery__caption">Original Siri frame illustration · Color preview</p>
            </section>

            <section className="product-detail-copy">
              <span className="eyebrow">{product.brand.name} · {product.category.name}</span>
              <h1>{product.name}</h1>
              <p className="product-detail-description">{product.description}</p>
              <a className="product-detail-rating" href="#reviews" aria-label={`${product.rating.toFixed(1)} out of 5, ${product.reviewCount} sample reviews`}>
                <span><Star size={15} fill="currentColor" /> {product.rating.toFixed(1)}</span>
                <u>{product.reviewCount} sample reviews</u>
              </a>
              <div className="product-detail-price">
                <b>{formatINR(product.pricePaise)}</b><del>{formatINR(product.compareAtPaise)}</del>
                <span>{Math.round((1 - product.pricePaise / product.compareAtPaise) * 100)}% off</span>
              </div>
              <p className="product-detail-tax">Inclusive of taxes · {databaseProduct ? "Store database pricing" : "Sample price, not live inventory"}</p>
              <div className="product-detail-color">
                <span>Frame color: <b>{product.colors[colorIndex].name}</b></span>
                <div className="product-detail-swatches">
                  {product.colors.map((color, index) => (
                    <button
                      aria-label={`Select ${color.name}`}
                      aria-pressed={colorIndex === index}
                      className={colorIndex === index ? "is-selected" : ""}
                      key={color.name}
                      onClick={() => setColorIndex(index)}
                      style={{ backgroundColor: color.hex }}
                      type="button"
                    />
                  ))}
                </div>
                {databaseProduct && <p className="product-detail-note" role="status">{product.stock > 0 ? `${product.stock} units currently available` : "Currently out of stock"}</p>}
              </div>
              <div className="product-detail-actions">
                <div className="quantity-control" aria-label="Quantity">
                  <button aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))} type="button"><Minus size={14} /></button>
                  <span>{quantity}</span>
                  <button aria-label="Increase quantity" disabled={quantity >= 5} onClick={() => setQuantity((value) => Math.min(5, value + 1))} type="button"><Plus size={14} /></button>
                </div>
                <button className="button button--primary product-detail-add" onClick={handleAddToBag} type="button"><ShoppingBag size={17} /> Add frame to bag</button>
              </div>
              <p className="product-detail-note" aria-live="polite">{notice || "Frame-only selection. Choose prescription lenses in the next shopping step."}</p>
              <Link className="button button--secondary product-detail-tryon" href={`/try-on?product=${encodeURIComponent(product.slug)}`}><Rotate3D size={16} /> Try this frame on</Link>

              <form className="delivery-check" onSubmit={checkDelivery}>
                <label htmlFor="delivery-pin"><MapPin size={16} /> Check a sample location</label>
                <div><input id="delivery-pin" inputMode="numeric" maxLength={6} onChange={(event) => setPincode(event.target.value.replace(/\D/g, ""))} placeholder="Enter 6-digit PIN code" value={pincode} /><button type="submit">Check</button></div>
                {deliveryMessage && <small aria-live="polite">{deliveryMessage}</small>}
              </form>

              <div className="product-detail-utilities">
                <button onClick={() => setSizeGuideOpen(true)} type="button"><Ruler size={16} /> Size guide</button>
                <span><ShieldCheck size={16} /> Sample 1-year frame warranty</span>
              </div>
              <dl className="product-specs">
                <div><dt>Shape</dt><dd>{product.shape}</dd></div>
                <div><dt>Material</dt><dd>{product.material}</dd></div>
                <div><dt>Frame type</dt><dd>{product.frameType.replaceAll("_", " ").toLowerCase()}</dd></div>
                <div><dt>Fit</dt><dd>{product.gender} · Medium</dd></div>
              </dl>
            </section>
          </div>

          <section className="product-reviews" id="reviews">
            <div className="section-heading"><div><span className="eyebrow">KIND WORDS, SIRI STYLE</span><h2>Notes from the community</h2><p>Sample feedback shown for this storefront preview. No purchase verification is claimed.</p></div></div>
            <div className="product-review-grid">
              {sampleReviews.slice(0, 2).map((review) => (
                <article className="product-review-card" key={review.initials}>
                  <span aria-label={`${review.rating} out of 5 stars`}>{Array.from({ length: review.rating }, (_, index) => <Star key={index} size={14} fill="currentColor" />)}</span>
                  <p>“{review.quote}”</p>
                  <b>{review.name} <small>{review.city} · Sample review</small></b>
                </article>
              ))}
            </div>
          </section>

          {similarProducts.length > 0 && (
            <section className="product-similar">
              <div className="section-heading"><div><span className="eyebrow">A FEW MORE TO LOVE</span><h2>Similar frames</h2><p>Explore more {categoryLabel(product)} styles from the Siri collection.</p></div><Link className="section-heading__link" href={`/shop/${product.category.slug}`}>View collection <ArrowRight size={16} /></Link></div>
              <div className="product-grid">
                {similarProducts.map((item) => (
                  <ProductCard
                    detailHref={`/products/${item.slug}`}
                    isWishlisted={false}
                    key={item.id}
                    onWishlist={() => setNotice("Wishlist is available from the collection page.")}
                    product={item}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
      <footer className="shop-page-footer"><Link href="/">Siri Glasses</Link><span>{databaseProduct ? "Live product · Database stock" : "Sample catalog · No live inventory is connected yet."}</span></footer>

      {zoomOpen && (
        <div className="product-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setZoomOpen(false); }} role="presentation">
          <section aria-label={`${product.name} enlarged preview`} aria-modal="true" className="product-modal" role="dialog">
            <button aria-label="Close enlarged preview" className="icon-button" onClick={() => setZoomOpen(false)} type="button"><X size={19} /></button>
            <EyewearArt color={product.colors[colorIndex]} shape={product.shape} tinted={isTinted} />
            <p>{product.name} · {product.colors[colorIndex].name}</p>
          </section>
        </div>
      )}
      {sizeGuideOpen && (
        <div className="product-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSizeGuideOpen(false); }} role="presentation">
          <section aria-labelledby="size-guide-title" aria-modal="true" className="size-guide-modal" role="dialog">
            <button aria-label="Close size guide" className="icon-button" onClick={() => setSizeGuideOpen(false)} type="button"><X size={19} /></button>
            <span className="eyebrow">A COMFORTABLE FIT</span>
            <h2 id="size-guide-title">Frame size guide</h2>
            <p>Measurements are sample estimates for the preview. Please confirm fit with an optician.</p>
            <dl><div><dt>Lens width</dt><dd>52 mm</dd></div><div><dt>Bridge width</dt><dd>18 mm</dd></div><div><dt>Temple length</dt><dd>140 mm</dd></div><div><dt>Overall width</dt><dd>136 mm · Medium</dd></div></dl>
            <button className="button button--primary" onClick={() => setSizeGuideOpen(false)} type="button"><Check size={16} /> Got it</button>
          </section>
        </div>
      )}
    </>
  );
}

function categoryLabel(product: StoreProduct) {
  return categories.find((category) => category.slug === product.category.slug)?.name.toLowerCase() ?? "eyewear";
}
