import { z } from "zod";
import { apiErrorResponse, readJson } from "@/lib/api-response";
import { checkLoginThrottle, clearLoginThrottle, createSession, isSameOriginMutation } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";

const loginSchema = z.object({
  email: z.email().trim().toLowerCase().max(254),
  password: z.string().min(1).max(128),
  adminOnly: z.boolean().default(false),
});

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return Response.json({ error: "This request was not accepted." }, { status: 403 });
  }

  try {
    const parsed = loginSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return Response.json({ error: "Enter a valid email address and password." }, { status: 400 });
    }

    const { email, password, adminOnly } = parsed.data;
    await checkLoginThrottle(email);

    const db = getPrismaClient();
    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, phone: true, role: true, passwordHash: true },
    });

    const valid = user?.passwordHash ? await verifyPassword(password, user.passwordHash) : false;
    if (!valid || !user) {
      return Response.json({ error: "Email or password is incorrect." }, { status: 401 });
    }

    await clearLoginThrottle(email);
    if (adminOnly && user.role !== "ADMIN") {
      return Response.json({ error: "This account does not have administrator access." }, { status: 403 });
    }
    await createSession(user.id);
    return Response.json({
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role },
    });
  } catch (error) {
    return apiErrorResponse(error, "signing in");
  }
}
