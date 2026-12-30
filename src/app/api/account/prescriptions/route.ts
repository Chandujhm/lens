import { connection } from "next/server";
import { apiErrorResponse } from "@/lib/api-response";
import { requireUser } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

export async function GET() {
  await connection();
  try {
    const user = await requireUser();
    const prescriptions = await getPrismaClient().prescription.findMany({
      where: { userId: user.id },
      select: { id: true, status: true, createdAt: true, updatedAt: true },
      orderBy: { createdAt: "desc" },
    });
    return Response.json({ prescriptions });
  } catch (error) {
    return apiErrorResponse(error, "loading saved prescriptions");
  }
}
