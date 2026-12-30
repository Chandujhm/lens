import { connection } from "next/server";
import { apiErrorResponse } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    const actions = await getPrismaClient().adminActivityLog.findMany({
      take: 100,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true, email: true } } },
    });
    return Response.json({ actions });
  } catch (error) {
    return apiErrorResponse(error, "loading the admin activity log");
  }
}
