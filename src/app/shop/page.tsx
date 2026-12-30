import { Suspense } from "react";
import { CatalogListing } from "@/components/catalog-listing";

function ListingFallback() {
  return <main className="catalog-page page-shell"><div className="empty-results" role="status">Loading the Siri collection…</div></main>;
}

async function ShopResults({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  return <CatalogListing initialSearchParams={params} />;
}

export default function ShopPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Suspense fallback={<ListingFallback />}><ShopResults searchParams={searchParams} /></Suspense>;
}
