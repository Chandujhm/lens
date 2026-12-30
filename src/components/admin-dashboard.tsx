"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Boxes, ImagePlus, Layers3, PackageCheck, Plus, RefreshCw, ShieldCheck, Tag, TriangleAlert } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { categories, formatINR } from "@/data/catalog";

type AdminProduct = {
  id: string;
  sku: string;
  slug: string;
  name: string;
  pricePaise: number;
  isActive: boolean;
  variants: Array<{ id: string; colorName: string; inventory: { available: number; reserved: number } | null }>;
  model: { modelUrl: string; calibration: unknown } | null;
};
type AdminOrder = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalPaise: number;
  createdAt: string;
  payment: { method: string; status: string; amountPaise: number } | null;
  user: { name: string | null; email: string | null } | null;
  shipment: { carrier: string | null; trackingCode: string | null; trackingUrl: string | null } | null;
  items: Array<{ productName: string; quantity: number; colorName: string | null; frameSize: string | null; lensPackageName: string | null }>;
};
type Overview = {
  counts: Record<string, number>;
  recentOrders: Array<{ id: string; orderNumber: string; status: string; totalPaise: number; createdAt: string }>;
};
type AdminData = {
  overview: Overview;
  products: AdminProduct[];
  orders: AdminOrder[];
  coupons: Array<{ id: string; code: string; description: string; discountType: string; value: number; isActive: boolean }>;
  banners: Array<{ id: string; title: string; subtitle: string; imageUrl: string; targetUrl: string; isActive: boolean }>;
  actions: Array<{ id: string; action: string; entityType: string; createdAt: string; user: { name: string | null; email: string | null } }>;
};

const tabs = [
  { id: "overview", label: "Overview", icon: Layers3 },
  { id: "products", label: "Products & stock", icon: Boxes },
  { id: "models", label: "3D models", icon: ShieldCheck },
  { id: "orders", label: "Orders", icon: PackageCheck },
  { id: "coupons", label: "Coupons", icon: Tag },
  { id: "banners", label: "Banners", icon: ImagePlus },
  { id: "activity", label: "Audit log", icon: TriangleAlert },
];

