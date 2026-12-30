import "server-only";

import { AuthError, isSameOriginMutation, requireAdmin } from "@/lib/auth";
import { getPrismaClient } from "@/lib/prisma";

export async function authorizeAdminMutation(request: Request) {
  if (!isSameOriginMutation(request)) {
    throw new AuthError("This request was not accepted.", 403);
  }
  return requireAdmin();
}

export async function logAdminAction(userId: string, action: string, entityType: string, entityId?: string, details?: object) {
  await getPrismaClient().adminActivityLog.create({
    data: {
      userId,
      action,
      entityType,
      entityId,
      details: details ? JSON.parse(JSON.stringify(details)) : undefined,
    },
  });
}
