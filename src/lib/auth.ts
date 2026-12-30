import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getPrismaClient } from "@/lib/prisma";

const cookieName = "siri_session";
const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const throttleWindowMs = 15 * 60 * 1000;
const maxLoginAttempts = 8;

export type SafeUser = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  role: string;
};

export class AuthError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "AuthError";
  }
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + sessionLifetimeMs);
  const db = getPrismaClient();

  await db.authSession.create({
    data: { sessionToken: hashToken(token), userId, expires },
  });

  const cookieStore = await cookies();
  cookieStore.set(cookieName, token, {
    expires,
    httpOnly: true,
    path: "/",
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
}

export async function getCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName)?.value;
  if (!token) return null;

  const db = getPrismaClient();
  const session = await db.authSession.findUnique({
    where: { sessionToken: hashToken(token) },
    select: {
      expires: true,
      user: {
        select: { id: true, name: true, email: true, phone: true, role: true },
      },
    },
  });

  if (!session || session.expires <= new Date()) {
    if (session) {
      await db.authSession.deleteMany({ where: { sessionToken: hashToken(token) } });
    }
    cookieStore.delete(cookieName);
    return null;
  }

  return { user: session.user, expires: session.expires };
}

export async function requireUser() {
  const session = await getCurrentSession();
  if (!session) throw new AuthError("Sign in to continue.", 401);
  return session.user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") throw new AuthError("Administrator access is required.", 403);
  return user;
}

export async function destroySession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName)?.value;
  cookieStore.delete(cookieName);
  if (!token) return;

  await getPrismaClient().authSession.deleteMany({
    where: { sessionToken: hashToken(token) },
  });
}

export async function checkLoginThrottle(email: string) {
  const db = getPrismaClient();
  const key = createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
  const now = new Date();
  const current = await db.authThrottle.findUnique({ where: { key } });

  if (current?.blockedUntil && current.blockedUntil > now) {
    throw new AuthError("Too many sign-in attempts. Try again in 15 minutes.", 429);
  }

  if (!current || now.getTime() - current.windowStartedAt.getTime() >= throttleWindowMs) {
    await db.authThrottle.upsert({
      where: { key },
      create: { key, attempts: 1, windowStartedAt: now },
      update: { attempts: 1, windowStartedAt: now, blockedUntil: null },
    });
    return;
  }

  const updated = await db.authThrottle.update({
    where: { key },
    data: { attempts: { increment: 1 } },
  });

  if (updated.attempts >= maxLoginAttempts) {
    await db.authThrottle.update({
      where: { key },
      data: { blockedUntil: new Date(now.getTime() + throttleWindowMs) },
    });
    throw new AuthError("Too many sign-in attempts. Try again in 15 minutes.", 429);
  }
}

export async function clearLoginThrottle(email: string) {
  const key = createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
  await getPrismaClient().authThrottle.deleteMany({ where: { key } });
}

export function isSameOriginMutation(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;

  try {
    const originUrl = new URL(origin);
    const requestUrl = new URL(request.url);
    const fetchSite = request.headers.get("sec-fetch-site");
    return originUrl.host === host
      && originUrl.protocol === requestUrl.protocol
      && fetchSite !== "cross-site";
  } catch (error) {
    if (error instanceof TypeError) return false;
    throw error;
  }
}