export function AdminDashboard() {
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState("overview");
  const [status, setStatus] = useState("Connecting to the admin service…");
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setBusy(true);
    try {
      const endpoints = ["overview", "products", "orders", "coupons", "banners", "activity"];
      const responses = await Promise.all(endpoints.map((endpoint) => fetch(`/api/admin/${endpoint}`, { cache: "no-store" })));
      const payloads: unknown[] = await Promise.all(responses.map((response) => response.json()));
      const failedIndex = responses.findIndex((response) => !response.ok);
      if (failedIndex >= 0) throw new Error(readError(payloads[failedIndex]));
      const [overview, productData, orderData, couponData, bannerData, actionData] = payloads as [
        { counts: Overview["counts"]; recentOrders: Overview["recentOrders"] },
        { products: AdminProduct[] },
        { orders: AdminOrder[] },
        { coupons: AdminData["coupons"] },
        { banners: AdminData["banners"] },
        { actions: AdminData["actions"] },
      ];
      setData({
        overview: { counts: overview.counts, recentOrders: overview.recentOrders },
        products: productData.products,
        orders: orderData.orders,
        coupons: couponData.coupons,
        banners: bannerData.banners,
        actions: actionData.actions,
      });
      setStatus("");
    } catch (error) {
      setData(null);
      setStatus(error instanceof Error ? error.message : "Admin data could not be loaded.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadData();
    });
    return () => { active = false; };
  }, [loadData]);

  async function submitJson(event: FormEvent<HTMLFormElement>, endpoint: string, method: "POST" | "PATCH" = "POST", id?: string, normalize?: (data: Record<string, FormDataEntryValue>) => object) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const fields = Object.fromEntries(formData.entries());
    const body = normalize ? normalize(fields) : fields;
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch(id ? `${endpoint}/${id}` : endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(readError(result));
      form.reset();
      setStatus("Saved successfully. The change is recorded in the admin audit log.");
      await loadData();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "The update could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="admin-page">
      <header className="admin-topbar"><Link href="/"><BrandMark /></Link><span><ShieldCheck size={16} /> Protected administration</span><Link href="/account"><ArrowLeft size={15} /> My account</Link></header>
      <div className="admin-layout">
        <aside className="admin-sidebar">
          <span className="eyebrow">SIRI STUDIO</span><h1>Admin</h1>
          <nav aria-label="Administration sections">
            {tabs.map(({ id, label, icon: Icon }) => <button aria-current={tab === id ? "page" : undefined} className={tab === id ? "is-active" : ""} key={id} onClick={() => setTab(id)} type="button"><Icon size={16} />{label}</button>)}
          </nav>
          <p>Changes affect the live store database and are logged with your administrator account.</p>
        </aside>
        <section className="admin-content">
          <div className="admin-content__heading"><div><span className="eyebrow">STORE OPERATIONS</span><h2>{tabs.find((item) => item.id === tab)?.label}</h2></div><button className="admin-refresh" disabled={busy} onClick={() => void loadData()} type="button"><RefreshCw size={15} /> Refresh</button></div>
          {status && <p className="admin-status" role="status">{status}{status.includes("database") || status.includes("DATABASE_URL") ? <span> A valid PostgreSQL connection and applied migrations are required.</span> : null}</p>}
          {status.includes("Sign in to continue") && <p className="admin-auth-link"><Link className="button button--primary" href="/admin/login">Sign in as administrator</Link></p>}
          {status.includes("Administrator access") && <p className="admin-auth-link"><Link className="button button--outline" href="/account">Return to your account</Link></p>}
          {!data && <div className="admin-setup-note"><ShieldCheck size={19} /><p>Admin access is verified on every endpoint. Configure PostgreSQL, apply migrations, and seed an administrator using the documented environment variables before using these tools.</p></div>}
          {data && tab === "overview" && <OverviewPanel data={data} />}
          {data && tab === "products" && <ProductsPanel data={data} busy={busy} onSubmit={submitJson} />}
          {data && tab === "models" && <ModelsPanel data={data} busy={busy} onSubmit={submitJson} />}
          {data && tab === "orders" && <OrdersPanel data={data} busy={busy} onSubmit={submitJson} />}
          {data && tab === "coupons" && <CouponsPanel data={data} busy={busy} onSubmit={submitJson} />}
          {data && tab === "banners" && <BannersPanel data={data} busy={busy} onSubmit={submitJson} />}
          {data && tab === "activity" && <ActivityPanel actions={data.actions} />}
        </section>
      </div>
    </main>
  );
}

function OverviewPanel({ data }: { data: AdminData }) {
  const metrics = [
    ["Active products", data.overview.counts.activeProducts],
    ["Orders to review", data.overview.counts.openOrders],
    ["Low stock", data.overview.counts.lowStock],
    ["Active coupons", data.overview.counts.coupons],
  ];
  return <><div className="admin-metrics">{metrics.map(([label, value]) => <article key={label}><span>{label}</span><b>{value}</b></article>)}</div><section className="admin-panel"><h3>Recent orders</h3><div className="admin-table"><div className="admin-table__row admin-table__head"><span>Order</span><span>Status</span><span>Total</span></div>{data.overview.recentOrders.map((order) => <div className="admin-table__row" key={order.id}><b>{order.orderNumber}</b><span>{order.status}</span><span>{formatINR(order.totalPaise)}</span></div>)}</div></section></>;
}

