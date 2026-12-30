import { z } from "zod";
import { connection } from "next/server";
import { apiErrorResponse, readJson } from "@/lib/api-response";
import { isSameOriginMutation, requireUser } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

const addressSchema = z.object({
  label: z.string().trim().min(2).max(40),
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^\+?[1-9]\d{9,14}$/),
  line1: z.string().trim().min(4).max(160),
  line2: z.string().trim().max(160).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().regex(/^[1-9]\d{5}$/),
  isDefault: z.boolean().default(false),
});

export async function GET() {
  await connection();
  try {
    const user = await requireUser();
    const addresses = await getPrismaClient().address.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    });
    return Response.json({ addresses });
  } catch (error) {
    return apiErrorResponse(error, "loading saved addresses");
  }
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "This request was not accepted." }, { status: 403 });
  try {
    const user = await requireUser();
    const parsed = addressSchema.safeParse(await readJson(request));
    if (!parsed.success) return Response.json({ error: "Enter a valid Indian delivery address." }, { status: 400 });
    const db = getPrismaClient();
    const existingCount = await db.address.count({ where: { userId: user.id } });
    const input = parsed.data;
    const address = await db.$transaction(async (transaction) => {
      if (input.isDefault || existingCount === 0) {
        await transaction.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
      }
      return transaction.address.create({
        data: { ...input, userId: user.id, isDefault: input.isDefault || existingCount === 0 },
      });
    });
    return Response.json({ address }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "saving an address");
  }
}
