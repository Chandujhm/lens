import { Suspense } from "react";
import { VirtualTryOn } from "@/components/virtual-try-on";

export default function TryOnPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string; debug?: string }>;
}) {
  return (
    <Suspense fallback={<main className="tryon-page page-shell"><div className="empty-results" role="status">Preparing your virtual try-on…</div></main>}>
      <TryOnContent searchParams={searchParams} />
    </Suspense>
  );
}

async function TryOnContent({
  searchParams,
}: {
  searchParams: Promise<{ product?: string; debug?: string }>;
}) {
  const params = await searchParams;
  return <VirtualTryOn initialProductSlug={params.product ?? ""} initialDebug={params.debug === "1"} />;
}