function ProductsPanel({ data, busy, onSubmit }: { data: AdminData; busy: boolean; onSubmit: AdminDashboardProps["onSubmit"] }) {
  return <>
    <section className="admin-panel"><h3>Add a product</h3><form className="admin-form admin-form--grid" onSubmit={(event) => onSubmit(event, "/api/admin/products", "POST", undefined, (fields) => ({
      ...fields,
      pricePaise: Math.round(Number(fields.priceRupees) * 100),
      compareAtPaise: Math.round(Number(fields.compareRupees) * 100),
      stock: Number(fields.stock),
      colors: [{ name: String(fields.colorName), hex: String(fields.colorHex) }],
      imageUrls: String(fields.imageUrls).split(/\r?\n/).map((url) => url.trim()).filter(Boolean),
      modelUrl: fields.modelUrl || undefined,
      isTryOnReady: Boolean(fields.modelUrl),
    }))}>
      <label>Product name<input name="name" required minLength={2} /></label><label>SKU<input name="sku" required /></label><label>Slug<input name="slug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" /></label>
      <label>Category<select name="categorySlug">{categories.map((category) => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></label>
      <label>Brand name<input name="brandName" required defaultValue="Siri Studio" /></label><label>Brand slug<input name="brandSlug" required defaultValue="siri-studio" /></label>
      <label>Shape<input name="shape" required defaultValue="Rectangle" /></label><label>Material<input name="material" required defaultValue="Acetate" /></label><label>Gender<input name="gender" required defaultValue="Unisex" /></label>
      <label>Frame type<select name="frameType"><option>FULL_RIM</option><option>HALF_RIM</option><option>RIMLESS</option><option>NOT_APPLICABLE</option></select></label>
      <label>Price (₹)<input name="priceRupees" type="number" min="1" step="1" required /></label><label>Compare price (₹)<input name="compareRupees" type="number" min="1" step="1" required /></label>
      <label>Opening stock<input name="stock" type="number" min="0" required defaultValue="10" /></label><label>First color<input name="colorName" required defaultValue="Ink" /></label><label>Color hex<input name="colorHex" required pattern="#[a-fA-F0-9]{6}" defaultValue="#232b38" /></label>
      <label>Product image URL<input name="imageUrls" type="url" required placeholder="https://…" /></label><label>3D model URL (optional)<input name="modelUrl" type="url" /></label>
      <label className="admin-form__wide">Description<textarea name="description" rows={3} minLength={10} required /></label>
      <button className="button button--primary" disabled={busy} type="submit"><Plus size={16} /> Add product</button>
    </form></section>
    <section className="admin-panel"><h3>Products and inventory</h3><div className="admin-product-list">{data.products.map((product) => <article className="admin-product-card" key={product.id}>
      <form className="admin-product-row" onSubmit={(event) => onSubmit(event, "/api/admin/products", "PATCH", product.id, (fields) => ({ pricePaise: Math.round(Number(fields.priceRupees) * 100), isActive: fields.isActive === "on" }))}>
        <div><b>{product.name}</b><small>{product.sku} · {product.slug}</small></div><label>Price ₹<input defaultValue={product.pricePaise / 100} min="1" name="priceRupees" type="number" /></label><label className="admin-check"><input defaultChecked={product.isActive} name="isActive" type="checkbox" /> Active</label><button className="button button--outline" disabled={busy} type="submit">Save</button>
      </form>
      {product.variants.map((variant) => <form className="admin-inventory-row" key={variant.id} onSubmit={(event) => onSubmit(event, "/api/admin/products", "PATCH", product.id, (fields) => ({ inventory: { variantId: variant.id, available: Number(fields.available) } }))}>
        <span>{variant.colorName}</span><small>{variant.inventory?.reserved ?? 0} reserved</small><label>Available<input defaultValue={variant.inventory?.available ?? 0} min="0" name="available" type="number" /></label><button className="button button--outline" disabled={busy} type="submit">Update stock</button>
      </form>)}
    </article>)}</div></section>
  </>;
}

function ModelsPanel({ data, busy, onSubmit }: { data: AdminData; busy: boolean; onSubmit: AdminDashboardProps["onSubmit"] }) {
  return <section className="admin-panel"><h3>3D model calibration</h3><p>Model URLs must point to a controlled GLB asset. Calibration is stored as JSON and is not applied to customer try-on until a model has been physically validated.</p><div className="admin-product-list">{data.products.map((product) => <form className="admin-product-row admin-model-row" key={product.id} onSubmit={(event) => onSubmit(event, "/api/admin/products", "PATCH", product.id, (fields) => ({ modelUrl: fields.modelUrl, calibration: JSON.parse(String(fields.calibration || "{}")), isTryOnReady: Boolean(fields.modelUrl) }))}>
    <div><b>{product.name}</b><small>{product.model ? "Model linked" : "No model linked"}</small></div><label>GLB URL<input defaultValue={product.model?.modelUrl ?? ""} name="modelUrl" type="url" /></label><label>Calibration JSON<textarea defaultValue={JSON.stringify(product.model?.calibration ?? {}, null, 2)} name="calibration" rows={2} /></label><button className="button button--outline" disabled={busy} type="submit">Save model</button>
  </form>)}</div></section>;
}

function OrdersPanel({ data, busy, onSubmit }: { data: AdminData; busy: boolean; onSubmit: AdminDashboardProps["onSubmit"] }) {
  const transitions: Record<string, string[]> = {
    PENDING: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["PROCESSING", "CANCELLED"],
    PROCESSING: ["SHIPPED", "CANCELLED"],
    SHIPPED: ["DELIVERED"],
    DELIVERED: ["RETURN_REQUESTED"],
  };
  return <section className="admin-panel"><h3>Order management and tracking</h3><div className="admin-product-list">{data.orders.map((order) => <form className="admin-order-row" key={order.id} onSubmit={(event) => onSubmit(event, `/api/admin/orders`, "PATCH", order.id, (fields) => ({ status: fields.status, carrier: fields.carrier || undefined, trackingCode: fields.trackingCode || undefined, trackingUrl: fields.trackingUrl || undefined }))}>
    <div><b>{order.orderNumber}</b><small>{order.user?.name ?? "Customer"} · {order.items.map((item) => [item.productName, item.colorName, item.frameSize, item.lensPackageName, `× ${item.quantity}`].filter(Boolean).join(" · ")).join(", ")}</small><small>Fulfilment: {order.status} · Payment: {order.paymentStatus} ({order.payment?.method ?? "unknown"})</small></div><strong>{formatINR(order.totalPaise)}</strong><label>Status<select defaultValue={order.status} name="status">{(transitions[order.status] ?? []).map((status) => <option key={status}>{status}</option>)}</select></label><label>Carrier<input defaultValue={order.shipment?.carrier ?? ""} name="carrier" /></label><label>Tracking code<input defaultValue={order.shipment?.trackingCode ?? ""} name="trackingCode" /></label><label>Tracking URL<input defaultValue={order.shipment?.trackingUrl ?? ""} name="trackingUrl" type="url" /></label><button className="button button--outline" disabled={busy || !(transitions[order.status]?.length)} type="submit">Update</button>
  </form>)}</div></section>;
}

function CouponsPanel({ data, busy, onSubmit }: { data: AdminData; busy: boolean; onSubmit: AdminDashboardProps["onSubmit"] }) {
  return <><section className="admin-panel"><h3>Create coupon</h3><form className="admin-form admin-form--grid" onSubmit={(event) => onSubmit(event, "/api/admin/coupons", "POST", undefined, (fields) => ({
    ...fields,
    value: Math.round(Number(fields.value) * (fields.discountType === "FIXED" ? 100 : 1)),
    usageLimit: fields.usageLimit ? Number(fields.usageLimit) : undefined,
    expiresAt: fields.expiresAt ? new Date(String(fields.expiresAt)).toISOString() : undefined,
  }))}>
    <label>Code<input name="code" required pattern="[A-Za-z0-9_-]{3,32}" /></label><label>Description<input name="description" required minLength={5} /></label><label>Discount type<select name="discountType"><option value="PERCENT">Percent</option><option value="FIXED">Fixed amount (₹)</option><option value="BOGO">Buy one, get one</option></select></label><label>Value<input name="value" min="0" type="number" required /></label><label>Usage limit (optional)<input name="usageLimit" min="1" type="number" /></label><label>Expires (optional)<input name="expiresAt" type="datetime-local" /></label><button className="button button--primary" disabled={busy} type="submit"><Plus size={16} /> Create coupon</button>
  </form></section><section className="admin-panel"><h3>Coupons</h3><div className="admin-product-list">{data.coupons.map((coupon) => <form className="admin-status-row" key={coupon.id} onSubmit={(event) => onSubmit(event, "/api/admin/coupons", "PATCH", coupon.id, (fields) => ({ isActive: fields.isActive === "on" }))}><div><b>{coupon.code}</b><small>{coupon.description} · {coupon.discountType === "FIXED" ? formatINR(coupon.value) : coupon.value}</small></div><label className="admin-check"><input defaultChecked={coupon.isActive} name="isActive" type="checkbox" /> Active</label><button className="button button--outline" disabled={busy} type="submit">Save status</button></form>)}</div></section></>;
}

function BannersPanel({ data, busy, onSubmit }: { data: AdminData; busy: boolean; onSubmit: AdminDashboardProps["onSubmit"] }) {
  return <><section className="admin-panel"><h3>Create banner</h3><form className="admin-form admin-form--grid" onSubmit={(event) => onSubmit(event, "/api/admin/banners", "POST", undefined, (fields) => ({ ...fields, sortOrder: Number(fields.sortOrder || 0), isActive: fields.isActive === "on" }))}>
    <label>Title<input name="title" required /></label><label>Subtitle<input name="subtitle" required /></label><label>Desktop image URL<input name="imageUrl" type="url" required /></label><label>Mobile image URL<input name="mobileImageUrl" type="url" /></label><label>Video URL (optional)<input name="videoUrl" type="url" /></label><label>Target URL<input name="targetUrl" defaultValue="/shop" required /></label><label>Sort order<input name="sortOrder" type="number" min="0" defaultValue="0" /></label><label className="admin-check"><input name="isActive" type="checkbox" /> Publish now</label><button className="button button--primary" disabled={busy} type="submit"><Plus size={16} /> Add banner</button>
  </form></section><section className="admin-panel"><h3>Campaign banners</h3><div className="admin-product-list">{data.banners.map((banner) => <form className="admin-status-row" key={banner.id} onSubmit={(event) => onSubmit(event, "/api/admin/banners", "PATCH", banner.id, (fields) => ({ isActive: fields.isActive === "on" }))}><div><b>{banner.title}</b><small>{banner.subtitle} · {banner.targetUrl}</small></div><label className="admin-check"><input defaultChecked={banner.isActive} name="isActive" type="checkbox" /> Published</label><a href={banner.imageUrl} rel="noreferrer" target="_blank">Preview image</a><button className="button button--outline" disabled={busy} type="submit">Save status</button></form>)}</div></section></>;
}

function ActivityPanel({ actions }: { actions: AdminData["actions"] }) {
  return <section className="admin-panel"><h3>Recent administrator actions</h3><div className="admin-table">{actions.map((action) => <div className="admin-table__row" key={action.id}><b>{action.action}</b><span>{action.entityType}</span><span>{action.user.email ?? action.user.name ?? "Admin"}</span><time>{new Date(action.createdAt).toLocaleString()}</time></div>)}</div></section>;
}

type AdminDashboardProps = { onSubmit: (event: FormEvent<HTMLFormElement>, endpoint: string, method?: "POST" | "PATCH", id?: string, normalize?: (data: Record<string, FormDataEntryValue>) => object) => Promise<void> };

function readError(result: unknown) {
  return result && typeof result === "object" && "error" in result && typeof result.error === "string"
    ? result.error
    : "The admin service could not complete the request.";
}
