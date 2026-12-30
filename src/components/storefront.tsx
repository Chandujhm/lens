"use client";

import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Glasses,
  Heart,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { EyewearArt } from "@/components/eyewear-art";
import { BrandMark } from "@/components/brand-mark";
import { HeroCarousel } from "@/components/hero-carousel";
import { InteractiveShowcase } from "@/components/interactive-showcase";
import { ProductCard } from "@/components/product-card";
import { MobileBottomNav, StoreHeader } from "@/components/store-header";
import {
  categories,
  featuredCollections,
  formatINR,
  frameShapes,
  products,
  sampleReviews,
  stores,
  type StoreProduct,
} from "@/data/catalog";
import { addToBag, useBag, writeBag } from "@/lib/bag-store";

type Drawer = "cart" | "wishlist" | null;
type CartLine = { product: StoreProduct; quantity: number; colorName: string };

const categorySymbols = [Glasses, Sun, Sparkles, CircleHelp, BookOpen, Glasses, Sparkles, BadgeCheck];

function SectionHeading({ eyebrow, title, description, href, linkLabel }: {
  eyebrow?: string;
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {href && linkLabel && <a className="section-heading__link" href={href}>{linkLabel}<ArrowRight size={16} /></a>}
    </div>
  );
}

function Toast({ message }: { message: string }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          animate={{ opacity: 1, y: 0 }}
          className="toast-message"
          exit={{ opacity: 0, y: 12 }}
          initial={{ opacity: 0, y: 12 }}
          role="status"
          transition={{ duration: 0.22 }}
        >
          <Check size={17} />{message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function DrawerPanel({
  drawer,
  cart,
  wishlist,
  onClose,
  onQuantity,
  onRemove,
  onAddToCart,
}: {
  drawer: Drawer;
  cart: CartLine[];
  wishlist: StoreProduct[];
  onClose: () => void;
  onQuantity: (productId: string, colorName: string, delta: number) => void;
  onRemove: (productId: string, colorName?: string) => void;
  onAddToCart: (product: StoreProduct) => void;
}) {
  const isCart = drawer === "cart";
  const subtotal = cart.reduce((total, line) => total + line.product.pricePaise * line.quantity, 0);

  return (
    <AnimatePresence>
      {drawer && (
        <>
          <motion.button
            aria-label="Close drawer"
            className="drawer-backdrop"
            onClick={onClose}
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.aside
            aria-label={isCart ? "Shopping bag" : "Wishlist"}
            aria-modal="true"
            className="side-drawer"
            role="dialog"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="side-drawer__head">
              <div><span className="eyebrow">YOUR SIRI EDIT</span><h2>{isCart ? "Shopping bag" : "Saved for later"}</h2></div>
              <button aria-label="Close drawer" className="icon-button" onClick={onClose} type="button"><X size={20} /></button>
            </div>
            {isCart ? (
              cart.length ? (
                <>
                  <div className="side-drawer__items">
                    {cart.map(({ product, quantity, colorName }) => (
                      <div className="drawer-product" key={`${product.id}-${colorName}`}>
                        <div className="drawer-product__art"><EyewearArt shape={product.shape} color={product.colors.find((color) => color.name === colorName) ?? product.colors[0]} tinted={product.category.slug === "sunglasses"} /></div>
                        <div className="drawer-product__info">
                          <span>{product.brand.name} · {colorName}</span><b>{product.name}</b>
                          <strong>{formatINR(product.pricePaise)}</strong>
                          <div className="quantity-control">
                            <button aria-label={`Decrease ${product.name} quantity`} onClick={() => onQuantity(product.id, colorName, -1)} type="button"><Minus size={13} /></button>
                            <span>{quantity}</span>
                            <button aria-label={`Increase ${product.name} quantity`} onClick={() => onQuantity(product.id, colorName, 1)} type="button"><Plus size={13} /></button>
                          </div>
                        </div>
                        <button aria-label={`Remove ${product.name} in ${colorName} from bag`} className="drawer-product__remove" onClick={() => onRemove(product.id, colorName)} type="button"><X size={16} /></button>
                      </div>
                    ))}
                  </div>
                  <div className="side-drawer__summary">
                    <div><span>Subtotal</span><b>{formatINR(subtotal)}</b></div>
                    <small>Shipping and any eligible offers are calculated at checkout.</small>
                    <button className="button button--primary button--full" onClick={onClose} type="button">Continue browsing <ArrowRight size={16} /></button>
                  </div>
                </>
              ) : (
                <div className="drawer-empty"><ShoppingBag size={30} /><h3>Your bag is taking a breather</h3><p>Save a frame you love and it will be waiting here.</p><button className="button button--primary" onClick={onClose} type="button">Explore the edit <ArrowRight size={16} /></button></div>
              )
            ) : wishlist.length ? (
              <div className="side-drawer__items">
                {wishlist.map((product) => (
                  <div className="drawer-product" key={product.id}>
                    <div className="drawer-product__art"><EyewearArt shape={product.shape} color={product.colors[0]} /></div>
                    <div className="drawer-product__info">
                      <span>{product.brand.name}</span><b>{product.name}</b><strong>{formatINR(product.pricePaise)}</strong>
                      <button className="drawer-product__add" onClick={() => onAddToCart(product)} type="button">Move to bag <ArrowRight size={14} /></button>
                    </div>
                    <button aria-label={`Remove ${product.name} from wishlist`} className="drawer-product__remove" onClick={() => onRemove(product.id)} type="button"><X size={16} /></button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="drawer-empty"><Heart size={30} /><h3>Your shortlist starts here</h3><p>Tap the heart on any frame to keep it close.</p><button className="button button--primary" onClick={onClose} type="button">Find a favorite <ArrowRight size={16} /></button></div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function QuickView({
  product,
  onClose,
  onAddToCart,
}: {
  product: StoreProduct | null;
  onClose: () => void;
  onAddToCart: (product: StoreProduct, colorName?: string) => void;
}) {
  const [colorIndex, setColorIndex] = useState(0);

  return (
    <AnimatePresence>
      {product && (
        <motion.div className="quick-view-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.section
            aria-labelledby="quick-view-title"
            aria-modal="true"
            className="quick-view"
            role="dialog"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.99 }}
            transition={{ duration: 0.25 }}
          >
            <button aria-label="Close quick view" className="quick-view__close icon-button" onClick={onClose} type="button"><X size={20} /></button>
            <div className="quick-view__art"><EyewearArt shape={product.shape} color={product.colors[colorIndex]} tinted={product.category.slug === "sunglasses"} /></div>
            <div className="quick-view__details">
              <span className="eyebrow">{product.brand.name} · {product.category.name}</span>
              <h2 id="quick-view-title">{product.name}</h2>
              <p>{product.description}</p>
              <div className="quick-view__rating"><Star size={16} fill="currentColor" /> {product.rating.toFixed(1)} <span>({product.reviewCount} sample reviews)</span></div>
              <div className="quick-view__price"><b>{formatINR(product.pricePaise)}</b><del>{formatINR(product.compareAtPaise)}</del></div>
              <div className="quick-view__color-label">Color: <b>{product.colors[colorIndex].name}</b></div>
              <div className="quick-view__swatches">
                {product.colors.map((color, index) => (
                  <button
                    aria-label={`Select ${color.name}`}
                    aria-pressed={index === colorIndex}
                    className={index === colorIndex ? "is-selected" : ""}
                    key={color.name}
                    onClick={() => setColorIndex(index)}
                    style={{ backgroundColor: color.hex }}
                    type="button"
                  />
                ))}
              </div>
              <button className="button button--primary button--full" onClick={() => onAddToCart(product, product.colors[colorIndex].name)} type="button">
                Add to bag · {formatINR(product.pricePaise)}<ArrowRight size={17} />
              </button>
              <small className="quick-view__note">Sample product listing · Availability shown is demo data.</small>
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Storefront() {
  const prefersReducedMotion = useReducedMotion();
  const bagLines = useBag();
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [quickViewProduct, setQuickViewProduct] = useState<StoreProduct | null>(null);
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [activeShape, setActiveShape] = useState("");
  const [reviewIndex, setReviewIndex] = useState(0);
  const [storeQuery, setStoreQuery] = useState("");
  const [pincode, setPincode] = useState("");
  const [pinMessage, setPinMessage] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [newsletterMessage, setNewsletterMessage] = useState("");

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filteredProducts = useMemo(() => {
    const needle = search.toLowerCase();
    return products.filter((product) => {
      const matchesSearch = !needle || `${product.name} ${product.brand.name} ${product.category.name} ${product.shape} ${product.material}`.toLowerCase().includes(needle);
      const matchesCategory = !activeCategory || product.category.slug === activeCategory;
      const matchesShape = !activeShape || product.shape.toLowerCase() === activeShape.toLowerCase();
      return matchesSearch && matchesCategory && matchesShape;
    });
  }, [activeCategory, activeShape, search]);

  const cart = bagLines.flatMap((line): CartLine[] => {
    const product = products.find((item) => item.id === line.productId);
    if (!product) return [];
    return [{ product, quantity: line.quantity, colorName: line.colorName ?? product.colors[0].name }];
  });
  const cartCount = bagLines.reduce((sum, item) => sum + item.quantity, 0);
  const wishlistedProducts = products.filter((product) => wishlistIds.includes(product.id));
  const visibleProducts = filteredProducts.slice(0, 8);
  const visibleStores = stores.filter((store) =>
    `${store.city} ${store.postalCode}`.toLowerCase().includes(storeQuery.trim().toLowerCase()),
  );

  function showToast(message: string) {
    setToast(message);
  }

  function addToCart(product: StoreProduct, colorName = product.colors[0].name) {
    addToBag(product.id, colorName, product.sku);
    setQuickViewProduct(null);
    showToast(`${product.name} added to your bag`);
  }

  function changeQuantity(productId: string, colorName: string, delta: number) {
    writeBag(bagLines
      .map((line) => {
        const product = products.find((item) => item.id === line.productId);
        const lineColor = line.colorName ?? product?.colors[0].name;
        return line.productId === productId && lineColor === colorName
          ? { ...line, colorName, quantity: line.quantity + delta }
          : line;
      })
      .filter((line) => line.quantity > 0),
    );
  }

  function removeFromCart(productId: string, colorName: string) {
    writeBag(bagLines.filter((line) => {
      const product = products.find((item) => item.id === line.productId);
      return line.productId !== productId || (line.colorName ?? product?.colors[0].name) !== colorName;
    }));
  }

  function toggleWishlist(product: StoreProduct) {
    const alreadySaved = wishlistIds.includes(product.id);
    setWishlistIds((current) => alreadySaved ? current.filter((id) => id !== product.id) : [...current, product.id]);
    showToast(alreadySaved ? "Removed from your wishlist" : "Saved to your wishlist");
  }

  function applySearch(query: string) {
    setSearch(query);
    setActiveCategory("");
    setActiveShape("");
    document.querySelector("#trending")?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
  }

  function checkPincode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(pincode)) {
      setPinMessage("Enter a valid six-digit PIN code.");
      return;
    }
    const matches = stores.filter((store) => store.postalCode === pincode);
    setPinMessage(matches.length
      ? `Sample store listing found in ${matches[0].city}. This demo does not confirm appointment availability.`
      : "No sample studio is listed for this PIN code. This demo does not check live service coverage.");
  }

  function submitNewsletter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      setNewsletterMessage("Enter a valid email address.");
      return;
    }
    setNewsletterMessage("Newsletter sign-up will be connected when customer accounts are added.");
  }

  function selectCategory(slug: string) {
    setActiveCategory((current) => current === slug ? "" : slug);
    setActiveShape("");
    setSearch("");
    document.querySelector("#trending")?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
  }

  function showWishlist() {
    setDrawer("wishlist");
  }

  return (
    <>
      <StoreHeader
        cartCount={cartCount}
        wishlistCount={wishlistIds.length}
        onCart={() => setDrawer("cart")}
        onWishlist={showWishlist}
        onSearch={applySearch}
      />
      <main id="home">
        <HeroCarousel />

        <section className="category-section page-shell" id="categories">
          <SectionHeading eyebrow="A GOOD PLACE TO BEGIN" title="Find your kind of frame" description="A few thoughtful edits to help you find your next everyday favorite." />
          <div className="category-rail">
            {categories.map((category, index) => {
              const Symbol = categorySymbols[index];
              return (
                <button className="category-tile" key={category.slug} onClick={() => selectCategory(category.slug)} type="button">
                  <span className={`category-tile__art category-tile__art--${index + 1}`}>
                    <span className="category-tile__symbol"><Symbol size={23} strokeWidth={1.6} /></span>
                    <EyewearArt shape={index === 1 ? "Aviator" : index === 3 ? "Contact" : index === 7 ? "Accessory" : frameShapes[index]} color={{ name: "Deep teal", hex: "#176c72" }} tinted={index === 1} />
                  </span>
                  <b>{category.name}</b>
                  <small>{category.shortName} edit <ArrowUpRight size={12} /></small>
                </button>
              );
            })}
          </div>
        </section>

        <section className="shape-section page-shell" id="frame-shapes">
          <div className="section-heading">
            <div><span className="eyebrow">A SHAPE FOR EVERY STORY</span><h2>Shop by frame shape</h2><p>Start with a silhouette. Find the details that feel like you.</p></div>
            <span className="shape-section__hint"><ChevronLeft size={14} /> Swipe to explore <ChevronRight size={14} /></span>
          </div>
          <div className="shape-rail">
            {frameShapes.map((shape, index) => (
              <button
                aria-pressed={activeShape === shape}
                className={`shape-chip${activeShape === shape ? " is-active" : ""}`}
                key={shape}
                onClick={() => {
                  setActiveShape((current) => current === shape ? "" : shape);
                  setActiveCategory("");
                  setSearch("");
                  document.querySelector("#trending")?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
                }}
                type="button"
              >
                <span className={`shape-chip__icon shape-chip__icon--${index + 1}`}><EyewearArt shape={shape} color={{ name: "Ink", hex: "#283745" }} /></span>
                {shape}
              </button>
            ))}
          </div>
        </section>

        <section className="trending-section" id="trending">
          <div className="page-shell">
            <SectionHeading
              eyebrow={search ? "YOUR SEARCH" : "THE SIRI EDIT"}
              title={search ? `Frames for “${search}”` : activeShape ? `${activeShape} frames` : activeCategory ? categories.find((category) => category.slug === activeCategory)?.name ?? "The collection" : "Trending, for a reason"}
              description={search || activeCategory || activeShape ? `${filteredProducts.length} sample styles in this edit.` : "A few of the frames our community keeps coming back to."}
              href="#categories"
              linkLabel="Explore all categories"
            />
            {(search || activeCategory || activeShape) && (
              <div className="filter-chips">
                {search && <button onClick={() => setSearch("")} type="button">Search: {search}<X size={13} /></button>}
                {activeCategory && <button onClick={() => setActiveCategory("")} type="button">{categories.find((category) => category.slug === activeCategory)?.name}<X size={13} /></button>}
                {activeShape && <button onClick={() => setActiveShape("")} type="button">{activeShape}<X size={13} /></button>}
                <button className="filter-chips__clear" onClick={() => { setSearch(""); setActiveCategory(""); setActiveShape(""); }} type="button">Clear all</button>
              </div>
            )}
            {visibleProducts.length ? (
              <div className="product-grid">
                {visibleProducts.map((product) => (
                  <ProductCard
                    isWishlisted={wishlistIds.includes(product.id)}
                    key={product.id}
                    onAddToBag={addToCart}
                    onQuickView={setQuickViewProduct}
                    onWishlist={toggleWishlist}
                    product={product}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-results"><Search size={22} /><b>No frames match this edit yet.</b><button onClick={() => { setSearch(""); setActiveCategory(""); setActiveShape(""); }} type="button">Clear filters</button></div>
            )}
            <div className="trending-section__footer">
              <span>Showing {visibleProducts.length} of {filteredProducts.length} sample products</span>
              <button className="button button--outline" onClick={() => { setSearch(""); setActiveCategory(""); setActiveShape(""); }} type="button">Reset the edit <X size={15} /></button>
            </div>
          </div>
        </section>

        <div className="page-shell showcase-shell"><InteractiveShowcase /></div>

        <section className="editorial-section page-shell" id="collections">
          <SectionHeading eyebrow="MADE FOR ALL OF US" title="A point of view, all your own" description="Find a feel-good fit from the Siri collections." />
          <div className="editorial-grid">
            <a className="editorial-card editorial-card--women" href="#trending" onClick={() => setActiveCategory("eyeglasses")}>
              <Image src="/media/lifestyle/portrait-eyewear.jpg" alt="Model wearing a refined optical frame" fill sizes="(max-width: 760px) 100vw, 40vw" />
              <span className="editorial-card__shade" /><span className="editorial-card__copy"><small>THE OPTICAL EDIT</small><b>Everyday,<br />with feeling.</b><i>Explore optical <ArrowUpRight size={15} /></i></span>
            </a>
            <a className="editorial-card editorial-card--sun" href="#trending" onClick={() => setActiveCategory("sunglasses")}>
              <Image src="/media/lifestyle/fashion-glasses.jpg" alt="Sunglasses in late afternoon light" fill sizes="(max-width: 760px) 100vw, 40vw" />
              <span className="editorial-card__shade" /><span className="editorial-card__copy"><small>SIRI SUN · 2026</small><b>Meet the<br />long weekend.</b><i>Shop sun frames <ArrowUpRight size={15} /></i></span>
            </a>
          </div>
          <div className="collection-grid">
            {featuredCollections.map((collection, index) => (
              <button className={`collection-card collection-card--${collection.tone}`} key={collection.title} onClick={() => selectCategory(collection.category)} type="button">
                <span className="collection-card__number">0{index + 1} / 06</span>
                <span className="collection-card__name"><b>{collection.title}</b><small>{collection.subtitle}</small></span>
                <ArrowUpRight size={18} />
              </button>
            ))}
          </div>
        </section>

        <section className="membership-section page-shell" id="membership">
          <div className="membership-card">
            <div className="membership-card__copy">
              <span className="membership-tag"><Sparkles size={14} /> THE SIRI CIRCLE</span>
              <h2>A little more<br /><em>of what you love.</em></h2>
              <p>A considered membership for the days you want a little extra.</p>
              <ul>
                <li><Check size={16} /> Member-only frame edits</li>
                <li><Check size={16} /> Offers on your next pair</li>
                <li><Check size={16} /> Complimentary shipping perks</li>
              </ul>
              <button className="button button--gold" onClick={() => showToast("Membership sign-up will be available with customer accounts.")} type="button">Discover the Circle <ArrowRight size={17} /></button>
            </div>
            <div className="membership-card__art" aria-hidden="true">
              <div className="membership-sun" /><div className="membership-frame"><EyewearArt shape="Aviator" color={{ name: "Champagne", hex: "#c5a363" }} tinted /></div>
              <span>MEMBER No. 001</span>
            </div>
          </div>
        </section>

        <section className="service-section page-shell" id="eye-test">
          <div className="service-photo">
            <Image src="/media/lifestyle/portrait-eyewear.jpg" alt="A customer wearing glasses and smiling" fill sizes="(max-width: 760px) 100vw, 50vw" />
            <div className="service-photo__label"><ShieldCheck size={16} /> PERSONAL, AT YOUR PACE</div>
          </div>
          <div className="service-copy">
            <span className="eyebrow">A CLEARER KIND OF CARE</span>
            <h2>Good vision starts<br />with a good check-in.</h2>
            <p>Explore the home eye test service and find a Siri studio in your city. Locations shown below are sample listings for this preview.</p>
            <form className="pin-form" onSubmit={checkPincode}>
              <label htmlFor="home-pin">Check sample studio listings</label>
              <div><MapPin size={17} /><input id="home-pin" inputMode="numeric" maxLength={6} onChange={(event) => setPincode(event.target.value)} placeholder="Enter 6-digit PIN code" value={pincode} /><button aria-label="Check sample locations" type="submit"><ArrowRight size={18} /></button></div>
              {pinMessage && <small aria-live="polite">{pinMessage}</small>}
            </form>
            <a className="text-link" href="#stores">Explore sample locations <ArrowRight size={15} /></a>
          </div>
        </section>

        <section className="contact-section page-shell" id="contacts">
          <div className="contact-section__art"><EyewearArt shape="Contact" color={{ name: "Deep teal", hex: "#176c72" }} /></div>
          <div><span className="eyebrow">A DIFFERENT KIND OF EVERYDAY</span><h2>Comfort in a clear new way.</h2><p>Daily and monthly contact lens styles are part of the Siri collection. Prescription details belong with your eye care professional.</p><button className="button button--outline" onClick={() => selectCategory("contact-lenses")} type="button">Explore contact lenses <ArrowRight size={16} /></button></div>
        </section>

        <section className="reels-section" id="stories">
          <div className="page-shell">
            <SectionHeading eyebrow="SIRI IN MOTION" title="A closer look at the details" description="Meet the colors, lines and little things that make a frame feel like yours." />
            <div className="story-grid">
              <button className="story-card story-card--one" onClick={() => setQuickViewProduct(products[1])} type="button">
                <Image src="/media/lifestyle/hero-sunglasses.jpg" alt="Close detail of gold round sunglasses" fill sizes="(max-width: 760px) 90vw, 30vw" />
                <span className="story-card__play"><Plus size={18} /></span><span className="story-card__label">SIRI SUN · FORM 01</span>
              </button>
              <button className="story-card story-card--two" onClick={() => setQuickViewProduct(products[0])} type="button">
                <Image src="/media/lifestyle/fashion-glasses.jpg" alt="A closer look at warm-toned sunglasses" fill sizes="(max-width: 760px) 90vw, 30vw" />
                <span className="story-card__play"><Plus size={18} /></span><span className="story-card__label">THE EVERYDAY EDIT</span>
              </button>
              <button className="story-card story-card--three" onClick={() => setQuickViewProduct(products[12])} type="button">
                <Image src="/media/lifestyle/portrait-eyewear.jpg" alt="Model wearing optical glasses" fill sizes="(max-width: 760px) 90vw, 30vw" />
                <span className="story-card__play"><Plus size={18} /></span><span className="story-card__label">A SIRI POINT OF VIEW</span>
              </button>
            </div>
            <p className="story-note">Editorial image cards in this preview; shoppable video is planned for a later phase.</p>
          </div>
        </section>

        <section className="stores-section page-shell" id="stores">
          <div className="stores-section__top">
            <SectionHeading eyebrow="A SIRI STUDIO, NEAR YOU" title="Find your way to us" description="Sample studio listings for the storefront preview. Live hours and directions are not connected yet." />
            <label className="store-search"><MapPin size={17} /><input aria-label="Search sample studios by city or PIN code" onChange={(event) => setStoreQuery(event.target.value)} placeholder="City or PIN code" value={storeQuery} /></label>
          </div>
          <div className="store-grid">
            {visibleStores.map((store, index) => (
              <article className="store-card" key={`${store.city}-${store.postalCode}`}>
                <span className={`store-card__symbol store-card__symbol--${index % 4}`}><MapPin size={19} /></span>
                <small>SIRI STUDIO · SAMPLE</small><h3>{store.city}</h3><p>{store.address}</p><span className="store-card__pin">{store.postalCode}</span>
              </article>
            ))}
            {!visibleStores.length && <div className="empty-results"><MapPin size={21} /><b>No sample location matches that search.</b><button onClick={() => setStoreQuery("")} type="button">Show all samples</button></div>}
          </div>
        </section>

        <section className="reviews-section">
          <div className="page-shell">
            <div className="reviews-heading"><div><span className="eyebrow eyebrow--light">KIND WORDS, SIRI STYLE</span><h2>A little love from the community.</h2><p>Sample reviews for this product preview. No purchase verification is claimed.</p></div>
              <div className="reviews-controls"><button aria-label="Previous review" onClick={() => setReviewIndex((index) => (index + sampleReviews.length - 1) % sampleReviews.length)} type="button"><ChevronLeft size={19} /></button><button aria-label="Next review" onClick={() => setReviewIndex((index) => (index + 1) % sampleReviews.length)} type="button"><ChevronRight size={19} /></button></div>
            </div>
            <div className="review-grid">
              {[0, 1, 2].map((offset) => {
                const review = sampleReviews[(reviewIndex + offset) % sampleReviews.length];
                return (
                  <article className="review-card" key={`${review.initials}-${reviewIndex}-${offset}`}>
                    <div className="review-card__stars" aria-label={`${review.rating} out of 5 stars`}>{Array.from({ length: review.rating }, (_, index) => <Star key={index} size={14} fill="currentColor" />)}</div>
                    <p>“{review.quote}”</p>
                    <div className="review-card__person"><span>{review.initials}</span><div><b>{review.name}</b><small>{review.city} · Sample review</small></div></div>
                    <small className="review-card__product">On {review.product}</small>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="newsletter-section page-shell" id="help">
          <div><span className="eyebrow">A NOTE FROM SIRI</span><h2>Good things, now and then.</h2><p>Sign up for collection notes and thoughtful offers.</p></div>
          <form onSubmit={submitNewsletter}>
            <label className="sr-only" htmlFor="newsletter-email">Email address</label>
            <input id="newsletter-email" onChange={(event) => setContactEmail(event.target.value)} placeholder="Your email address" type="email" value={contactEmail} />
            <button className="button button--primary" type="submit">Join the list <ArrowRight size={16} /></button>
            {newsletterMessage && <small aria-live="polite">{newsletterMessage}</small>}
          </form>
        </section>
      </main>
      <footer className="site-footer">
        <div className="site-footer__main page-shell">
          <div className="site-footer__brand"><a href="#home"><BrandMark inverse /></a><p>A little more clarity.<br />A lot more you.</p><span>© 2026 Siri Glasses · Demo storefront</span></div>
          <div className="site-footer__column"><b>Find your frame</b><a href="#categories">Eyeglasses</a><a href="#categories">Sunglasses</a><a href="#categories">Computer glasses</a><a href="#contacts">Contact lenses</a></div>
          <div className="site-footer__column"><b>Here for you</b><a href="#eye-test">Home eye test</a><a href="#stores">Studio locations</a><a href="#help">Contact and help</a><a href="#help">Frequently asked questions</a></div>
          <div className="site-footer__column"><b>The finer details</b><a href="#help">Shipping and returns</a><a href="#help">Privacy</a><a href="#help">Terms</a><a href="#membership">Siri Circle</a></div>
        </div>
        <div className="site-footer__bottom"><div className="page-shell"><span>Designed with care. Made for your point of view.</span><span>UPI&nbsp; · &nbsp;Cards&nbsp; · &nbsp;Cash on delivery</span></div></div>
      </footer>
      <MobileBottomNav
        onWishlist={showWishlist}
        wishlistCount={wishlistIds.length}
      />
      <DrawerPanel
        cart={cart}
        drawer={drawer}
        onAddToCart={addToCart}
        onClose={() => setDrawer(null)}
        onQuantity={changeQuantity}
        onRemove={(id, colorName) => drawer === "cart" && colorName ? removeFromCart(id, colorName) : setWishlistIds((current) => current.filter((itemId) => itemId !== id))}
        wishlist={wishlistedProducts}
      />
      <QuickView key={quickViewProduct?.id ?? "closed"} onAddToCart={addToCart} onClose={() => setQuickViewProduct(null)} product={quickViewProduct} />
      <Toast message={toast} />
    </>
  );
}
