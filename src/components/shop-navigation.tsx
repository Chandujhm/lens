"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Search, ShoppingBag } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { categories } from "@/data/catalog";
import { useBag } from "@/lib/bag-store";

export function ShopNavigation({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const router = useRouter();
  const bag = useBag();
  const bagCount = bag.reduce((total, line) => total + line.quantity, 0);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    const queryString = params.toString();
    router.push(`/shop${queryString ? `?${queryString}` : ""}`);
  }

  return (
    <>
      <div className="utility-bar">
        <div className="utility-bar__inner">
          <span>A brighter way to see the season</span>
          <span>Thoughtful eyewear · Made for your point of view</span>
        </div>
      </div>
      <header className="shop-page-header">
        <div className="shop-page-header__main page-shell">
          <Link href="/" aria-label="Siri Glasses home"><BrandMark /></Link>
          <form className="shop-page-search" onSubmit={submitSearch} role="search">
            <Search size={17} aria-hidden="true" />
            <label className="sr-only" htmlFor="shop-query">Search eyewear</label>
            <input id="shop-query" onChange={(event) => setQuery(event.target.value)} placeholder="Find your frame, shape or style" value={query} />
            <button type="submit" aria-label="Search"><ArrowRight size={17} /></button>
          </form>
          <Link className="shop-page-bag" href="/cart" aria-label={`Shopping bag, ${bagCount} items`}>
            <ShoppingBag size={18} /><span>Bag</span><b>{bagCount}</b>
          </Link>
        </div>
        <nav className="shop-page-categories" aria-label="Shop categories">
          <div className="page-shell">
            <Link href="/shop">Shop all</Link>
            {categories.slice(0, 7).map((category) => <Link href={`/shop/${category.slug}`} key={category.slug}>{category.name}</Link>)}
          </div>
        </nav>
      </header>
    </>
  );
}
