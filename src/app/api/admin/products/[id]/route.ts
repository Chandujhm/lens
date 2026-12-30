import { z } from "zod";
import { apiErrorResponse, readJson } from "@/lib/api-response";
import { authorizeAdminMutation, logAdminAction } from "@/lib/admin";
import { getPrismaClient } from "@/lib/prisma";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  pricePaise: z.number().int().positive().optional(),
  compareAtPaise: z.number().int().positive().optional(),
  inventory: z.object({
    variantId: z.string().min(1),
    available: z.number().int().min(0).max(100000),
  }).optional(),
  isActive: z.boolean().optional(),
  isTryOnReady: z.boolean().optional(),
  modelUrl: z.string().url().optional().or(z.literal("")),
  calibration: z.record(z.string(), z.json()).optional(),
}).refine((value) => Object.keys(value).length > 0, "Provide at least one product field to update.");

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await authorizeAdminMutation(request);
    const { id } = await context.params;
    const parsed = updateSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return Response.json({ error: "Product update is invalid.", details: parsed.error.issues.map((issue) => issue.message) }, { status: 400 });
    }

    const db = getPrismaClient();
    const current = await db.product.findUnique({
      where: { id },
      select: { id: true, pricePaise: true, compareAtPaise: true },
    });
    if (!current) return Response.json({ error: "Product was not found." }, { status: 404 });

    const { inventory, modelUrl, calibration, ...fields } = parsed.data;
    if (inventory) {
      const variant = await db.productVariant.findFirst({
        where: { id: inventory.variantId, productId: id },
        select: { inventory: { select: { id: true } } },
      });
      if (!variant?.inventory) {
        return Response.json({ error: "That variant has no inventory record for this product." }, { status: 404 });
      }
    }
    if (fields.pricePaise !== undefined && fields.compareAtPaise === undefined) {
      fields.compareAtPaise = Math.max(fields.pricePaise, current.compareAtPaise);
    }
    const updated = await db.$transaction(async (transaction) => {
      const product = await transaction.product.update({
        where: { id },
        data: fields,
        select: { id: true, sku: true, slug: true, name: true, isActive: true },
      });
      if (inventory) {
        await transaction.inventory.update({
          where: { variantId: inventory.variantId },
          data: { available: inventory.available },
        });
      }
      if (modelUrl) {
        await transaction.product3DModel.upsert({
          where: { productId: id },
          update: { modelUrl, calibration: calibration ?? {} },
          create: { productId: id, modelUrl, calibration: calibration ?? {} },
        });
      }
      if (modelUrl === "") {
        await transaction.product3DModel.deleteMany({ where: { productId: id } });
      }
      return product;
    });

    await logAdminAction(admin.id, "PRODUCT_UPDATED", "Product", id, { fields: Object.keys(parsed.data) });
    return Response.json({ product: updated });
  } catch (error) {
    return apiErrorResponse(error, "updating a product");
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const admin = await authorizeAdminMutation(request);
    const { id } = await context.params;
    const product = await getPrismaClient().product.update({
      where: { id },
      data: { isActive: false },
      select: { id: true, name: true },
    });
    await logAdminAction(admin.id, "PRODUCT_ARCHIVED", "Product", id);
    return Response.json({ product });
  } catch (error) {
    return apiErrorResponse(error, "archiving a product");
  }
}
