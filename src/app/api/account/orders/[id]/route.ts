import { connection } from "next/server";
import { apiErrorResponse } from "@/lib/api-response";
import { requireUser } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const order = await getPrismaClient().order.findFirst({
      where: { id, userId: user.id },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentStatus: true,
        subtotalPaise: true,
        discountPaise: true,
        shippingPaise: true,
        taxPaise: true,
        totalPaise: true,
        shippingAddressSnapshot: true,
        createdAt: true,
        items: {
          select: {
            productName: true,
            sku: true,
            quantity: true,
            unitPricePaise: true,
            totalPricePaise: true,
            colorName: true,
            frameSize: true,
            imageUrl: true,
            lensPackageName: true,
            lensPricePaise: true,
            lensType: true,
          },
        },
        payment: { select: { method: true, status: true, amountPaise: true } },
        shipment: { select: { carrier: true, trackingCode: true, trackingUrl: true, shippedAt: true, deliveredAt: true } },
        returns: { select: { id: true, reason: true, status: true, createdAt: true } },
        statusHistory: { select: { status: true, note: true, createdAt: true }, orderBy: { createdAt: "asc" } },
      },
    });
    if (!order) return Response.json({ error: "Order was not found." }, { status: 404 });
    return Response.json({ order });
  } catch (error) {
    return apiErrorResponse(error, "loading a customer order");
  }
}
