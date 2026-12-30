import { z } from "zod";
import { connection } from "next/server";
import { categories } from "@/data/catalog";
import { apiErrorResponse, readJson } from "@/lib/api-response";
import { authorizeAdminMutation, logAdminAction } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

const productSchema = z.object({
  sku: z.string().trim().min(2).max(64),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(2000),
  categorySlug: z.string().min(1),
  brandName: z.string().trim().min(2).max(80),
  brandSlug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),
  shape: z.string().trim().min(2).max(50),
  material: z.string().trim().min(2).max(80),
  gender: z.string().trim().min(2).max(30),
  frameType: z.enum(["FULL_RIM", "HALF_RIM", "RIMLESS", "NOT_APPLICABLE"]),
  pricePaise: z.number().int().positive(),
  compareAtPaise: z.number().int().positive(),
  stock: z.number().int().min(0).max(100000),
  imageUrls: z.array(z.url()).min(1).max(8),
  colors: z.array(z.object({
    name: z.string().trim().min(2).max(40),
    hex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  })).min(1).max(8),
  isTryOnReady: z.boolean().default(false),
  modelUrl: z.string().url().optional().or(z.literal("")),
  calibration: z.record(z.string(), z.json()).optional(),
}).refine((value) => value.compareAtPaise >= value.pricePaise, {
  message: "Compare-at price must be greater than or equal to the selling price.",
  path: ["compareAtPaise"],
});

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    const records = await getPrismaClient().product.findMany({
      include: { brand: true, category: true, variants: { include: { inventory: true } }, model: true },
      orderBy: { updatedAt: "desc" },
    });
    return Response.json({ products: records });
  } catch (error) {
    return apiErrorResponse(error, "loading admin products");
  }
}

export async function POST(request: Request) {
  try {
    const admin = await authorizeAdminMutation(request);
    const parsed = productSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return Response.json({ error: "Product details are invalid.", details: parsed.error.issues.map((issue) => issue.message) }, { status: 400 });
    }

    const input = parsed.data;
    const category = categories.find((item) => item.slug === input.categorySlug);
    if (!category) return Response.json({ error: "Choose an existing Siri product category." }, { status: 400 });

    const db = getPrismaClient();
    const savedBrand = await db.brand.upsert({
      where: { slug: input.brandSlug },
      update: { name: input.brandName },
      create: { slug: input.brandSlug, name: input.brandName },
    });
    const savedCategory = await db.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, isActive: true },
      create: { slug: category.slug, name: category.name },
    });

      if (input.isTryOnReady && !input.modelUrl) {
        return Response.json({ error: "Add a GLB model URL before enabling virtual try-on." }, { status: 400 });
      }

      const product = await db.product.create({
      data: {
        sku: input.sku,
        slug: input.slug,
        name: input.name,
        description: input.description,
        type: category.productType,
        frameType: input.frameType,
        shape: input.shape,
        material: input.material,
        gender: input.gender,
        pricePaise: input.pricePaise,
        compareAtPaise: input.compareAtPaise,
        isTryOnReady: input.isTryOnReady,
        brandId: savedBrand.id,
        categoryId: savedCategory.id,
        variants: {
          create: input.colors.map((color, index) => ({
            sku: `${input.sku}-${index + 1}`,
            colorName: color.name,
            colorHex: color.hex,
            size: "Medium",
            inventory: { create: { available: input.stock } },
          })),
        },
        images: {
          create: input.imageUrls.map((url, index) => ({
            url,
            alt: `${input.name} eyewear - view ${index + 1}`,
            sortOrder: index,
            isPrimary: index === 0,
          })),
        },
        ...(input.modelUrl ? {
          model: {
            create: {
              modelUrl: input.modelUrl,
              calibration: input.calibration ?? {},
            },
          },
        } : {}),
      },
      select: { id: true, sku: true, slug: true, name: true },
    });

    await logAdminAction(admin.id, "PRODUCT_CREATED", "Product", product.id, { sku: product.sku });
    return Response.json({ product }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "creating a product");
  }
}
