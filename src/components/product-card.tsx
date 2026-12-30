"use client";

import { useState } from "react";
import { ArrowUpRight, Heart, Rotate3D, ShoppingBag, Star } from "lucide-react";
import Link from "next/link";
import { formatINR, type StoreProduct } from "@/data/catalog";
import { EyewearArt } from "@/components/eyewear-art";

type ProductCardProps = {
  product: StoreProduct;
  isWishlisted: boolean;
  onWishlist: (product: StoreProduct) => void;
  onAddToBag?: (product: StoreProduct) => void;
  onQuickView?: (product: StoreProduct) => void;
  detailHref?: string;
};

export function ProductCard({
  product,
  isWishlisted,
  onWishlist,
  onAddToBag,
  onQuickView,
  detailHref,
}: ProductCardProps) {
  const [colorIndex, setColorIndex] = useState(0);
  const discount = Math.round((1 - product.pricePaise / product.compareAtPaise) * 100);
  const isTinted = product.category.slug === "sunglasses";
  const alternateColor = product.colors[(colorIndex + 1) % product.colors.length];

  return (
    <article className="product-card">
      <div className={`product-card__art product-card__art--${product.category.slug}`}>
        <span className="product-card__badge">
          {product.isBestseller ? "Bestseller" : product.isNew ? "Just in" : "Siri edit"}
        </span>
        <button
          className={`product-card__wish${isWishlisted ? " is-active" : ""}`}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={isWishlisted}
          onClick={() => onWishlist(product)}
          type="button"
        >
          <Heart size={19} fill={isWishlisted ? "currentColor" : "none"} />
        </button>
        {detailHref ? (
          <Link className="product-card__art-button" href={detailHref} aria-label={`View ${product.name} details`}>
            <EyewearArt shape={product.shape} color={product.colors[colorIndex]} tinted={isTinted} className="product-card__artwork product-card__artwork--first" />
            <EyewearArt shape={product.shape} color={alternateColor} tinted={isTinted} className="product-card__artwork product-card__artwork--second" />
          </Link>
        ) : (
          <button className="product-card__art-button" onClick={() => onQuickView?.(product)} type="button" aria-label={`Quick view ${product.name}`}>
          <EyewearArt shape={product.shape} color={product.colors[colorIndex]} tinted={isTinted} className="product-card__artwork product-card__artwork--first" />
          <EyewearArt shape={product.shape} color={alternateColor} tinted={isTinted} className="product-card__artwork product-card__artwork--second" />
          </button>
        )}
        {product.isTryOnReady && (
          <Link className="product-card__try" href={`/try-on?product=${encodeURIComponent(product.slug)}`}><Rotate3D size={15} /> Try on</Link>
        )}
      </div>
      <div className="product-card__body">
        <div className="product-card__meta">
          <span>{product.brand.name}</span>
          <span><Star size={13} fill="currentColor" /> {product.rating.toFixed(1)} <small>({product.reviewCount})</small></span>
        </div>
        {detailHref
          ? <Link className="product-card__name" href={detailHref}>{product.name}</Link>
          : <button className="product-card__name" onClick={() => onQuickView?.(product)} type="button">{product.name}</button>}
        <p>{product.shape} · {product.material}</p>
        <div className="product-card__bottom">
          <div className="product-card__price">
            <b>{formatINR(product.pricePaise)}</b>
            <del>{formatINR(product.compareAtPaise)}</del>
            <span>{discount}% off</span>
          </div>
          {onAddToBag
            ? <button className="product-card__add" onClick={() => onAddToBag(product)} type="button" aria-label={`Add ${product.name} to bag`}><ShoppingBag size={17} /></button>
            : <Link className="product-card__add" href={detailHref ?? `/products/${product.slug}`} aria-label={`View ${product.name} details`}><ArrowUpRight size={17} /></Link>}
        </div>
        <div className="product-card__swatches" aria-label={`${product.colors.length} available colors`}>
          {product.colors.map((color, index) => (
            <button
              aria-label={`Show ${color.name} color for ${product.name}`}
              aria-pressed={index === colorIndex}
              key={color.name}
              onClick={() => setColorIndex(index)}
              style={{ backgroundColor: color.hex }}
              title={color.name}
              type="button"
            />
          ))}
          <span className="product-card__size">{product.stock > 0 ? "In stock" : "Sold out"}</span>
        </div>
      </div>
    </article>
  );
}
