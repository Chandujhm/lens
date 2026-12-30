import { z } from "zod";
import { connection } from "next/server";
import { apiErrorResponse } from "@/lib/api-response";
import { toStoreProduct } from "@/lib/catalog-product";
import { getPrismaClient } from "@/lib/prisma";

const querySchema = z.object({
  category: z.string().optional(),
  q: z.string().trim().max(120).optional(),
  shape: z.array(z.string().max(40)).max(20).default([]),
  brand: z.array(z.string().max(80)).max(20).default([]),
  color: z.array(z.string().max(40)).max(20).default([]),
  frameType: z.array(z.enum(["FULL_RIM", "HALF_RIM", "RIMLESS"])).max(3).default([]),
  gender: z.array(z.string().max(20)).max(10).default([]),
  min: z.coerce.number().int().min(0).optional(),
  max: z.coerce.number().int().min(0).optional(),
  sort: z.enum(["featured", "newest", "price-low", "price-high", "rating"]).default("featured"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(36).default(12),
});

export async function GET(request: Request) {
  await connection();
  try {
    const url = new URL(request.url);
    const params = url.searchParams;
    const parsed = querySchema.safeParse({
      category: params.get("category") ?? undefined,
      q: params.get("q") ?? undefined,
      shape: params.getAll("shape"),
      brand: params.getAll("brand"),
      color: params.getAll("color"),
      frameType: params.getAll("frameType").map((value) => value.replaceAll(" ", "_").toUpperCase()),
      gender: params.getAll("gender"),
      min: params.get("min") ?? undefined,
      max: params.get("max") ?? undefined,
      sort: params.get("sort") ?? undefined,
      page: params.get("page") ?? undefined,
      pageSize: params.get("pageSize") ?? undefined,
    });
    if (!parsed.success) {
      return Response.json({ error: "One or more catalog filters are invalid." }, { status: 400 });
    }

    const filters = parsed.data;
    const db = getPrismaClient();
    const where = {
      isActive: true,
      ...(filters.category ? { category: { slug: filters.category, isActive: true } } : {}),
      ...(filters.q ? {
        OR: [
          { name: { contains: filters.q, mode: "insensitive" as const } },
          { description: { contains: filters.q, mode: "insensitive" as const } },
          { shape: { contains: filters.q, mode: "insensitive" as const } },
          { material: { contains: filters.q, mode: "insensitive" as const } },
          { brand: { name: { contains: filters.q, mode: "insensitive" as const } } },
        ],
      } : {}),
      ...(filters.shape.length ? { shape: { in: filters.shape } } : {}),
      ...(filters.brand.length ? { brand: { name: { in: filters.brand } } } : {}),
      ...(filters.color.length ? { variants: { some: { colorName: { in: filters.color } } } } : {}),
      ...(filters.frameType.length ? { frameType: { in: filters.frameType } } : {}),
      ...(filters.gender.length ? { gender: { in: filters.gender } } : {}),
      ...(filters.min !== undefined || filters.max !== undefined ? {
        pricePaise: {
          ...(filters.min !== undefined ? { gte: filters.min * 100 } : {}),
          ...(filters.max !== undefined ? { lte: filters.max * 100 } : {}),
        },
      } : {}),
    };
    const orderBy = filters.sort === "price-low"
      ? [{ pricePaise: "asc" as const }]
      : filters.sort === "price-high"
        ? [{ pricePaise: "desc" as const }]
        : filters.sort === "rating"
          ? [{ rating: "desc" as const }, { reviewCount: "desc" as const }]
          : filters.sort === "newest"
            ? [{ isNew: "desc" as const }, { createdAt: "desc" as const }]
            : [{ isBestseller: "desc" as const }, { isNew: "desc" as const }, { createdAt: "desc" as const }];

    const [total, records] = await db.$transaction([
      db.product.count({ where }),
      db.product.findMany({
        where,
        include: {
          brand: true,
          category: true,
          variants: { include: { inventory: true } },
          images: { orderBy: { sortOrder: "asc" } },
        },
        orderBy,
        skip: (filters.page - 1) * filters.pageSize,
        take: filters.pageSize,
      }),
    ]);

    return Response.json({
      source: "postgres",
      total,
      page: filters.page,
      pageSize: filters.pageSize,
      products: records.map(toStoreProduct),
    });
  } catch (error) {
    return apiErrorResponse(error, "loading catalog products");
  }
}
