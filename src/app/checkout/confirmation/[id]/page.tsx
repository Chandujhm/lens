import { Suspense } from "react";
import { OrderDetailPage } from "@/components/order-detail-page";

async function CheckoutConfirmationContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderDetailPage confirmation orderId={id} />;
}

export default function CheckoutConfirmationRoute({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<main className="account-page page-shell"><p role="status">Loading your order…</p></main>}>
    <CheckoutConfirmationContent params={params} />
  </Suspense>;
}
