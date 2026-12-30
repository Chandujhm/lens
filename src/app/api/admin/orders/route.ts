import { connection } from "next/server";
import { apiErrorResponse } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    const orders = await getPrismaClient().order.findMany({
      take: 100,
      orderBy: { createdAt: "desc" },
      include: {
        shipment: true,
        payment: { select: { method: true, status: true, amountPaise: true } },
        items: { select: { productName: true, sku: true, quantity: true, totalPricePaise: true, colorName: true, frameSize: true, lensPackageName: true } },
        user: { select: { name: true, email: true } },
      },
    });
    return Response.json({ orders });
  } catch (error) {
    return apiErrorResponse(error, "loading admin orders");
  }
}
