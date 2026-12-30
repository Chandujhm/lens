import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CatalogListing } from "@/components/catalog-listing";
import { categories } from "@/data/catalog";

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category: slug } = await params;
  const category = categories.find((item) => item.slug === slug);
  if (!category) return {};
  return {
    title: category.name,
    description: category.description,
  };
}

export function generateStaticParams() {
  return categories.map((category) => ({ category: category.slug }));
}

function ListingFallback() {
  return <main className="catalog-page page-shell"><div className="empty-results" role="status">Loading the Siri collection…</div></main>;
}

async function CategoryResults({ params, searchParams }: {
  params: Promise<{ category: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ category: slug }, initialSearchParams] = await Promise.all([params, searchParams]);
  if (!categories.some((item) => item.slug === slug)) notFound();
  return <CatalogListing categorySlug={slug} initialSearchParams={initialSearchParams} />;
}

export default function CategoryPage({ params, searchParams }: {
  params: Promise<{ category: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Suspense fallback={<ListingFallback />}><CategoryResults params={params} searchParams={searchParams} /></Suspense>;
}
