"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock3, MapPin, PackageCheck, RefreshCw, Truck } from "lucide-react";
import { ShopNavigation } from "@/components/shop-navigation";
import { formatINR } from "@/data/catalog";

type OrderDetails = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  taxPaise: number;
  totalPaise: number;
  shippingAddressSnapshot: {
    fullName: string;
    phone: string;
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  } | null;
  createdAt: string;
  items: Array<{
    productName: string;
    sku: string;
    quantity: number;
    unitPricePaise: number;
    totalPricePaise: number;
    colorName: string | null;
    frameSize: string | null;
    imageUrl: string | null;
    lensPackageName: string | null;
    lensPricePaise: number;
    lensType: string | null;
  }>;
  payment: { method: string; status: string; amountPaise: number } | null;
  shipment: { carrier: string | null; trackingCode: string | null; trackingUrl: string | null; shippedAt: string | null; deliveredAt: string | null } | null;
  returns: Array<{ id: string; reason: string; status: string; createdAt: string }>;
  statusHistory: Array<{ status: string; note: string | null; createdAt: string }>;
};

function readError(value: unknown) {
  return value && typeof value === "object" && "error" in value && typeof value.error === "string"
    ? value.error
    : "Order details could not be loaded.";
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ").toLowerCase().replace(/(^|\s)\S/g, (letter) => letter.toUpperCase());
}

export function OrderDetailPage({ orderId, confirmation = false }: { orderId: string; confirmation?: boolean }) {
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [status, setStatus] = useState("Loading your order…");
  const [busy, setBusy] = useState(false);

  const fetchOrder = useCallback(async () => {
    const response = await fetch(`/api/account/orders/${encodeURIComponent(orderId)}`, { cache: "no-store" });
    const result: unknown = await response.json();
    if (!response.ok) throw new Error(readError(result));
    if (!result || typeof result !== "object" || !("order" in result) || !result.order || typeof result.order !== "object") {
      throw new Error("The order service returned an invalid response.");
    }
    return result.order as OrderDetails;
  }, [orderId]);

  const loadOrder = useCallback(async () => {
    try {
      setOrder(await fetchOrder());
      setStatus("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Order details could not be loaded.");
    }
  }, [fetchOrder]);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      void fetchOrder().then((result) => {
        if (active) {
          setOrder(result);
          setStatus("");
        }
      }).catch((error: unknown) => {
        if (active) setStatus(error instanceof Error ? error.message : "Order details could not be loaded.");
      });
    };
    refresh();
    const timer = window.setInterval(() => void loadOrder(), 30_000);
    window.addEventListener("focus", loadOrder);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", loadOrder);
    };
  }, [fetchOrder, loadOrder]);

  async function cancelOrder() {
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch(`/api/account/orders/${encodeURIComponent(orderId)}/cancel`, { method: "POST" });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(readError(result));
      await loadOrder();
      setStatus("Order cancelled. Reserved stock has been released.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The order could not be cancelled.");
    } finally {
      setBusy(false);
    }
  }

  const canCancel = order && ["PENDING", "CONFIRMED"].includes(order.status);

  return (
    <>
      <ShopNavigation />
      <main className="account-page page-shell">
        <Link href="/account/orders" className="account-portal-header"><ArrowLeft size={15} /> My orders</Link>
        {confirmation && order && <section className="account-panel order-confirmation">
          <CheckCircle2 size={32} />
          <span className="eyebrow">ORDER PLACED</span>
          <h1>Thank you. Your order is confirmed.</h1>
          <p>Order <b>{order.orderNumber}</b> was saved to your account.</p>
        </section>}
        <header className="account-heading">
          <div><span className="eyebrow">{confirmation ? "ORDER CONFIRMATION" : "ORDER DETAILS"}</span><h1>{order?.orderNumber ?? "Order details"}</h1>
            {order && <p>Placed {new Date(order.createdAt).toLocaleString()} · Fulfilment: {statusLabel(order.status)} · Payment: {statusLabel(order.paymentStatus)}</p>}
          </div>
          <button className="button button--outline" disabled={busy} onClick={() => void loadOrder()} type="button"><RefreshCw size={15} /> Refresh</button>
        </header>
        {status && <p className="account-status" role="status">{status}</p>}
        {order && <>
          <div className="order-details-grid">
            <section className="account-panel">
              <h2><PackageCheck size={18} /> Items</h2>
              {order.items.map((item, index) => <article className="order-detail-item" key={`${item.sku}-${index}`}>
                <div><b>{item.productName}</b><span>{[item.colorName, item.frameSize, item.lensPackageName, item.lensType].filter(Boolean).join(" · ") || "Frame only"}</span><span>SKU {item.sku} · Quantity {item.quantity}</span></div>
                <strong>{formatINR(item.totalPricePaise)}</strong>
              </article>)}
              <div className="order-costs"><span>Subtotal <b>{formatINR(order.subtotalPaise)}</b></span><span>Discount <b>{formatINR(order.discountPaise)}</b></span><span>Shipping <b>{formatINR(order.shippingPaise)}</b></span><span>Tax <b>{formatINR(order.taxPaise)}</b></span><span>Total <b>{formatINR(order.totalPaise)}</b></span></div>
            </section>
            <section className="account-panel">
              <h2><MapPin size={18} /> Delivery address</h2>
              {order.shippingAddressSnapshot
                ? <p>{order.shippingAddressSnapshot.fullName}<br />{order.shippingAddressSnapshot.line1}{order.shippingAddressSnapshot.line2 ? `, ${order.shippingAddressSnapshot.line2}` : ""}<br />{order.shippingAddressSnapshot.city}, {order.shippingAddressSnapshot.state} {order.shippingAddressSnapshot.postalCode}<br />{order.shippingAddressSnapshot.country} · {order.shippingAddressSnapshot.phone}</p>
                : <p>Address snapshot is unavailable for this legacy order.</p>}
              <h2><Clock3 size={18} /> Payment</h2>
              <p>{order.payment?.method ?? "Not recorded"} · {statusLabel(order.payment?.status ?? order.paymentStatus)}</p>
              {order.shipment && <p><Truck size={16} /> {order.shipment.carrier ?? "Carrier pending"}{order.shipment.trackingCode ? ` · ${order.shipment.trackingCode}` : ""}{order.shipment.trackingUrl && <> · <a href={order.shipment.trackingUrl} rel="noreferrer" target="_blank">Track shipment</a></>}</p>}
            </section>
          </div>
          <section className="account-panel order-timeline">
            <h2>Order tracking</h2>
            {order.statusHistory.map((entry, index) => <div className="order-timeline-entry" key={`${entry.status}-${entry.createdAt}-${index}`}>
              <span><CheckCircle2 size={16} /></span><div><b>{statusLabel(entry.status)}</b><time>{new Date(entry.createdAt).toLocaleString()}</time>{entry.note && <small>{entry.note}</small>}</div>
            </div>)}
            {!order.statusHistory.length && <p>Tracking events will appear here as your order is updated.</p>}
          </section>
          {order.returns.map((returnRequest) => <p className="account-status" key={returnRequest.id}>Return {statusLabel(returnRequest.status)}: {returnRequest.reason}</p>)}
          <div className="order-detail-actions">
            {canCancel && <button className="button button--outline" disabled={busy} onClick={() => void cancelOrder()} type="button">Cancel order</button>}
            <Link className="button button--primary" href="/shop">Continue shopping</Link>
            <Link className="button button--outline" href="/account/orders">View all orders</Link>
          </div>
        </>}
      </main>
    </>
  );
}
