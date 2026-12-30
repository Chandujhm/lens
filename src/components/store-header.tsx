"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  Headphones,
  MapPin,
  Menu,
  Search,
  ShoppingBag,
  Sparkles,
  UserRound,
  X,
  Heart,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { categories, frameShapes, products } from "@/data/catalog";

type StoreHeaderProps = {
  cartCount: number;
  wishlistCount: number;
  onCart: () => void;
  onWishlist: () => void;
  onSearch: (query: string) => void;
};

const menuGroups = [
  { title: "Shop by style", links: ["Eyeglasses", "Sunglasses", "Computer Glasses", "Kids Glasses"] },
  { title: "Find your fit", links: ["Round", "Rectangle", "Aviator", "Cat-eye"] },
  { title: "The Siri edit", links: ["New arrivals", "Best sellers", "Office essentials", "Weekend sun"] },
];

export function StoreHeader({ cartCount, wishlistCount, onCart, onWishlist, onSearch }: StoreHeaderProps) {
  const [query, setQuery] = useState("");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const suggestions = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    return products
      .filter((product) =>
        `${product.name} ${product.brand.name} ${product.category.name} ${product.shape}`.toLowerCase().includes(needle),
      )
      .slice(0, 5);
  }, [query]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuggestionsOpen(false);
    onSearch(query.trim());
  }

  return (
    <>
      <div className="utility-bar">
        <div className="utility-bar__inner">
          <span><Sparkles size={13} /> A brighter way to see the season</span>
          <div className="utility-bar__links">
            <a href="#stores"><MapPin size={13} /> Find a studio</a>
            <a href="#eye-test"><span className="utility-dot" /> Home eye test</a>
            <a href="#help"><Headphones size={13} /> We’re here to help</a>
          </div>
        </div>
      </div>
      <header className="site-header">
        <div className="site-header__main">
          <button
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            className="mobile-menu-trigger"
            onClick={() => setMobileMenuOpen((open) => !open)}
            type="button"
          >
            {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
          <a className="site-header__logo" href="#home" aria-label="Siri Glasses home">
            <BrandMark />
          </a>
          <form className="search-box" onSubmit={submitSearch} role="search">
            <Search size={19} aria-hidden="true" />
            <input
              aria-label="Search eyewear"
              onBlur={() => window.setTimeout(() => setSuggestionsOpen(false), 150)}
              onChange={(event) => {
                setQuery(event.target.value);
                setSuggestionsOpen(true);
              }}
              onFocus={() => setSuggestionsOpen(true)}
              placeholder="Find your frame, shape or style"
              value={query}
            />
            {query && (
              <button aria-label="Clear search" onClick={() => setQuery("")} type="button">
                <X size={15} />
              </button>
            )}
            {suggestionsOpen && query && (
              <div className="search-suggestions">
                <p>{suggestions.length ? "A few good places to start" : "No exact matches yet"}</p>
                {suggestions.map((product) => (
                  <button
                    key={product.id}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setQuery(product.name);
                      setSuggestionsOpen(false);
                      onSearch(product.name);
                    }}
                    type="button"
                  >
                    <span><b>{product.name}</b><small>{product.brand.name} · {product.category.name}</small></span>
                    <ChevronRight size={16} />
                  </button>
                ))}
                <button className="search-suggestions__all" onMouseDown={(event) => event.preventDefault()} type="submit">
                  See results for “{query}” <ChevronRight size={16} />
                </button>
              </div>
            )}
          </form>
          <div className="header-actions">
            <Link className="header-action header-action--try" href="/try-on">
              <Sparkles size={17} /><span>3D Studio</span>
            </Link>
            <button aria-label={`Wishlist, ${wishlistCount} items`} className="header-action header-action--icon" onClick={onWishlist} type="button">
              <Heart size={20} /><span className="count-badge">{wishlistCount}</span>
            </button>
            <button aria-label={`Shopping bag, ${cartCount} items`} className="header-action header-action--icon" onClick={onCart} type="button">
              <ShoppingBag size={20} /><span className="count-badge count-badge--navy">{cartCount}</span>
            </button>
            <Link className="header-account" href="/account/login">
              <UserRound size={16} /><span>Sign in</span>
            </Link>
          </div>
        </div>
        <nav className="category-nav" aria-label="Shop categories">
          <div className="category-nav__inner">
            <Link className="category-nav__all" href="/shop">Shop all</Link>
            {categories.slice(0, 7).map((category) => (
              <div
                className="category-nav__item"
                key={category.slug}
                onMouseEnter={() => setActiveMenu(category.slug)}
                onMouseLeave={() => setActiveMenu(null)}
              >
                <button
                  aria-expanded={activeMenu === category.slug}
                  onClick={() => setActiveMenu((active) => active === category.slug ? null : category.slug)}
                  type="button"
                >
                  {category.name}<ChevronDown size={13} />
                </button>
                {activeMenu === category.slug && (
                  <div className="mega-menu">
                    <div className="mega-menu__feature">
                      <span className="eyebrow">THE SIRI EDIT</span>
                      <b>Find a frame<br />that feels like you.</b>
                      <Link href={`/shop/${category.slug}`} onClick={() => setActiveMenu(null)}>Shop {category.name} <ChevronRight size={15} /></Link>
                    </div>
                    {menuGroups.map((group) => (
                      <div className="mega-menu__group" key={group.title}>
                        <b>{group.title}</b>
                        {group.links.map((label) => (
                          <Link
                            href={label === "Round" || label === "Rectangle" || label === "Aviator" || label === "Cat-eye" ? `/shop/${category.slug}?shape=${encodeURIComponent(label)}` : `/shop/${category.slug}`}
                            key={label}
                            onClick={() => setActiveMenu(null)}
                          >
                            {label}<ChevronRight size={13} />
                          </Link>
                        ))}
                      </div>
                    ))}
                    <div className="mega-menu__shapes">
                      <b>Popular shapes</b>
                      <div>{frameShapes.slice(0, 6).map((shape) => <a href="#frame-shapes" key={shape} onClick={() => setActiveMenu(null)}>{shape}</a>)}</div>
                    </div>
                  </div>
                )}
              </div>
            ))}
            <a className="category-nav__highlight" href="#membership">Siri Circle <span>NEW</span></a>
            <Link href="/try-on">3D try-on</Link>
          </div>
        </nav>
        {mobileMenuOpen && (
          <div className="mobile-category-panel">
            <p>Explore Siri Glasses</p>
            {categories.map((category) => (
              <Link href={`/shop/${category.slug}`} key={category.slug} onClick={() => setMobileMenuOpen(false)}>
                <span>{category.name}<small>{category.description}</small></span><ChevronRight size={17} />
              </Link>
            ))}
            <div className="mobile-category-panel__footer">
              <a href="#stores" onClick={() => setMobileMenuOpen(false)}>Find a studio</a>
              <a href="#eye-test" onClick={() => setMobileMenuOpen(false)}>Home eye test</a>
            </div>
          </div>
        )}
      </header>
    </>
  );
}

type MobileNavProps = {
  wishlistCount: number;
  onWishlist: () => void;
};

export function MobileBottomNav({ wishlistCount, onWishlist }: MobileNavProps) {
  return (
    <nav className="mobile-bottom-nav" aria-label="Quick navigation">
      <a href="#home"><span className="mobile-bottom-nav__icon">⌂</span><small>Home</small></a>
      <a href="#categories"><span className="mobile-bottom-nav__icon">⌕</span><small>Categories</small></a>
      <Link className="mobile-bottom-nav__try" href="/try-on"><span><Sparkles size={20} /></span><small>3D try-on</small></Link>
      <button onClick={onWishlist} type="button"><span className="mobile-bottom-nav__icon mobile-bottom-nav__heart"><Heart size={18} /><i>{wishlistCount}</i></span><small>Wishlist</small></button>
      <Link href="/account/login"><span className="mobile-bottom-nav__icon"><UserRound size={18} /></span><small>Sign in</small></Link>
    </nav>
  );
}
