import { z } from "zod";
import { apiErrorResponse, readJson } from "@/lib/api-response";
import { createSession, isSameOriginMutation } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";

const registrationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().trim().toLowerCase().max(254),
  phone: z.string().trim().regex(/^\+?[1-9]\d{9,14}$/).optional().or(z.literal("")),
  password: z.string().min(12).max(128),
});

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return Response.json({ error: "This request was not accepted." }, { status: 403 });
  }

  try {
    const parsed = registrationSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      return Response.json({ error: "Enter a name, valid email, optional phone, and a password of at least 12 characters." }, { status: 400 });
    }

    const { name, email, phone, password } = parsed.data;
    const db = getPrismaClient();
    const user = await db.user.create({
      data: {
        name,
        email,
        phone: phone || null,
        passwordHash: await hashPassword(password),
      },
      select: { id: true, name: true, email: true, phone: true, role: true },
    });

    await createSession(user.id);
    return Response.json({ user }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "creating an account");
  }
}
