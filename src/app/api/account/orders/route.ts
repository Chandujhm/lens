import { connection } from "next/server";
import { apiErrorResponse } from "@/lib/api-response";
import { requireUser } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

export async function GET() {
  await connection();
  try {
    const user = await requireUser();
    const orders = await getPrismaClient().order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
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
        createdAt: true,
        items: { select: { productName: true, sku: true, quantity: true, totalPricePaise: true, unitPricePaise: true, colorName: true, frameSize: true, imageUrl: true, lensPackageName: true, lensPricePaise: true } },
        payment: { select: { method: true, status: true, amountPaise: true } },
        shipment: { select: { carrier: true, trackingCode: true, trackingUrl: true, shippedAt: true, deliveredAt: true } },
        returns: { select: { id: true, reason: true, status: true, createdAt: true } },
        statusHistory: { select: { status: true, note: true, createdAt: true }, orderBy: { createdAt: "asc" } },
      },
    });
    return Response.json({ orders });
  } catch (error) {
    return apiErrorResponse(error, "loading customer orders");
  }
}
