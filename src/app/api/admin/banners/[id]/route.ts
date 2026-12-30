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
    if (!parsed.success) return Response.json({ error: "Banner update is invalid." }, { status: 400 });
    const banner = await getPrismaClient().banner.update({
      where: { id },
      data: {
        isActive: parsed.data.isActive,
        startsAt: parsed.data.isActive ? new Date() : null,
      },
      select: { id: true, title: true, isActive: true },
    });
    await logAdminAction(admin.id, "BANNER_STATUS_UPDATED", "Banner", id, parsed.data);
    return Response.json({ banner });
  } catch (error) {
    return apiErrorResponse(error, "updating a banner");
  }
}
