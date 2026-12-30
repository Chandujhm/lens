import { z } from "zod";
import { apiErrorResponse, readJson } from "@/lib/api-response";
import { authorizeAdminMutation, logAdminAction } from "@/lib/admin";
import { getPrismaClient } from "@/lib/prisma";

const updateSchema = z.object({ isActive: z.boolean() });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await authorizeAdminMutation(request);
    const { id } = await context.params;
    const parsed = updateSchema.safeParse(await readJson(request));
    if (!parsed.success) return Response.json({ error: "Coupon update is invalid." }, { status: 400 });
    const coupon = await getPrismaClient().coupon.update({
      where: { id },
      data: parsed.data,
      select: { id: true, code: true, isActive: true },
    });
    await logAdminAction(admin.id, "COUPON_STATUS_UPDATED", "Coupon", id, parsed.data);
    return Response.json({ coupon });
  } catch (error) {
    return apiErrorResponse(error, "updating a coupon");
  }
}
