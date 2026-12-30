import { getPrismaClient } from "@/lib/prisma";
import { getRazorpayConfig, normalizeRazorpayMethod, verifyRazorpayWebhookSignature } from "@/lib/razorpay";

type RazorpayWebhookEvent = {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        amount?: number;
        currency?: string;
        status?: string;
        method?: string;
      };
    };
  };
};

export async function POST(request: Request) {
  let config;
  try {
    config = getRazorpayConfig();
  } catch {
    return Response.json({ error: "Razorpay webhook configuration is invalid." }, { status: 503 });
  }
  if (!config) return Response.json({ error: "Razorpay webhook is not configured." }, { status: 503 });

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!verifyRazorpayWebhookSignature(rawBody, signature, config.webhookSecret)) {
    return Response.json({ error: "The webhook signature could not be verified." }, { status: 400 });
  }

  let event: RazorpayWebhookEvent;
  try {
    event = JSON.parse(rawBody) as RazorpayWebhookEvent;
  } catch (error) {
    if (error instanceof SyntaxError) return Response.json({ error: "The webhook body was invalid." }, { status: 400 });
    throw error;
  }
  if (event.event !== "payment.captured" && event.event !== "payment.failed") {
    return Response.json({ received: true, ignored: true });
  }

  const payment = event.payload?.payment?.entity;
  if (!payment?.id || !payment.order_id || !Number.isInteger(payment.amount) || payment.currency !== "INR") {
    return Response.json({ error: "The webhook payment details were incomplete." }, { status: 400 });
  }

  try {
    const db = getPrismaClient();
    const result = await db.$transaction(async (transaction) => {
      const localPayment = await transaction.payment.findUnique({
        where: { razorpayOrderId: payment.order_id },
        include: { order: true },
      });
      if (!localPayment || localPayment.amountPaise !== payment.amount) return "unmatched";
      if (localPayment.order.paymentStatus === "PAID") {
        return localPayment.razorpayPaymentId === payment.id ? "duplicate" : "already-paid";
      }

      if (event.event === "payment.captured") {
        if (payment.status !== "captured") return "unmatched";
        const method = normalizeRazorpayMethod(payment.method);
        if (!method) return "unmatched";
        const transitioned = await transaction.order.updateMany({
          where: { id: localPayment.orderId, paymentStatus: { not: "PAID" } },
          data: { paymentStatus: "PAID" },
        });
        if (transitioned.count !== 1) return "already-paid";
        await transaction.payment.update({
          where: { orderId: localPayment.orderId },
          data: { method, razorpayPaymentId: payment.id, signatureVerifiedAt: new Date(), status: "CAPTURED" },
        });
        await transaction.orderStatusHistory.create({
          data: {
            orderId: localPayment.orderId,
            status: localPayment.order.status,
            note: localPayment.order.status === "CANCELLED"
              ? "Payment was captured after order cancellation; manual refund review is required."
              : "Online payment captured via verified Razorpay webhook.",
          },
        });
        return "captured";
      }

      if (payment.status !== "failed") return "unmatched";
      await transaction.payment.update({
        where: { orderId: localPayment.orderId },
        data: { razorpayPaymentId: payment.id, status: "FAILED" },
      });
      await transaction.order.update({
        where: { id: localPayment.orderId },
        data: { paymentStatus: "FAILED" },
      });
      return "failed";
    });

    if (result === "unmatched") {
      return Response.json({ error: "The verified webhook did not match a pending store payment." }, { status: 409 });
    }
    if (result === "already-paid") {
      console.error("Razorpay reported a second captured payment for an already-paid order.");
      return Response.json({ received: true, duplicatePayment: true });
    }
    return Response.json({ received: true, result });
  } catch (error) {
    console.error("Razorpay webhook processing failed.", { errorName: error instanceof Error ? error.name : "UnknownError" });
    return Response.json({ error: "The verified webhook could not be applied." }, { status: 500 });
  }
}
