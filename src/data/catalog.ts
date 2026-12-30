export type StoreCategory = {
  slug: string;
  name: string;
  shortName: string;
  description: string;
  productType: ProductType;
};

export type StoreBrand = {
  slug: string;
  name: string;
};

export type ProductType =
  | "EYEGLASSES"
  | "SUNGLASSES"
  | "COMPUTER_GLASSES"
  | "CONTACT_LENSES"
  | "READING_GLASSES"
  | "KIDS_GLASSES"
  | "SMART_GLASSES"
  | "ACCESSORIES";

export type FrameType = "FULL_RIM" | "HALF_RIM" | "RIMLESS" | "NOT_APPLICABLE";

export type ProductColor = {
  name: string;
  hex: string;
};

export type StoreProduct = {
  id: string;
  sku: string;
  slug: string;
  name: string;
  description: string;
  category: StoreCategory;
  brand: StoreBrand;
  shape: string;
  material: string;
  gender: string;
  frameType: FrameType;
  pricePaise: number;
  compareAtPaise: number;
  imageUrls?: string[];
  colors: ProductColor[];
  rating: number;
  reviewCount: number;
  stock: number;
  isNew: boolean;
  isBestseller: boolean;
  isTryOnReady: boolean;
};

export const categories: StoreCategory[] = [
  { slug: "eyeglasses", name: "Eyeglasses", shortName: "Optical", description: "Frames for your everyday point of view", productType: "EYEGLASSES" },
  { slug: "sunglasses", name: "Sunglasses", shortName: "Sun", description: "Sun-ready shapes with confident style", productType: "SUNGLASSES" },
  { slug: "computer-glasses", name: "Computer Glasses", shortName: "Screen", description: "Comfort-first frames for screen time", productType: "COMPUTER_GLASSES" },
  { slug: "contact-lenses", name: "Contact Lenses", shortName: "Contacts", description: "Clear vision, made to fit your routine", productType: "CONTACT_LENSES" },
  { slug: "reading-glasses", name: "Reading Glasses", shortName: "Reading", description: "A little more clarity for close-up moments", productType: "READING_GLASSES" },
  { slug: "kids-glasses", name: "Kids Glasses", shortName: "Kids", description: "Lightweight, colorful frames for little faces", productType: "KIDS_GLASSES" },
  { slug: "smart-glasses", name: "Smart Glasses", shortName: "Smart", description: "Everyday eyewear with a modern edge", productType: "SMART_GLASSES" },
  { slug: "accessories", name: "Accessories", shortName: "Care", description: "Thoughtful extras to care for your eyewear", productType: "ACCESSORIES" },
];

export const brands: StoreBrand[] = [
  { slug: "siri-studio", name: "Siri Studio" },
  { slug: "coast-and-clay", name: "Coast & Clay" },
  { slug: "northline", name: "Northline" },
  { slug: "luma-optics", name: "Luma Optics" },
  { slug: "quiet-form", name: "Quiet Form" },
  { slug: "daybreak", name: "Daybreak" },
  { slug: "orbit-works", name: "Orbit Works" },
  { slug: "kindred-kids", name: "Kindred Kids" },
  { slug: "clear-day", name: "Clear Day" },
  { slug: "field-notes", name: "Field Notes" },
];

export const frameShapes = [
  "Round",
  "Rectangle",
  "Square",
  "Aviator",
  "Cat-eye",
  "Wayfarer",
  "Geometric",
  "Oval",
  "Clubmaster",
  "Oversized",
  "Rimless",
];

const productsPerCategory = [12, 12, 8, 6, 6, 6, 5, 5];
const productNames = [
  "Aster", "Morrow", "Solace", "Cove", "Arc", "Sonder", "Tidal", "Haven",
  "Pace", "Mica", "Dune", "Lucent", "Vale", "Serein", "Lumen", "Form",
  "Still", "Muse", "Nova", "Drift", "Fable", "Lilt", "Sable", "Calm",
  "Aural", "Tide", "Sola", "North", "Dawn", "Echo",
];
const shapesForCategory: Record<string, string[]> = {
  eyeglasses: ["Round", "Rectangle", "Square", "Wayfarer", "Cat-eye", "Geometric"],
  sunglasses: ["Aviator", "Wayfarer", "Oversized", "Round", "Cat-eye", "Clubmaster"],
  "computer-glasses": ["Rectangle", "Round", "Geometric", "Square"],
  "contact-lenses": ["Contact"],
  "reading-glasses": ["Round", "Rectangle", "Oval"],
  "kids-glasses": ["Round", "Square", "Wayfarer"],
  "smart-glasses": ["Rectangle", "Wayfarer", "Aviator"],
  accessories: ["Accessory"],
};
const materials = ["Acetate", "Titanium", "TR90", "Stainless steel", "Recycled acetate"];
const colors: ProductColor[] = [
  { name: "Ink", hex: "#232b38" },
  { name: "Tortoise", hex: "#79533b" },
  { name: "Champagne", hex: "#c5a363" },
  { name: "Deep teal", hex: "#116a6d" },
  { name: "Rosewood", hex: "#9b5964" },
];
const genderByCategory: Record<string, string[]> = {
  eyeglasses: ["Unisex", "Women", "Men"],
  sunglasses: ["Unisex", "Women", "Men"],
  "computer-glasses": ["Unisex", "Women", "Men"],
  "contact-lenses": ["Unisex"],
  "reading-glasses": ["Unisex", "Women", "Men"],
  "kids-glasses": ["Kids"],
  "smart-glasses": ["Unisex"],
  accessories: ["Unisex"],
};

const categorySequence = categories.flatMap((category, index) =>
  Array.from({ length: productsPerCategory[index] }, () => category),
);

