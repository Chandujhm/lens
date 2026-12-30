import { z } from "zod";
import { connection } from "next/server";
import { apiErrorResponse, readJson } from "@/lib/api-response";
import { authorizeAdminMutation, logAdminAction } from "@/lib/admin";
import { requireAdmin } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

const bannerSchema = z.object({
  title: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().min(2).max(240),
  imageUrl: z.string().url(),
  mobileImageUrl: z.string().url().optional().or(z.literal("")),
  videoUrl: z.string().url().optional().or(z.literal("")),
  targetUrl: z.string().trim().refine((value) => value.startsWith("/") || z.url().safeParse(value).success),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  isActive: z.boolean().default(false),
});

export async function GET() {
  await connection();
  try {
    await requireAdmin();
    const banners = await getPrismaClient().banner.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] });
    return Response.json({ banners });
  } catch (error) {
    return apiErrorResponse(error, "loading banners");
  }
}

export async function POST(request: Request) {
  try {
    const admin = await authorizeAdminMutation(request);
    const parsed = bannerSchema.safeParse(await readJson(request));
    if (!parsed.success) return Response.json({ error: "Banner details are invalid." }, { status: 400 });
    const input = parsed.data;
    const banner = await getPrismaClient().banner.create({
      data: {
        ...input,
        mobileImageUrl: input.mobileImageUrl || null,
        videoUrl: input.videoUrl || null,
        startsAt: input.isActive ? new Date() : null,
      },
    });
    await logAdminAction(admin.id, "BANNER_CREATED", "Banner", banner.id);
    return Response.json({ banner }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "creating a banner");
  }
}
