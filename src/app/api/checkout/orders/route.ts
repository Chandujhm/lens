import { randomBytes } from "node:crypto";
import { z } from "zod";
import { apiErrorResponse, readJson } from "@/lib/api-response";
import { isSameOriginMutation, requireUser } from "@/lib/auth";
import { calculateCheckoutAmounts } from "@/lib/order-checkout";
import { getPrismaClient } from "@/lib/prisma";
import { createRazorpayOrder, getRazorpayConfig, type RazorpayConfig } from "@/lib/razorpay";
import { products } from "@/data/catalog";

const checkoutSchema = z.object({
  idempotencyKey: z.uuid(),
  addressId: z.string().min(1).max(64),
  paymentMethod: z.enum(["COD", "UPI", "CARD", "NETBANKING"]),
  items: z.array(z.object({
    productId: z.string().min(1).max(64),
    colorName: z.string().trim().min(1).max(40).optional(),
    size: z.string().trim().min(1).max(40).optional(),
    quantity: z.number().int().min(1).max(20),
  })).min(1).max(20),
});

class CheckoutRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "CheckoutRequestError";
  }
}

function isUniqueViolation(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2002");
}

async function prepareRazorpayCheckout(
  order: { id: string; orderNumber: string; totalPaise: number },
  db: ReturnType<typeof getPrismaClient>,
  config: RazorpayConfig,
) {
  const payment = await db.payment.findUnique({
    where: { orderId: order.id },
    select: { method: true, razorpayOrderId: true },
  });
  if (!payment || payment.method === "COD") throw new Error("The online payment record could not be loaded.");
  let razorpayOrderId = payment.razorpayOrderId;
  if (!razorpayOrderId) {
    const razorpayOrder = await createRazorpayOrder(order.totalPaise, order.orderNumber, config);
    if (razorpayOrder.amount !== order.totalPaise || razorpayOrder.currency !== "INR" || !razorpayOrder.id) {
      throw new Error("Razorpay returned an order with unexpected payment details.");
    }
    await db.payment.updateMany({
      where: { orderId: order.id, razorpayOrderId: null },
      data: { razorpayOrderId: razorpayOrder.id, status: "CREATED" },
    });
    const savedPayment = await db.payment.findUnique({
      where: { orderId: order.id },
      select: { razorpayOrderId: true },
    });
    razorpayOrderId = savedPayment?.razorpayOrderId ?? null;
  }
  if (!razorpayOrderId) throw new Error("The Razorpay order could not be saved.");
  return {
    keyId: config.keyId,
    orderId: razorpayOrderId,
    amount: order.totalPaise,
    currency: "INR",
  };
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return Response.json({ error: "This request was not accepted." }, { status: 403 });
  }

  try {
    const user = await requireUser();
    const parsed = checkoutSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return Response.json({ error: "Check your delivery address, cart, and payment method." }, { status: 400 });
    }

    const { idempotencyKey, addressId, items, paymentMethod } = parsed.data;
    let razorpayConfig: RazorpayConfig | null = null;
    if (paymentMethod !== "COD") {
      try {
        razorpayConfig = getRazorpayConfig();
      } catch (error) {
        return Response.json({ error: error instanceof Error ? error.message : "Razorpay is not configured correctly." }, { status: 503 });
      }
      if (!razorpayConfig) {
        return Response.json({ error: "Online payment is unavailable until Razorpay test credentials are configured." }, { status: 503 });
      }
    }
    const db = getPrismaClient();
    const existing = await db.order.findUnique({
      where: { checkoutRequestKey: idempotencyKey },
      select: {
        id: true, orderNumber: true, userId: true, status: true, paymentStatus: true, totalPaise: true,
        payment: { select: { method: true } },
      },
    });
    if (existing) {
      if (existing.userId !== user.id) return Response.json({ error: "This checkout request was already used." }, { status: 409 });
      if (existing.payment?.method !== paymentMethod) return Response.json({ error: "This checkout request was already used with a different payment method." }, { status: 409 });
      if (razorpayConfig) {
        try {
          const checkout = await prepareRazorpayCheckout(existing, db, razorpayConfig);
          return Response.json({ order: existing, checkout, reused: true });
        } catch (error) {
          console.error("Razorpay order preparation failed.", { errorName: error instanceof Error ? error.name : "UnknownError" });
          return Response.json({ error: "The online payment could not be prepared. Retry this checkout before paying." }, { status: 503 });
        }
      }
      return Response.json({ order: existing, reused: true });
    }

    const address = await db.address.findFirst({
      where: { id: addressId, userId: user.id },
    });
    if (!address) return Response.json({ error: "Choose one of your saved delivery addresses." }, { status: 400 });

    try {
      const order = await db.$transaction(async (transaction) => {
        const retryOrder = await transaction.order.findUnique({
          where: { checkoutRequestKey: idempotencyKey },
          select: {
            id: true, orderNumber: true, userId: true, status: true, paymentStatus: true, totalPaise: true,
            payment: { select: { method: true } },
          },
        });
        if (retryOrder) {
          if (retryOrder.userId !== user.id) throw new CheckoutRequestError("This checkout request was already used.", 409);
          if (retryOrder.payment?.method !== paymentMethod) throw new CheckoutRequestError("This checkout request was already used with a different payment method.", 409);
          return { ...retryOrder, reused: true };
        }

        const orderLines: Array<{
          productId: string;
          variantId: string;
          productName: string;
          sku: string;
          quantity: number;
          unitPricePaise: number;
          totalPricePaise: number;
          colorName: string;
          frameSize: string;
          imageUrl: string | null;
        }> = [];
        const seenVariants = new Set<string>();

        for (const item of items) {
          const catalogProduct = products.find((candidate) => candidate.id === item.productId);
          const product = await transaction.product.findFirst({
            where: {
              isActive: true,
              ...(catalogProduct ? { sku: catalogProduct.sku } : { id: item.productId }),
            },
            include: {
              variants: { include: { inventory: true } },
              images: { orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }], take: 1 },
            },
          });
          if (!product) throw new CheckoutRequestError("A cart item is no longer available.", 409);
          if (product.type === "CONTACT_LENSES") {
            throw new CheckoutRequestError("Contact lenses need prescription and power selections before they can be ordered.", 400);
          }

          const colorName = item.colorName ?? catalogProduct?.colors[0]?.name ?? product.variants[0]?.colorName;
          if (!colorName) throw new CheckoutRequestError(`${product.name} has no available frame colours.`, 409);
          const variant = item.size
            ? product.variants.find((candidate) => candidate.colorName === colorName && candidate.size === item.size)
            : product.variants.filter((candidate) => candidate.colorName === colorName).length === 1
              ? product.variants.find((candidate) => candidate.colorName === colorName)
              : undefined;
          if (!variant) {
            throw new CheckoutRequestError(`Choose a valid frame size for ${product.name} before checkout.`, 400);
          }
          if (seenVariants.has(variant.id)) {
            throw new CheckoutRequestError("Remove duplicate cart lines before checkout.", 400);
          }
          seenVariants.add(variant.id);
          if (!variant.inventory) throw new CheckoutRequestError(`${product.name} is not available in ${colorName}.`, 409);

          const reserved = await transaction.inventory.updateMany({
            where: { variantId: variant.id, available: { gte: item.quantity } },
            data: { available: { decrement: item.quantity }, reserved: { increment: item.quantity } },
          });
          if (reserved.count !== 1) {
            throw new CheckoutRequestError(`${product.name} in ${colorName} does not have enough stock.`, 409);
          }

          const unitPricePaise = variant.pricePaise ?? product.pricePaise;
          orderLines.push({
            productId: product.id,
            variantId: variant.id,
            productName: product.name,
            sku: product.sku,
            quantity: item.quantity,
            unitPricePaise,
            totalPricePaise: unitPricePaise * item.quantity,
            colorName,
            frameSize: variant.size,
            imageUrl: product.images[0]?.url ?? null,
          });
        }

        const amounts = calculateCheckoutAmounts(orderLines);
        const orderNumber = `SG-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}`;
        const created = await transaction.order.create({
          data: {
            orderNumber,
            checkoutRequestKey: idempotencyKey,
            userId: user.id,
            shippingAddressId: address.id,
            shippingAddressSnapshot: {
              fullName: address.fullName,
              phone: address.phone,
              line1: address.line1,
              line2: address.line2,
              city: address.city,
              state: address.state,
              postalCode: address.postalCode,
              country: address.country,
            },
            status: "PENDING",
            paymentStatus: "PENDING",
            subtotalPaise: amounts.subtotalPaise,
            discountPaise: amounts.discountPaise,
            shippingPaise: amounts.shippingPaise,
            taxPaise: amounts.taxPaise,
            totalPaise: amounts.totalPaise,
            items: { create: orderLines },
            payment: {
              create: {
                amountPaise: amounts.totalPaise,
                method: paymentMethod,
                status: paymentMethod === "COD" ? "PENDING" : "CREATED",
              },
            },
            statusHistory: {
              create: {
                status: "PENDING",
                note: paymentMethod === "COD"
                  ? "Order placed; payment is due on delivery."
                  : "Order placed; awaiting verified online payment.",
              },
            },
          },
          select: {
            id: true, orderNumber: true, userId: true, status: true, paymentStatus: true, totalPaise: true,
            payment: { select: { method: true } },
          },
        });
        return { ...created, reused: false };
      }, { maxWait: 10_000, timeout: 30_000 });

      if (razorpayConfig) {
        try {
          const checkout = await prepareRazorpayCheckout(order, db, razorpayConfig);
          return Response.json({ order, checkout, reused: order.reused }, { status: order.reused ? 200 : 201 });
        } catch (error) {
          console.error("Razorpay order preparation failed.", { errorName: error instanceof Error ? error.name : "UnknownError" });
          return Response.json({ error: "The order is saved, but online payment could not be prepared. Retry this checkout before paying." }, { status: 503 });
        }
      }
      return Response.json({ order, reused: order.reused }, { status: order.reused ? 200 : 201 });
    } catch (error) {
      if (error instanceof CheckoutRequestError) {
        return Response.json({ error: error.message }, { status: error.status });
      }
      if (isUniqueViolation(error)) {
        const retryOrder = await db.order.findUnique({
          where: { checkoutRequestKey: idempotencyKey },
          select: {
            id: true, orderNumber: true, userId: true, status: true, paymentStatus: true, totalPaise: true,
            payment: { select: { method: true } },
          },
        });
        if (retryOrder?.userId === user.id && retryOrder.payment?.method === paymentMethod) {
          if (razorpayConfig) {
            try {
              const checkout = await prepareRazorpayCheckout(retryOrder, db, razorpayConfig);
              return Response.json({ order: retryOrder, checkout, reused: true });
            } catch (prepareError) {
              console.error("Razorpay order preparation failed.", { errorName: prepareError instanceof Error ? prepareError.name : "UnknownError" });
              return Response.json({ error: "The online payment could not be prepared. Retry this checkout before paying." }, { status: 503 });
            }
          }
          return Response.json({ order: retryOrder, reused: true });
        }
      }
      throw error;
    }
  } catch (error) {
    return apiErrorResponse(error, "placing a customer order");
  }
}
