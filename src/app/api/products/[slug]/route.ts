import { connection } from "next/server";
import { apiErrorResponse } from "@/lib/api-response";
import { getPrismaClient } from "@/lib/prisma";
import { toStoreProduct } from "@/lib/catalog-product";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  await connection();
  try {
    const { slug } = await context.params;
    const product = await getPrismaClient().product.findFirst({
      where: { slug, isActive: true },
      include: {
        brand: true,
        category: true,
        variants: { include: { inventory: true } },
        images: { orderBy: { sortOrder: "asc" } },
      },
    });
    if (!product) return Response.json({ error: "That product could not be found." }, { status: 404 });
    return Response.json({ product: toStoreProduct(product) });
  } catch (error) {
    return apiErrorResponse(error, "loading a product");
  }
}
