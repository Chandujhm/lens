"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, MapPin, PackageCheck, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { formatINR } from "@/data/catalog";
import { addressPayloadFromForm } from "@/lib/account-address-payload";

type Section = "orders" | "addresses" | "prescriptions";
type Address = {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  isDefault: boolean;
};
type Order = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalPaise: number;
  createdAt: string;
  items: Array<{ productName: string; sku: string; quantity: number; totalPricePaise: number; colorName: string | null; frameSize: string | null; lensPackageName: string | null }>;
  payment: { method: string; status: string; amountPaise: number } | null;
  shipment: { carrier: string | null; trackingCode: string | null; trackingUrl: string | null; shippedAt: string | null; deliveredAt: string | null } | null;
  returns: Array<{ id: string; reason: string; status: string; createdAt: string }>;
};
type Prescription = { id: string; status: string; createdAt: string; updatedAt: string };

const sectionContent: Record<Section, { title: string; description: string }> = {
  orders: { title: "Your orders", description: "Follow deliveries and request eligible returns." },
  addresses: { title: "Saved addresses", description: "Keep your delivery details up to date." },
  prescriptions: { title: "Prescriptions", description: "Your private vision details and uploaded files." },
};

export function AccountPortal({ section }: { section: Section }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [status, setStatus] = useState("Loading your account data…");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [orderFilter, setOrderFilter] = useState("ALL");
  const [orderSearch, setOrderSearch] = useState("");

  useEffect(() => {
    let active = true;
    const endpoint = section === "orders" ? "/api/account/orders" : section === "addresses" ? "/api/account/addresses" : "/api/account/prescriptions";
    void fetch(endpoint, { cache: "no-store" })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) {
          if (response.status === 401 && active) setNeedsLogin(true);
          throw new Error(readError(result));
        }
        return result;
      })
      .then((result) => {
        if (!active || !result || typeof result !== "object") return;
        if (section === "orders" && "orders" in result && Array.isArray(result.orders)) setOrders(result.orders as Order[]);
        if (section === "addresses" && "addresses" in result && Array.isArray(result.addresses)) setAddresses(result.addresses as Address[]);
        if (section === "prescriptions" && "prescriptions" in result && Array.isArray(result.prescriptions)) setPrescriptions(result.prescriptions as Prescription[]);
        setStatus("");
      })
      .catch((error: unknown) => {
        if (active) setStatus(error instanceof Error ? error.message : "Account data could not be loaded.");
      });
    const timer = section === "orders"
      ? window.setInterval(() => {
          if (document.visibilityState === "visible") setRefresh((value) => value + 1);
        }, 30_000)
      : null;
    const refreshOrders = () => {
      if (section === "orders") setRefresh((value) => value + 1);
    };
    window.addEventListener("focus", refreshOrders);
    return () => {
      active = false;
      if (timer !== null) window.clearInterval(timer);
      window.removeEventListener("focus", refreshOrders);
    };
  }, [refresh, section]);

  async function saveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    const form = event.currentTarget;
    const payload = addressPayloadFromForm(new FormData(form));
    try {
      await mutate("/api/account/addresses", "POST", payload);
      form.reset();
      setStatus("Address saved.");
      setRefresh((value) => value + 1);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Address could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function changeAddress(id: string, method: "PATCH" | "DELETE", body?: object) {
    setBusy(true);
    setStatus("");
    try {
      await mutate(`/api/account/addresses/${id}`, method, body);
      setStatus(method === "DELETE" ? "Address removed." : "Default address updated.");
      setRefresh((value) => value + 1);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Address could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  async function requestReturn(event: FormEvent<HTMLFormElement>, orderId: string) {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    const reason = new FormData(event.currentTarget).get("reason");
    try {
      await mutate(`/api/account/orders/${orderId}/returns`, "POST", { reason });
      setStatus("Return request submitted. The store team will review it.");
      setRefresh((value) => value + 1);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Return could not be requested.");
    } finally {
      setBusy(false);
    }
  }

  async function cancelOrder(orderId: string) {
    setBusy(true);
    setStatus("");
    try {
      await mutate(`/api/account/orders/${orderId}/cancel`, "POST");
      setStatus("Order cancelled. Reserved stock has been released.");
      setRefresh((value) => value + 1);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Order could not be cancelled.");
    } finally {
      setBusy(false);
    }
  }

  const visibleOrders = orders.filter((order) => {
    const matchesStatus = orderFilter === "ALL"
      || (orderFilter === "ACTIVE" && !["DELIVERED", "CANCELLED", "RETURN_REQUESTED", "REFUNDED"].includes(order.status))
      || (orderFilter === order.status);
    const search = orderSearch.trim().toLowerCase();
    return matchesStatus && (!search || order.orderNumber.toLowerCase().includes(search)
      || order.items.some((item) => item.productName.toLowerCase().includes(search)));
  });

  return (
    <main className="account-page page-shell">
      <header className="account-portal-header"><Link href="/"><BrandMark /></Link><Link href="/account"><ArrowLeft size={15} /> Account overview</Link></header>
      <div className="account-heading"><div><span className="eyebrow">YOUR SIRI ACCOUNT</span><h1>{sectionContent[section].title}</h1><p>{sectionContent[section].description}</p></div></div>
      {status && <p className="account-status" role="status">{status}</p>}
      {needsLogin && <Link className="button button--primary" href={`/account/login?next=%2Faccount%2F${section}`}>Sign in to continue</Link>}

      {!needsLogin && section === "orders" && orders.length > 0 && <>
        <div className="account-order-filters">
          <label>Search orders<input onChange={(event) => setOrderSearch(event.target.value)} placeholder="Order ID or product" value={orderSearch} /></label>
          <label>Filter<select onChange={(event) => setOrderFilter(event.target.value)} value={orderFilter}>
            <option value="ALL">All orders</option><option value="ACTIVE">Active orders</option><option value="DELIVERED">Delivered</option><option value="CANCELLED">Cancelled</option><option value="RETURN_REQUESTED">Returns</option>
          </select></label>
        </div>
        <div className="account-order-list">{visibleOrders.map((order) => <article className="account-order-card" key={order.id}>
        <div className="account-order-heading"><div><b>{order.orderNumber}</b><span>{new Date(order.createdAt).toLocaleDateString()} · {order.status.replaceAll("_", " ").toLowerCase()} · payment {order.paymentStatus.toLowerCase()}</span></div><strong>{formatINR(order.totalPaise)}</strong></div>
        <ul>{order.items.map((item, index) => <li key={`${item.sku}-${index}`}><span>{item.productName}{item.colorName ? ` · ${item.colorName}` : ""}{item.frameSize ? ` · ${item.frameSize}` : ""}{item.lensPackageName ? ` · ${item.lensPackageName}` : ""} × {item.quantity}</span><b>{formatINR(item.totalPricePaise)}</b></li>)}</ul>
        {order.shipment && <div className="account-shipment"><PackageCheck size={16} /><span>{order.shipment.carrier || "Shipment"}{order.shipment.trackingCode ? ` · ${order.shipment.trackingCode}` : ""}</span>{order.shipment.trackingUrl && <a href={order.shipment.trackingUrl} rel="noreferrer" target="_blank">Track shipment</a>}</div>}
        {order.returns.map((returnRequest) => <p className="account-status" key={returnRequest.id}>Return {returnRequest.status.toLowerCase()}: {returnRequest.reason}</p>)}
        {order.status === "DELIVERED" && order.returns.length === 0 && <form className="account-return-form" onSubmit={(event) => void requestReturn(event, order.id)}><label>Request a return (within 14 days)<textarea minLength={10} maxLength={500} name="reason" placeholder="Tell us why you would like to return this order" required rows={2} /></label><button className="button button--outline" disabled={busy} type="submit">Request return</button></form>}
        <div className="order-card-actions">
          <Link className="button button--outline" href={`/account/orders/${encodeURIComponent(order.id)}`}>View details</Link>
          <Link className="button button--outline" href={`/account/orders/${encodeURIComponent(order.id)}#tracking`}>Track order</Link>
          {["PENDING", "CONFIRMED"].includes(order.status) && <button className="button button--outline" disabled={busy} onClick={() => void cancelOrder(order.id)} type="button">Cancel order</button>}
        </div>
      </article>)}</div>
        {!visibleOrders.length && <EmptyPanel icon={<PackageCheck />} message="No orders match those filters." />}
      </>}
      {!needsLogin && section === "orders" && !orders.length && !status && <EmptyPanel icon={<PackageCheck />} message="Your order history will appear here after your first checkout." />}

      {!needsLogin && section === "addresses" && <>
        <section className="account-panel"><h2><Plus size={17} /> Add an address</h2><form className="account-address-form" onSubmit={(event) => void saveAddress(event)}>
          <label>Label<input name="label" required defaultValue="Home" maxLength={40} /></label><label>Full name<input name="fullName" autoComplete="name" required maxLength={80} /></label><label>Phone<input name="phone" autoComplete="tel" required pattern="^\+?[1-9]\d{9,14}$" /></label><label>PIN code<input name="postalCode" inputMode="numeric" required pattern="[1-9][0-9]{5}" maxLength={6} /></label>
          <label className="account-address-wide">Address line 1<input name="line1" autoComplete="address-line1" required minLength={4} maxLength={160} /></label><label className="account-address-wide">Address line 2 (optional)<input name="line2" autoComplete="address-line2" maxLength={160} /></label><label>City<input name="city" autoComplete="address-level2" required maxLength={80} /></label><label>State<input name="state" autoComplete="address-level1" required maxLength={80} /></label><label className="account-address-check"><input name="isDefault" type="checkbox" /> Make this my default address</label><button className="button button--primary" disabled={busy} type="submit">Save address</button>
        </form></section>
        <div className="account-address-list">{addresses.map((address) => <article className="account-address-card" key={address.id}><div><span><MapPin size={15} /> {address.label}{address.isDefault && <b>Default</b>}</span><h2>{address.fullName}</h2><p>{address.line1}{address.line2 ? `, ${address.line2}` : ""}<br />{address.city}, {address.state} {address.postalCode}<br />{address.phone}</p></div><div><button className="button button--outline" disabled={busy || address.isDefault} onClick={() => void changeAddress(address.id, "PATCH", { isDefault: true })} type="button">Set as default</button><button aria-label={`Delete ${address.label} address`} className="account-delete" disabled={busy} onClick={() => void changeAddress(address.id, "DELETE")} type="button"><Trash2 size={15} /> Remove</button></div></article>)}</div>
        {!addresses.length && !status && <EmptyPanel icon={<MapPin />} message="Save an address to speed up checkout." />}
      </>}

      {!needsLogin && section === "prescriptions" && <>
        {prescriptions.map((prescription) => <article className="account-prescription" key={prescription.id}><ShieldCheck size={18} /><div><b>Vision record</b><span>{prescription.status} · Updated {new Date(prescription.updatedAt).toLocaleDateString()}</span></div></article>)}
        {!prescriptions.length && !status && <EmptyPanel icon={<ShieldCheck />} message="No prescriptions saved yet." />}
        <p className="account-status">Prescription records are private. Secure document upload is unavailable until private object storage credentials are configured; do not email or place prescription files in public media storage.</p>
      </>}
    </main>
  );
}

function EmptyPanel({ icon, message }: { icon: ReactNode; message: string }) {
  return <section className="account-empty"><span>{icon}</span><p>{message}</p></section>;
}

async function mutate(url: string, method: "POST" | "PATCH" | "DELETE", body?: object) {
  const response = await fetch(url, {
    method,
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  const result: unknown = await response.json();
  if (!response.ok) throw new Error(readError(result));
  return result;
}

function readError(result: unknown) {
  return result && typeof result === "object" && "error" in result && typeof result.error === "string"
    ? result.error
    : "The account request could not be completed.";
}
