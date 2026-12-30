import { apiErrorResponse } from "@/lib/api-response";
import { isSameOriginMutation, requireUser } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "This request was not accepted." }, { status: 403 });

  try {
    const user = await requireUser();
    const { id } = await context.params;
    const db = getPrismaClient();
    const result = await db.$transaction(async (transaction) => {
      const order = await transaction.order.findFirst({
        where: { id, userId: user.id },
        include: { items: { select: { variantId: true, quantity: true } } },
      });
      if (!order) return { error: "Order was not found.", status: 404 as const };
      if (order.status === "CANCELLED") return { order, reused: true };
      if (!["PENDING", "CONFIRMED"].includes(order.status)) {
        return { error: "This order can no longer be cancelled online.", status: 409 as const };
      }

      const transitioned = await transaction.order.updateMany({
        where: { id, userId: user.id, status: order.status },
        data: { status: "CANCELLED" },
      });
      if (transitioned.count !== 1) {
        const latest = await transaction.order.findFirst({
          where: { id, userId: user.id },
          select: { id: true, orderNumber: true, status: true, paymentStatus: true },
        });
        if (latest?.status === "CANCELLED") return { order: latest, reused: true };
        return { error: "The order changed while you were cancelling it. Refresh and try again.", status: 409 as const };
      }

      const updated = await transaction.order.findUnique({
        where: { id },
        select: { id: true, orderNumber: true, status: true, paymentStatus: true },
      });
      for (const item of order.items) {
        if (!item.variantId) continue;
        await transaction.inventory.updateMany({
          where: { variantId: item.variantId, reserved: { gte: item.quantity } },
          data: { reserved: { decrement: item.quantity }, available: { increment: item.quantity } },
        });
      }
      await transaction.orderStatusHistory.create({
        data: { orderId: id, status: "CANCELLED", changedByUserId: user.id, note: "Cancelled by customer." },
      });
      return { order: updated, reused: false };
    });
    if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
    return Response.json({ order: result.order, reused: result.reused });
  } catch (error) {
    return apiErrorResponse(error, "cancelling a customer order");
  }
}
