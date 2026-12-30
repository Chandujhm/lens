import { z } from "zod";
import { apiErrorResponse, readJson } from "@/lib/api-response";
import { isSameOriginMutation, requireUser } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";
import { fetchRazorpayPayment, getRazorpayConfig, normalizeRazorpayMethod, verifyRazorpayPaymentSignature } from "@/lib/razorpay";

const verificationSchema = z.object({
  orderId: z.string().min(1).max(64),
  razorpayOrderId: z.string().min(1).max(64),
  razorpayPaymentId: z.string().min(1).max(64),
  razorpaySignature: z.string().regex(/^[\da-f]{64}$/i),
});

class PaymentVerificationError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "PaymentVerificationError";
  }
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return Response.json({ error: "This request was not accepted." }, { status: 403 });
  }

  try {
    const user = await requireUser();
    const parsed = verificationSchema.safeParse(await readJson(request));
    if (!parsed.success) return Response.json({ error: "The payment confirmation was invalid." }, { status: 400 });

    let config;
    try {
      config = getRazorpayConfig();
    } catch (error) {
      return Response.json({ error: error instanceof Error ? error.message : "Razorpay is not configured correctly." }, { status: 503 });
    }
    if (!config) return Response.json({ error: "Razorpay test credentials are not configured." }, { status: 503 });

    const input = parsed.data;
    if (!verifyRazorpayPaymentSignature(input.razorpayOrderId, input.razorpayPaymentId, input.razorpaySignature, config.keySecret)) {
      return Response.json({ error: "The payment signature could not be verified." }, { status: 400 });
    }

    const providerPayment = await fetchRazorpayPayment(input.razorpayPaymentId, config);
    const db = getPrismaClient();
    const result = await db.$transaction(async (transaction) => {
      const order = await transaction.order.findFirst({
        where: { id: input.orderId, userId: user.id },
        include: { payment: true },
      });
      if (!order || !order.payment) throw new PaymentVerificationError("The order was not found.", 404);
      if (order.status === "CANCELLED") {
        throw new PaymentVerificationError("This order was cancelled. Contact the store if your payment was captured.", 409);
      }
      if (order.payment.razorpayOrderId !== input.razorpayOrderId
        || providerPayment.order_id !== input.razorpayOrderId
        || providerPayment.amount !== order.payment.amountPaise
        || providerPayment.currency !== "INR") {
        throw new PaymentVerificationError("The payment does not match this order.", 409);
      }
      if (providerPayment.status !== "captured") {
        throw new PaymentVerificationError("Razorpay has not captured this payment yet.", 409);
      }
      const paymentMethod = normalizeRazorpayMethod(providerPayment.method);
      if (!paymentMethod) throw new PaymentVerificationError("Razorpay returned an unsupported payment method.", 409);
      if (order.paymentStatus === "PAID") {
        if (order.payment.razorpayPaymentId === input.razorpayPaymentId) return { orderId: order.id, status: "PAID", reused: true };
        throw new PaymentVerificationError("This order already has a verified payment.", 409);
      }

      const transitioned = await transaction.order.updateMany({
        where: { id: order.id, paymentStatus: { not: "PAID" } },
        data: { paymentStatus: "PAID" },
      });
      if (transitioned.count !== 1) {
        const latest = await transaction.payment.findUnique({ where: { orderId: order.id }, select: { razorpayPaymentId: true } });
        if (latest?.razorpayPaymentId === input.razorpayPaymentId) return { orderId: order.id, status: "PAID", reused: true };
        throw new PaymentVerificationError("This order already has a verified payment.", 409);
      }
      await transaction.payment.update({
        where: { orderId: order.id },
        data: {
          method: paymentMethod,
          razorpayPaymentId: input.razorpayPaymentId,
          signatureVerifiedAt: new Date(),
          status: "CAPTURED",
        },
      });
      await transaction.orderStatusHistory.create({
        data: { orderId: order.id, status: order.status, note: "Online payment captured and verified." },
      });
      return { orderId: order.id, status: "PAID", reused: false };
    });

    return Response.json({ payment: result });
  } catch (error) {
    if (error instanceof PaymentVerificationError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    return apiErrorResponse(error, "verifying an online payment");
  }
}
