"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, LockKeyhole, MapPin, PackageCheck } from "lucide-react";
import { ShopNavigation } from "@/components/shop-navigation";
import { formatINR, products } from "@/data/catalog";
import { readBag, useBag, writeBag } from "@/lib/bag-store";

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
  country: string;
  isDefault: boolean;
};

type OnlinePaymentMethod = "UPI" | "CARD" | "NETBANKING";

type RazorpayCheckoutResult = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayCheckoutOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  config: {
    display: {
      blocks: { preferred: { name: string; instruments: Array<{ method: "upi" | "card" | "netbanking" }> } };
      sequence: string[];
      preferences: { show_default_blocks: boolean };
    };
  };
  handler: (result: RazorpayCheckoutResult) => void;
  modal: { ondismiss: () => void };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => {
      open: () => void;
      on: (event: "payment.failed", callback: () => void) => void;
    };
  }
}

function readError(result: unknown) {
  return result && typeof result === "object" && "error" in result && typeof result.error === "string"
    ? result.error
    : "Checkout could not be completed.";
}

export function CheckoutPage() {
  const router = useRouter();
  const lines = useBag();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [error, setError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | OnlinePaymentMethod>("COD");
  const [razorpayEnabled, setRazorpayEnabled] = useState(false);
  const [paymentConfigStatus, setPaymentConfigStatus] = useState("Checking online payment availability…");

  useEffect(() => {
    let active = true;
    fetch("/api/account/addresses", { cache: "no-store" })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (response.status === 401) {
          if (active) setNeedsLogin(true);
          return { addresses: [] as Address[] };
        }
        if (!response.ok) throw new Error(readError(result));
        if (!result || typeof result !== "object" || !("addresses" in result) || !Array.isArray(result.addresses)) {
          throw new Error("The saved address response was invalid.");
        }
        return result as { addresses: Address[] };
      })
      .then((result) => {
        if (!active) return;
        setAddresses(result.addresses);
        setSelectedAddressId(result.addresses.find((address) => address.isDefault)?.id ?? result.addresses[0]?.id ?? "");
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Saved addresses could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/checkout/payment-config", { cache: "no-store" })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) throw new Error(readError(result));
        if (!result || typeof result !== "object" || !("razorpayEnabled" in result) || typeof result.razorpayEnabled !== "boolean") {
          throw new Error("The payment configuration response was invalid.");
        }
        return result.razorpayEnabled;
      })
      .then((enabled) => {
        if (!active) return;
        setRazorpayEnabled(enabled);
        setPaymentConfigStatus(enabled
          ? "UPI, cards, and net banking use Razorpay test checkout."
          : "Online payments are disabled until Razorpay test credentials are configured.");
      })
      .catch((requestError: unknown) => {
        if (active) setPaymentConfigStatus(requestError instanceof Error ? requestError.message : "Online payment configuration could not be loaded.");
      });
    return () => { active = false; };
  }, []);

  async function completeRazorpayCheckout(
    checkout: { keyId: string; orderId: string; amount: number; currency: string },
    orderId: string,
  ) {
    await loadRazorpayScript();
    if (!window.Razorpay) throw new Error("Razorpay checkout did not load. Retry the payment.");
    const razorpayMethod = paymentMethod === "UPI" ? "upi" : paymentMethod === "CARD" ? "card" : "netbanking";
    const checkoutWindow = new window.Razorpay({
      key: checkout.keyId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: "Siri Glasses",
      description: "Eyewear order",
      order_id: checkout.orderId,
      config: {
        display: {
          blocks: {
            preferred: {
              name: `Pay with ${paymentMethod === "CARD" ? "card" : paymentMethod === "NETBANKING" ? "net banking" : "UPI"}`,
              instruments: [{ method: razorpayMethod }],
            },
          },
          sequence: ["block.preferred"],
          preferences: { show_default_blocks: false },
        },
      },
      handler: async (gatewayResult) => {
        setBusy(true);
        try {
          const response = await fetch("/api/checkout/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId,
              razorpayOrderId: gatewayResult.razorpay_order_id,
              razorpayPaymentId: gatewayResult.razorpay_payment_id,
              razorpaySignature: gatewayResult.razorpay_signature,
            }),
          });
          const result: unknown = await response.json();
          if (!response.ok) throw new Error(readError(result));
          writeBag([]);
          sessionStorage.removeItem("siri-checkout-request-key");
          router.push(`/checkout/confirmation/${encodeURIComponent(orderId)}`);
        } catch (requestError) {
          setError(requestError instanceof Error ? requestError.message : "Payment verification failed. The order remains unpaid.");
        } finally {
          setBusy(false);
        }
      },
      modal: {
        ondismiss: () => {
          setError("Payment was not completed. You can retry from checkout.");
          setBusy(false);
        },
      },
    });
    checkoutWindow.on("payment.failed", () => {
      setError("Payment failed. Your order remains unpaid; you can retry checkout.");
      setBusy(false);
    });
    checkoutWindow.open();
  }

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!selectedAddressId) {
      setError("Add and select a delivery address before placing the order.");
      return;
    }
    if (!lines.length) {
      setError("Your bag is empty. Add a frame before checkout.");
      return;
    }

    setBusy(true);
    try {
      const requestKeyName = "siri-checkout-request-key";
      const idempotencyKey = sessionStorage.getItem(requestKeyName) ?? crypto.randomUUID();
      sessionStorage.setItem(requestKeyName, idempotencyKey);
      const response = await fetch("/api/checkout/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          addressId: selectedAddressId,
          paymentMethod,
          items: readBag(),
        }),
      });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(readError(result));
      if (!result || typeof result !== "object" || !("order" in result) || !result.order ||
        typeof result.order !== "object" || !("id" in result.order) || typeof result.order.id !== "string") {
        throw new Error("The order service returned an invalid confirmation.");
      }

      if (paymentMethod !== "COD") {
        if (!("checkout" in result) || !isRazorpayCheckout(result.checkout)) {
          throw new Error("The online payment service did not return valid checkout details.");
        }
        await completeRazorpayCheckout(result.checkout, result.order.id);
        return;
      }

      writeBag([]);
      sessionStorage.removeItem(requestKeyName);
      router.push(`/checkout/confirmation/${encodeURIComponent(result.order.id)}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The order could not be placed.");
    } finally {
      setBusy(false);
    }
  }

  const estimatedTotal = lines.reduce((total, line) => {
    const product = products.find((candidate) => candidate.id === line.productId);
    return total + (product?.pricePaise ?? 0) * line.quantity;
  }, 0);

  return (
    <>
      <ShopNavigation />
      <main className="account-page page-shell">
        <Link href="/cart" className="account-portal-header"><ArrowLeft size={15} /> Back to your bag</Link>
        <header className="account-heading">
          <div><span className="eyebrow">SECURE CHECKOUT</span><h1>Review your order</h1><p>Your order and inventory will be saved to PostgreSQL when confirmed.</p></div>
        </header>
        {loading && <p className="account-status" role="status">Loading your saved addresses…</p>}
        {needsLogin && <section className="account-panel"><h2><LockKeyhole size={18} /> Sign in to place your order</h2><p>Orders are linked to your verified customer account.</p><Link className="button button--primary" href="/account/login?next=%2Fcheckout">Sign in</Link></section>}
        {!loading && !needsLogin && (
          <form className="checkout-layout" onSubmit={(event) => void placeOrder(event)}>
            <section className="account-panel">
              <h2><MapPin size={18} /> Delivery address <span aria-label="required">*</span></h2>
              {addresses.map((address) => (
                <label className="checkout-address" key={address.id}>
                  <input
                    checked={selectedAddressId === address.id}
                    name="addressId"
                    onChange={() => setSelectedAddressId(address.id)}
                    required
                    type="radio"
                    value={address.id}
                  />
                  <span><b>{address.fullName} · {address.label}{address.isDefault ? " · Default" : ""}</b><br />{address.line1}{address.line2 ? `, ${address.line2}` : ""}<br />{address.city}, {address.state} {address.postalCode} · {address.country}<br />{address.phone}</span>
                </label>
              ))}
              {!addresses.length && <p className="account-status">Save a valid delivery address to continue.</p>}
              <Link href="/account/addresses">Manage saved addresses</Link>

              <h2><PackageCheck size={18} /> Payment method <span aria-label="required">*</span></h2>
              <label className="checkout-address"><input checked={paymentMethod === "COD"} name="paymentMethod" onChange={() => setPaymentMethod("COD")} required type="radio" value="COD" /><span><b>Cash on Delivery</b><br />Payment remains pending until it is collected.</span></label>
              {(["UPI", "CARD", "NETBANKING"] as const).map((method) => (
                <label className="checkout-address" key={method}>
                  <input checked={paymentMethod === method} disabled={!razorpayEnabled} name="paymentMethod" onChange={() => setPaymentMethod(method)} type="radio" value={method} />
                  <span><b>{method === "CARD" ? "Cards" : method === "NETBANKING" ? "Net banking" : "UPI"}</b><br />Secure Razorpay test checkout.</span>
                </label>
              ))}
              <p className="account-status">{paymentConfigStatus}</p>
            </section>

            <aside className="account-panel checkout-summary">
              <h2>Order summary</h2>
              {lines.map((line) => {
                const product = products.find((candidate) => candidate.id === line.productId);
                if (!product) return null;
                const colorName = line.colorName ?? product.colors[0].name;
                return <div className="checkout-line" key={`${line.productId}-${colorName}`}><span>{product.name} · {colorName} × {line.quantity}</span><b>{formatINR(product.pricePaise * line.quantity)}</b></div>;
              })}
              <div className="checkout-total"><span>Estimated subtotal</span><b>{formatINR(estimatedTotal)}</b></div>
              <p className="account-status">This is an estimate from the storefront. The server rechecks current product prices and stock before creating the order. No shipping or tax surcharge is configured.</p>
              <label className="checkout-terms"><input required type="checkbox" /> I confirm these order details and the selected address. <span aria-hidden="true">*</span></label>
              {error && <p className="tryon-error" role="alert">{error}</p>}
              <button className="button button--primary button--full" disabled={busy || loading || needsLogin || !lines.length || !addresses.length} type="submit">
                {busy ? "Placing order…" : <><CheckCircle2 size={17} /> Place COD order</>}
              </button>
              <p className="account-status">Order creation is idempotent for a retry of the same checkout request.</p>
            </aside>
          </form>
        )}
      </main>
    </>
  );
}

function isRazorpayCheckout(value: unknown): value is { keyId: string; orderId: string; amount: number; currency: string } {
  return Boolean(value && typeof value === "object"
    && "keyId" in value && typeof value.keyId === "string"
    && "orderId" in value && typeof value.orderId === "string"
    && "amount" in value && typeof value.amount === "number"
    && "currency" in value && value.currency === "INR");
}

async function loadRazorpayScript() {
  if (window.Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Razorpay checkout could not be loaded."));
    document.body.appendChild(script);
  });
}
