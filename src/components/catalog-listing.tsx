"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Rotate3D, Search, SlidersHorizontal, X } from "lucide-react";
import { ProductCard } from "@/components/product-card";
import { ShopNavigation } from "@/components/shop-navigation";
import { categories, products, type StoreProduct } from "@/data/catalog";

type ListingFilters = {
  query: string;
  shapes: string[];
  brands: string[];
  colors: string[];
  frameTypes: string[];
  genders: string[];
  minimum: string;
  maximum: string;
  sort: string;
};

type InitialSearchParams = Record<string, string | string[] | undefined>;

const pageSize = 12;

function readUrlFilters(): ListingFilters {
  const params = new URLSearchParams(window.location.search);
  return {
    query: params.get("q") ?? "",
    shapes: params.getAll("shape"),
    brands: params.getAll("brand"),
    colors: params.getAll("color"),
    frameTypes: params.getAll("frameType"),
    genders: params.getAll("gender"),
    minimum: params.get("min") ?? "",
    maximum: params.get("max") ?? "",
    sort: params.get("sort") ?? "featured",
  };
}

function getInitialFilters(params: InitialSearchParams): ListingFilters {
  const values = (key: string) => {
    const value = params[key];
    return value === undefined ? [] : Array.isArray(value) ? value : [value];
  };
  const sort = values("sort")[0] ?? "featured";
  return {
    query: values("q")[0] ?? "",
    shapes: values("shape"),
    brands: values("brand"),
    colors: values("color"),
    frameTypes: values("frameType"),
    genders: values("gender"),
    minimum: /^\d+$/.test(values("min")[0] ?? "") ? values("min")[0] : "",
    maximum: /^\d+$/.test(values("max")[0] ?? "") ? values("max")[0] : "",
    sort: ["featured", "newest", "price-low", "price-high", "rating"].includes(sort) ? sort : "featured",
  };
}

