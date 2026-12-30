import { connection } from "next/server";
import { apiErrorResponse } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    const db = getPrismaClient();
    const [products, activeProducts, orders, openOrders, coupons, banners, lowStock, recentOrders] = await db.$transaction([
      db.product.count(),
      db.product.count({ where: { isActive: true } }),
      db.order.count(),
      db.order.count({ where: { status: { in: ["PENDING", "CONFIRMED", "PROCESSING"] } } }),
      db.coupon.count({ where: { isActive: true } }),
      db.banner.count({ where: { isActive: true } }),
      db.inventory.count({ where: { available: { lte: 5 } } }),
      db.order.findMany({
        take: 8,
        orderBy: { createdAt: "desc" },
        select: { id: true, orderNumber: true, status: true, totalPaise: true, createdAt: true },
      }),
    ]);

    return Response.json({
      counts: { products, activeProducts, orders, openOrders, coupons, banners, lowStock },
      recentOrders,
    });
  } catch (error) {
    return apiErrorResponse(error, "loading the admin overview");
  }
}
