import { Suspense } from "react";
import { OrderDetailPage } from "@/components/order-detail-page";

async function AccountOrderContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderDetailPage orderId={id} />;
}

export default function AccountOrderDetailRoute({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<main className="account-page page-shell"><p role="status">Loading your order…</p></main>}>
    <AccountOrderContent params={params} />
  </Suspense>;
}
