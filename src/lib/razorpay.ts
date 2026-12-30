import { createHmac, timingSafeEqual } from "node:crypto";

export type RazorpayConfig = {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
};

export type RazorpayOrder = {
  id: string;
  amount: number;
  currency: string;
  status: string;
};

export type RazorpayPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  method?: string;
};

export function getRazorpayConfig(): RazorpayConfig | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!keyId && !keySecret && !webhookSecret) return null;
  if (!keyId || !keySecret || !webhookSecret) {
    throw new Error("Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET together.");
  }
  if (!keyId.startsWith("rzp_test_")) {
    throw new Error("Only Razorpay test-mode keys are accepted.");
  }
  return { keyId, keySecret, webhookSecret };
}

function isValidHexSignature(expected: string, provided: string) {
  if (!/^[\da-f]{64}$/i.test(provided)) return false;
  const expectedBuffer = Buffer.from(expected, "hex");
  const providedBuffer = Buffer.from(provided, "hex");
  return expectedBuffer.length === providedBuffer.length && timingSafeEqual(expectedBuffer, providedBuffer);
}

export function verifyRazorpayPaymentSignature(orderId: string, paymentId: string, signature: string, secret: string) {
  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  return isValidHexSignature(expected, signature);
}

export function verifyRazorpayWebhookSignature(rawBody: string, signature: string, secret: string) {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return isValidHexSignature(expected, signature);
}

export function normalizeRazorpayMethod(method: string | undefined) {
  if (method === "upi") return "UPI";
  if (method === "card") return "CARD";
  if (method === "netbanking") return "NETBANKING";
  return null;
}

async function razorpayRequest<T>(path: string, config: RazorpayConfig, body?: object): Promise<T> {
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.keyId}:${config.keySecret}`).toString("base64")}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Razorpay request failed with HTTP ${response.status}.`);
  return await response.json() as T;
}

export function createRazorpayOrder(amountPaise: number, receipt: string, config: RazorpayConfig) {
  return razorpayRequest<RazorpayOrder>("/orders", config, {
    amount: amountPaise,
    currency: "INR",
    receipt: receipt.slice(0, 40),
  });
}

export function fetchRazorpayPayment(paymentId: string, config: RazorpayConfig) {
  return razorpayRequest<RazorpayPayment>(`/payments/${encodeURIComponent(paymentId)}`, config);
}
