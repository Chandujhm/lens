import { z } from "zod";
import { apiErrorResponse, readJson } from "@/lib/api-response";
import { authorizeAdminMutation, logAdminAction } from "@/lib/admin";
import { getPrismaClient } from "@/lib/prisma";

const orderUpdateSchema = z.object({
  status: z.enum(["CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "RETURN_REQUESTED"]),
  carrier: z.string().trim().max(80).optional(),
  trackingCode: z.string().trim().max(100).optional(),
  trackingUrl: z.url().optional(),
});

const allowedTransitions: Record<string, readonly string[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: ["RETURN_REQUESTED"],
};

class OrderTransitionError extends Error {}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await authorizeAdminMutation(request);
    const { id } = await context.params;
    const parsed = orderUpdateSchema.safeParse(await readJson(request));
    if (!parsed.success) return Response.json({ error: "Order status or tracking details are invalid." }, { status: 400 });

    const input = parsed.data;
    const db = getPrismaClient();
    const order = await db.$transaction(async (transaction) => {
      const current = await transaction.order.findUnique({
        where: { id },
        include: { items: { select: { variantId: true, quantity: true } } },
      });
      if (!current) return null;
      if (!allowedTransitions[current.status]?.includes(input.status)) {
        throw new OrderTransitionError(`This order cannot move from ${current.status} to ${input.status}.`);
      }

      const transitioned = await transaction.order.updateMany({
        where: { id, status: current.status },
        data: { status: input.status },
      });
      if (transitioned.count !== 1) {
        throw new OrderTransitionError("The order changed while you were updating it. Refresh and try again.");
      }

      if (input.status === "CANCELLED") {
        for (const item of current.items) {
          if (!item.variantId) continue;
          await transaction.inventory.updateMany({
            where: { variantId: item.variantId, reserved: { gte: item.quantity } },
            data: { reserved: { decrement: item.quantity }, available: { increment: item.quantity } },
          });
        }
      }

      if (input.status === "SHIPPED" || input.status === "DELIVERED") {
        await transaction.shipment.upsert({
          where: { orderId: id },
          update: {
            carrier: input.carrier,
            trackingCode: input.trackingCode,
            trackingUrl: input.trackingUrl,
            ...(input.status === "SHIPPED" ? { shippedAt: new Date() } : { deliveredAt: new Date() }),
          },
          create: {
            orderId: id,
            carrier: input.carrier,
            trackingCode: input.trackingCode,
            trackingUrl: input.trackingUrl,
            ...(input.status === "SHIPPED" ? { shippedAt: new Date() } : { deliveredAt: new Date() }),
          },
        });
      }
      const updated = await transaction.order.findUnique({
        where: { id },
        select: { id: true, orderNumber: true, status: true, paymentStatus: true },
      });
      await transaction.orderStatusHistory.create({
        data: { orderId: id, status: input.status, changedByUserId: admin.id },
      });
      return updated;
    });

    if (!order) return Response.json({ error: "Order was not found." }, { status: 404 });
    await logAdminAction(admin.id, "ORDER_STATUS_UPDATED", "Order", id, { status: input.status });
    return Response.json({ order });
  } catch (error) {
    if (error instanceof OrderTransitionError) return Response.json({ error: error.message }, { status: 409 });
    return apiErrorResponse(error, "updating an order");
  }
}