export const products: StoreProduct[] = categorySequence.map((category, index) => {
  const ordinal = index + 1;
  const basePriceRupees = 499 + ((index * 271) % 15_201);
  const priceRupees = Math.min(15_999, Math.round(basePriceRupees / 100) * 100);
  const compareAtRupees = Math.min(19_999, Math.round((priceRupees * 1.28) / 100) * 100);
  const shapeOptions = shapesForCategory[category.slug];
  const shape = shapeOptions[index % shapeOptions.length];
  const colorStart = index % colors.length;
  const frameType: FrameType = shape === "Rimless" ? "RIMLESS" : ordinal % 7 === 0 ? "HALF_RIM" : "FULL_RIM";

  return {
    id: `siri-product-${String(ordinal).padStart(3, "0")}`,
    sku: `SG-${String(ordinal).padStart(4, "0")}`,
    slug: `${productNames[index % productNames.length].toLowerCase()}-${category.slug}-${String(ordinal).padStart(2, "0")}`,
    name: `Siri ${productNames[index % productNames.length]} ${String(ordinal).padStart(2, "0")}`,
    description: `${shape} ${category.name.toLowerCase()} in considered ${materials[index % materials.length].toLowerCase()} with a comfortable everyday fit.`,
    category,
    brand: brands[index % brands.length],
    shape,
    material: materials[index % materials.length],
    gender: genderByCategory[category.slug][index % genderByCategory[category.slug].length],
    frameType: category.slug === "contact-lenses" || category.slug === "accessories" ? "NOT_APPLICABLE" : frameType,
    pricePaise: priceRupees * 100,
    compareAtPaise: compareAtRupees * 100,
    colors: [0, 1, 2].map((step) => colors[(colorStart + step) % colors.length]),
    rating: Number((4.1 + ((index * 13) % 9) / 10).toFixed(1)),
    reviewCount: 18 + ((index * 37) % 410),
    stock: 7 + ((index * 11) % 83),
    isNew: ordinal % 6 === 0,
    isBestseller: ordinal % 7 === 0,
    isTryOnReady: !["contact-lenses", "accessories"].includes(category.slug),
  };
});

export const featuredProducts = products.filter((product) => product.isBestseller).slice(0, 8);

export const heroSlides = [
  {
    eyebrow: "SIRI SUN · NEW SEASON",
    title: "Light finds its way.",
    description: "Sculpted sun frames for the long way home.",
    action: "Shop sunglasses",
    href: "#trending",
    image: "/media/lifestyle/hero-sunglasses.jpg",
    imageAlt: "Round gold sunglasses with deep teal lenses",
    tone: "sand",
  },
  {
    eyebrow: "SIRI OPTICAL · EVERYDAY ICONS",
    title: "See your own kind of clear.",
    description: "Comfort-led frames, made for wherever the day goes.",
    action: "Explore optical",
    href: "#categories",
    image: "/media/lifestyle/portrait-eyewear.jpg",
    imageAlt: "Model wearing optical glasses",
    tone: "blue",
  },
  {
    eyebrow: "SIRI STUDIO · LIMITED EDITION",
    title: "Your style. Your vision.",
    description: "Meet the considered shapes in our latest collection.",
    action: "Find your frame",
    href: "#frame-shapes",
    image: "/media/lifestyle/fashion-glasses.jpg",
    imageAlt: "Sunglasses photographed in warm coastal light",
    tone: "mint",
  },
  {
    eyebrow: "SIRI MEMBERS · A LITTLE MORE",
    title: "Double the good days.",
    description: "Explore member-only offers and thoughtful extras.",
    action: "Discover membership",
    href: "#membership",
    image: "/media/lifestyle/hero-sunglasses.jpg",
    imageAlt: "A pair of round sunglasses from the Siri collection",
    tone: "lavender",
  },
];

export const featuredCollections = [
  { title: "New arrivals", subtitle: "Fresh shapes, just in", tone: "mint", category: "eyeglasses" },
  { title: "Best sellers", subtitle: "The frames you return to", tone: "sand", category: "sunglasses" },
  { title: "Office essentials", subtitle: "Easy on the eyes", tone: "blue", category: "computer-glasses" },
  { title: "Lightweight edit", subtitle: "Barely there, always you", tone: "lavender", category: "eyeglasses" },
  { title: "Weekend sun", subtitle: "A brighter point of view", tone: "rose", category: "sunglasses" },
  { title: "Little explorers", subtitle: "Made for big little days", tone: "mint", category: "kids-glasses" },
];

export const stores = [
  { name: "Siri Studio", city: "Bengaluru", postalCode: "560038", address: "Sample listing · Bengaluru, Karnataka" },
  { name: "Siri Studio", city: "Hyderabad", postalCode: "500033", address: "Sample listing · Hyderabad, Telangana" },
  { name: "Siri Studio", city: "Mumbai", postalCode: "400050", address: "Sample listing · Mumbai, Maharashtra" },
  { name: "Siri Studio", city: "Chennai", postalCode: "600040", address: "Sample listing · Chennai, Tamil Nadu" },
  { name: "Siri Studio", city: "Pune", postalCode: "411001", address: "Sample listing · Pune, Maharashtra" },
];

export const sampleReviews = [
  { name: "Aarav M.", city: "Bengaluru", quote: "The fit felt considered from the first wear. I keep reaching for them.", initials: "AM", product: "Siri Aster 04", rating: 5 },
  { name: "Nisha R.", city: "Hyderabad", quote: "A lovely shape, and the team helped me choose a size that works.", initials: "NR", product: "Siri Cove 12", rating: 5 },
  { name: "Kabir S.", city: "Mumbai", quote: "Light enough for a full workday and polished enough for after.", initials: "KS", product: "Siri North 28", rating: 5 },
];

export const formatINR = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(paise / 100);
