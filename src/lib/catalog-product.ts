import { categories, type StoreProduct } from "@/data/catalog";

type CatalogProductRecord = {
  id: string;
  sku: string;
  slug: string;
  name: string;
  description: string;
  shape: string;
  material: string;
  gender: string;
  frameType: StoreProduct["frameType"];
  pricePaise: number;
  compareAtPaise: number;
  rating: number;
  reviewCount: number;
  isNew: boolean;
  isBestseller: boolean;
  isTryOnReady: boolean;
  brand: { slug: string; name: string };
  category: { slug: string; name: string };
  images: Array<{ url: string }>;
  variants: Array<{
    colorName: string;
    colorHex: string;
    inventory: { available: number; reserved: number } | null;
  }>;
};

export function toStoreProduct(record: CatalogProductRecord): StoreProduct {
  const category = categories.find((item) => item.slug === record.category.slug);
  if (!category) throw new Error(`Unknown catalog category: ${record.category.slug}`);
  const colors = record.variants.map((variant) => ({ name: variant.colorName, hex: variant.colorHex }));
  if (!colors.length) throw new Error(`Product ${record.sku} has no color variants.`);

  return {
    id: record.id,
    sku: record.sku,
    slug: record.slug,
    name: record.name,
    description: record.description,
    category,
    brand: record.brand,
    shape: record.shape,
    material: record.material,
    gender: record.gender,
    frameType: record.frameType,
    pricePaise: record.pricePaise,
    compareAtPaise: record.compareAtPaise,
    imageUrls: record.images.map((image) => image.url),
    colors,
    rating: record.rating,
    reviewCount: record.reviewCount,
    stock: record.variants.reduce((total, variant) => total + Math.max(0, (variant.inventory?.available ?? 0) - (variant.inventory?.reserved ?? 0)), 0),
    isNew: record.isNew,
    isBestseller: record.isBestseller,
    isTryOnReady: record.isTryOnReady,
  };
}