function getInitialPage(params: InitialSearchParams) {
  const value = params.page;
  const page = Number(Array.isArray(value) ? value[0] : value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

function toggleValue(values: string[], value: string) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

function FilterOptions({
  title,
  values,
  selected,
  onToggle,
}: {
  title: string;
  values: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  return (
    <details className="catalog-filter" open>
      <summary>{title}<ChevronRight size={15} /></summary>
      <div className="catalog-filter__options">
        {values.map((value) => (
          <label key={value}>
            <input checked={selected.includes(value)} onChange={() => onToggle(value)} type="checkbox" />
            <span>{value}</span>
          </label>
        ))}
      </div>
    </details>
  );
}
export function CatalogListing({ categorySlug = "", initialSearchParams = {} }: { categorySlug?: string; initialSearchParams?: InitialSearchParams }) {
  const category = categories.find((item) => item.slug === categorySlug);
  const [filters, setFilters] = useState<ListingFilters>(() => getInitialFilters(initialSearchParams));
  const [page, setPage] = useState(() => getInitialPage(initialSearchParams));
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [databaseCatalog, setDatabaseCatalog] = useState<{ products: StoreProduct[]; total: number } | null>(null);
  const [databaseStatus, setDatabaseStatus] = useState("");
  const [databaseLoading, setDatabaseLoading] = useState(true);

  useEffect(() => {
    const syncFromHistory = () => {
      const params = new URLSearchParams(window.location.search);
      setFilters(readUrlFilters());
      const pageFromUrl = Number(params.get("page"));
      setPage(Number.isSafeInteger(pageFromUrl) && pageFromUrl > 0 ? pageFromUrl : 1);
    };
    window.addEventListener("popstate", syncFromHistory);
    return () => window.removeEventListener("popstate", syncFromHistory);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (categorySlug) params.set("category", categorySlug);
    if (filters.query) params.set("q", filters.query);
    filters.shapes.forEach((value) => params.append("shape", value));
    filters.brands.forEach((value) => params.append("brand", value));
    filters.colors.forEach((value) => params.append("color", value));
    filters.frameTypes.forEach((value) => params.append("frameType", value));
    filters.genders.forEach((value) => params.append("gender", value));
    if (filters.minimum) params.set("min", filters.minimum);
    if (filters.maximum) params.set("max", filters.maximum);
    if (filters.sort !== "featured") params.set("sort", filters.sort);
    if (page > 1) params.set("page", String(page));
    params.set("pageSize", String(pageSize));
    const queryString = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${queryString ? `?${queryString}` : ""}`);
  }, [categorySlug, filters, page]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (categorySlug) params.set("category", categorySlug);
    if (filters.query) params.set("q", filters.query);
    filters.shapes.forEach((value) => params.append("shape", value));
    filters.brands.forEach((value) => params.append("brand", value));
    filters.colors.forEach((value) => params.append("color", value));
    filters.frameTypes.forEach((value) => params.append("frameType", value));
    filters.genders.forEach((value) => params.append("gender", value));
    if (filters.minimum) params.set("min", filters.minimum);
    if (filters.maximum) params.set("max", filters.maximum);
    if (filters.sort !== "featured") params.set("sort", filters.sort);
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));

    const requestTimer = window.setTimeout(() => {
      if (!active) return;
      setDatabaseLoading(true);
      void fetch(`/api/products?${params.toString()}`, { cache: "no-store" })
        .then(async (response) => {
          const result: unknown = await response.json();
          if (!response.ok) {
            const message = result && typeof result === "object" && "error" in result && typeof result.error === "string"
              ? result.error
              : "Live catalog data could not be loaded.";
            throw new Error(message);
          }
          if (!result || typeof result !== "object" || !("products" in result) || !Array.isArray(result.products) || !("total" in result) || typeof result.total !== "number") {
            throw new Error("The live catalog response was invalid.");
          }
          if (active) {
            setDatabaseCatalog({ products: result.products as StoreProduct[], total: result.total });
            setDatabaseStatus("");
          }
        })
        .catch((error: unknown) => {
          if (!active) return;
          setDatabaseCatalog(null);
          setDatabaseStatus(error instanceof Error ? error.message : "Live catalog data could not be loaded.");
        })
        .finally(() => {
          if (active) setDatabaseLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(requestTimer);
    };
  }, [categorySlug, filters, page]);

  const scopedProducts = useMemo(() => products.filter((product) => !category || product.category.slug === category.slug), [category]);
  const optionProducts = databaseCatalog ? [...scopedProducts, ...databaseCatalog.products] : scopedProducts;
  const shapes = [...new Set(optionProducts.map((product) => product.shape))].filter((value) => value !== "Contact" && value !== "Accessory");
  const brands = [...new Set(optionProducts.map((product) => product.brand.name))].sort();
  const colors = [...new Set(optionProducts.flatMap((product) => product.colors.map((color) => color.name)))].sort();
  const frameTypes = [...new Set(optionProducts.map((product) => product.frameType))]
    .filter((value) => value !== "NOT_APPLICABLE")
    .map((value) => value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()));
  const genders = [...new Set(optionProducts.map((product) => product.gender))].sort();

  const filteredProducts = useMemo(() => {
    if (databaseCatalog) return databaseCatalog.products;
    const needle = filters.query.trim().toLowerCase();
    const minimumPaise = filters.minimum ? Number(filters.minimum) * 100 : 0;
    const maximumPaise = filters.maximum ? Number(filters.maximum) * 100 : Number.POSITIVE_INFINITY;
    const filtered = scopedProducts.filter((product) => {
      const searchable = `${product.name} ${product.brand.name} ${product.category.name} ${product.shape} ${product.material}`.toLowerCase();
      const matchesFrameType = !filters.frameTypes.length || filters.frameTypes.includes(product.frameType.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()));
      return (!needle || searchable.includes(needle))
        && (!filters.shapes.length || filters.shapes.includes(product.shape))
        && (!filters.brands.length || filters.brands.includes(product.brand.name))
        && (!filters.colors.length || product.colors.some((color) => filters.colors.includes(color.name)))
        && matchesFrameType
        && (!filters.genders.length || filters.genders.includes(product.gender))
        && product.pricePaise >= minimumPaise
        && product.pricePaise <= maximumPaise;
    });

    switch (filters.sort) {
      case "price-low": return filtered.sort((left, right) => left.pricePaise - right.pricePaise);
      case "price-high": return filtered.sort((left, right) => right.pricePaise - left.pricePaise);
      case "rating": return filtered.sort((left, right) => right.rating - left.rating);
      case "newest": return filtered.sort((left, right) => Number(right.isNew) - Number(left.isNew));
      default: return filtered.sort((left, right) => Number(right.isBestseller) - Number(left.isBestseller));
    }
  }, [databaseCatalog, filters, scopedProducts]);

  const totalProducts = databaseCatalog?.total ?? filteredProducts.length;
  const pageCount = Math.max(1, Math.ceil(totalProducts / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleProducts = databaseCatalog ? filteredProducts : filteredProducts.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  function updateFilters(update: Partial<ListingFilters>) {
    setFilters((current) => ({ ...current, ...update }));
    setPage(1);
  }

  function toggleWishlist(product: StoreProduct) {
    const saved = wishlist.includes(product.id);
    setWishlist((current) => saved ? current.filter((id) => id !== product.id) : [...current, product.id]);
    setNotice(saved ? `${product.name} removed from your wishlist.` : `${product.name} saved to your wishlist.`);
  }

  return (
    <>
      <ShopNavigation initialQuery={filters.query} />
      <main className="catalog-page">
        <div className="page-shell">
          <nav className="breadcrumbs" aria-label="Breadcrumb"><Link href="/">Home</Link><ChevronRight size={14} /><Link href="/shop">Shop</Link>{category && <><ChevronRight size={14} /><span>{category.name}</span></>}</nav>
          <section className="catalog-intro">
            <div>
              <span className="eyebrow">THE SIRI COLLECTION</span>
              <h1>{category?.name ?? "Find your next favorite frame"}</h1>
              <p>{category?.description ?? "A considered edit of eyewear for wherever the day takes you."}</p>
            </div>
            <div className="catalog-intro__count"><b>{totalProducts}</b><span>{databaseCatalog ? "styles" : "sample styles"}</span></div>
          </section>
          {databaseLoading && <p className="catalog-data-note" role="status">Checking live catalog and stock…</p>}
          {!databaseLoading && databaseStatus && <p className="catalog-data-note" role="status">{databaseStatus} Showing sample styles until the database is configured.</p>}
          <div className="catalog-toolbar">
            <label className="catalog-inline-search">
              <Search size={16} />
              <input aria-label="Search this collection" onChange={(event) => updateFilters({ query: event.target.value })} placeholder="Search styles" value={filters.query} />
              {filters.query && <button aria-label="Clear search" onClick={() => updateFilters({ query: "" })} type="button"><X size={14} /></button>}
            </label>
            <span><SlidersHorizontal size={15} /> Refine your edit</span>
            <label className="catalog-sort">Sort by
              <select onChange={(event) => updateFilters({ sort: event.target.value })} value={filters.sort}>
                <option value="featured">Featured</option>
                <option value="newest">New arrivals</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
                <option value="rating">Top rated</option>
              </select>
            </label>
          </div>
          <div className="catalog-layout">
            <aside className="catalog-filters" aria-label="Product filters">
              <div className="catalog-filters__heading"><b>Filters</b><button onClick={() => updateFilters({ shapes: [], brands: [], colors: [], frameTypes: [], genders: [], minimum: "", maximum: "", query: "" })} type="button">Clear all</button></div>
              {shapes.length > 0 && <FilterOptions title="Frame shape" values={shapes} selected={filters.shapes} onToggle={(value) => updateFilters({ shapes: toggleValue(filters.shapes, value) })} />}
              <FilterOptions title="Brand" values={brands} selected={filters.brands} onToggle={(value) => updateFilters({ brands: toggleValue(filters.brands, value) })} />
              <FilterOptions title="Colour" values={colors} selected={filters.colors} onToggle={(value) => updateFilters({ colors: toggleValue(filters.colors, value) })} />
              {frameTypes.length > 0 && <FilterOptions title="Frame type" values={frameTypes} selected={filters.frameTypes} onToggle={(value) => updateFilters({ frameTypes: toggleValue(filters.frameTypes, value) })} />}
              <FilterOptions title="Gender" values={genders} selected={filters.genders} onToggle={(value) => updateFilters({ genders: toggleValue(filters.genders, value) })} />
              <details className="catalog-filter" open>
                <summary>Price range<ChevronRight size={15} /></summary>
                <div className="catalog-price-fields">
                  <label>From ₹<input inputMode="numeric" min="0" onChange={(event) => updateFilters({ minimum: event.target.value.replace(/\D/g, "") })} placeholder="0" value={filters.minimum} /></label>
                  <label>To ₹<input inputMode="numeric" min="0" onChange={(event) => updateFilters({ maximum: event.target.value.replace(/\D/g, "") })} placeholder="No limit" value={filters.maximum} /></label>
                </div>
              </details>
            </aside>
            <section className="catalog-results" aria-label="Product results">
              <div className="catalog-results__summary">
                <span>Showing {visibleProducts.length ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, totalProducts)} of {totalProducts} styles</span>
                {filters.shapes.length + filters.brands.length + filters.colors.length + filters.frameTypes.length + filters.genders.length > 0 && (
                  <button onClick={() => updateFilters({ shapes: [], brands: [], colors: [], frameTypes: [], genders: [] })} type="button">Clear selected filters <X size={13} /></button>
                )}
              </div>
              {notice && <p className="sr-only" aria-live="polite">{notice}</p>}
              {visibleProducts.length ? (
                <div className="product-grid">
                  {visibleProducts.map((product) => (
                    <ProductCard
                      detailHref={`/products/${product.slug}`}
                      isWishlisted={wishlist.includes(product.id)}
                      key={product.id}
                      onWishlist={toggleWishlist}
                      product={product}
                    />
                  ))}
                </div>
              ) : (
                <div className="empty-results"><Search size={24} /><b>No frames match these filters.</b><p>Try a different shape, price or color to keep exploring.</p><button onClick={() => updateFilters({ shapes: [], brands: [], colors: [], frameTypes: [], genders: [], minimum: "", maximum: "", query: "" })} type="button">Clear filters</button></div>
              )}
              {pageCount > 1 && (
                <nav className="catalog-pagination" aria-label="Product pages">
                  <button disabled={currentPage === 1} onClick={() => setPage((value) => Math.max(1, value - 1))} type="button"><ChevronLeft size={16} /> Previous</button>
                  <span>Page {currentPage} of {pageCount}</span>
                  <button disabled={currentPage === pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))} type="button">Next <ChevronRight size={16} /></button>
                </nav>
              )}
            </section>
          </div>
          <section className="catalog-note"><Rotate3D size={18} /><p><b>See how a frame suits you.</b> Try a live, locally processed face-tracking preview with your camera, or use a photo instead.</p><Link href="/try-on">Open 3D try-on <ChevronRight size={15} /></Link></section>
          <p className="catalog-price-note">{databaseCatalog ? "Prices, ratings and available stock are loaded from the store database." : "Prices, ratings, stock and review counts shown are sample data for the storefront preview."}</p>
          <p className="sr-only" aria-live="polite">{notice}</p>
        </div>
      </main>
      <footer className="shop-page-footer"><Link href="/">Siri Glasses</Link><span>{databaseCatalog ? "Live catalog · Database inventory" : "Sample catalog · No live inventory is connected yet."}</span></footer>
    </>
  );
}
