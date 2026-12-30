import { z } from "zod";
import { apiErrorResponse, readJson } from "@/lib/api-response";
import { isSameOriginMutation, requireUser } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

const addressUpdateSchema = z.object({
  label: z.string().trim().min(2).max(40).optional(),
  fullName: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().regex(/^\+?[1-9]\d{9,14}$/).optional(),
  line1: z.string().trim().min(4).max(160).optional(),
  line2: z.string().trim().max(160).nullable().optional(),
  city: z.string().trim().min(2).max(80).optional(),
  state: z.string().trim().min(2).max(80).optional(),
  postalCode: z.string().regex(/^[1-9]\d{5}$/).optional(),
  isDefault: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, "Provide at least one address field to update.");

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "This request was not accepted." }, { status: 403 });
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const parsed = addressUpdateSchema.safeParse(await readJson(request));
    if (!parsed.success) return Response.json({ error: "Address update details are invalid." }, { status: 400 });
    const db = getPrismaClient();
    const ownedAddress = await db.address.findFirst({ where: { id, userId: user.id }, select: { id: true } });
    if (!ownedAddress) return Response.json({ error: "Address was not found." }, { status: 404 });
    const address = await db.$transaction(async (transaction) => {
      if (parsed.data.isDefault) {
        await transaction.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
      }
      return transaction.address.update({ where: { id }, data: parsed.data });
    });
    return Response.json({ address });
  } catch (error) {
    return apiErrorResponse(error, "updating a saved address");
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isSameOriginMutation(request)) return Response.json({ error: "This request was not accepted." }, { status: 403 });
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const db = getPrismaClient();
    const address = await db.address.findFirst({
      where: { id, userId: user.id },
      select: { id: true, isDefault: true },
    });
    if (!address) return Response.json({ error: "Address was not found." }, { status: 404 });
    await db.$transaction(async (transaction) => {
      await transaction.address.delete({ where: { id } });
      if (address.isDefault) {
        const nextDefault = await transaction.address.findFirst({
          where: { userId: user.id },
          orderBy: { createdAt: "asc" },
          select: { id: true },
        });
        if (nextDefault) {
          await transaction.address.update({ where: { id: nextDefault.id }, data: { isDefault: true } });
        }
      }
    });
    return Response.json({ success: true });
  } catch (error) {
    return apiErrorResponse(error, "deleting a saved address");
  }
}
