import { z } from "zod";
import { connection } from "next/server";
import { apiErrorResponse, readJson } from "@/lib/api-response";
import { authorizeAdminMutation, logAdminAction } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

const couponSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,32}$/),
  description: z.string().trim().min(5).max(200),
  discountType: z.enum(["PERCENT", "FIXED", "BOGO"]),
  value: z.number().int().min(0).max(10000000),
  expiresAt: z.iso.datetime().optional(),
  usageLimit: z.number().int().positive().max(1000000).optional(),
}).refine((value) => value.discountType !== "PERCENT" || value.value <= 100, {
  message: "Percent discounts must be 100 or less.",
  path: ["value"],
});

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    const coupons = await getPrismaClient().coupon.findMany({ orderBy: { createdAt: "desc" } });
    return Response.json({ coupons });
  } catch (error) {
    return apiErrorResponse(error, "loading coupons");
  }
}

export async function POST(request: Request) {
  try {
    const admin = await authorizeAdminMutation(request);
    const parsed = couponSchema.safeParse(await readJson(request));
    if (!parsed.success) return Response.json({ error: "Coupon details are invalid." }, { status: 400 });
    const input = parsed.data;
    const coupon = await getPrismaClient().coupon.create({
      data: {
        ...input,
        startsAt: new Date(),
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        isActive: true,
      },
    });
    await logAdminAction(admin.id, "COUPON_CREATED", "Coupon", coupon.id, { code: coupon.code });
    return Response.json({ coupon }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "creating a coupon");
  }
}
