import { z } from "zod";
import { apiErrorResponse, readJson } from "@/lib/api-response";
import { isSameOriginMutation, requireUser } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

const returnSchema = z.object({ reason: z.string().trim().min(10).max(500) });
const returnWindowMs = 14 * 24 * 60 * 60 * 1000;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "This request was not accepted." }, { status: 403 });
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const parsed = returnSchema.safeParse(await readJson(request));
    if (!parsed.success) return Response.json({ error: "Describe the return reason in 10 to 500 characters." }, { status: 400 });
    const db = getPrismaClient();
    const outcome = await db.$transaction(async (transaction) => {
      const order = await transaction.order.findFirst({
        where: { id, userId: user.id },
        select: { id: true, status: true, createdAt: true, shipment: { select: { deliveredAt: true } } },
      });
      if (!order) return { error: "Order was not found.", status: 404 as const };
      const deliveredAt = order.shipment?.deliveredAt ?? order.createdAt;
      if (order.status !== "DELIVERED" || Date.now() - deliveredAt.getTime() > returnWindowMs) {
        return { error: "Returns are available for delivered orders within 14 days of delivery.", status: 400 as const };
      }
      const existing = await transaction.returnRequest.findFirst({
        where: { orderId: id, status: { in: ["REQUESTED", "APPROVED"] } },
        select: { id: true },
      });
      if (existing) return { error: "A return request is already open for this order.", status: 409 as const };

      const changed = await transaction.order.updateMany({
        where: { id, userId: user.id, status: "DELIVERED" },
        data: { status: "RETURN_REQUESTED" },
      });
      if (changed.count !== 1) return { error: "The order status changed; refresh and try again.", status: 409 as const };

      const returnRequest = await transaction.returnRequest.create({
        data: { orderId: id, reason: parsed.data.reason },
        select: { id: true, reason: true, status: true, createdAt: true },
      });
      await transaction.orderStatusHistory.create({
        data: { orderId: id, status: "RETURN_REQUESTED", changedByUserId: user.id, note: "Customer requested a return." },
      });
      return { returnRequest };
    });
    if ("error" in outcome) return Response.json({ error: outcome.error }, { status: outcome.status });
    return Response.json({ returnRequest: outcome.returnRequest }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "starting an order return");
  }
}
