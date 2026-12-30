import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductDetail } from "@/components/product-detail";
import { products } from "@/data/catalog";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = products.find((item) => item.slug === slug);
  if (!product) return { title: "Eyewear collection", description: "Explore original eyewear from Siri Glasses." };
  return {
    title: product.name,
    description: product.description,
    openGraph: {
      title: `${product.name} | Siri Glasses`,
      description: product.description,
    },
  };
}

export function generateStaticParams() {
  return products.map((product) => ({ slug: product.slug }));
}

function ProductFallback() {
  return <main className="product-page page-shell"><div className="empty-results" role="status">Loading this Siri frame…</div></main>;
}

async function ProductResults({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = products.find((item) => item.slug === slug);
  return <ProductDetail product={product ?? null} slug={slug} />;
}

export default function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  return <Suspense fallback={<ProductFallback />}><ProductResults params={params} /></Suspense>;
}
