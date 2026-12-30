import { apiErrorResponse } from "@/lib/api-response";
import { destroySession, isSameOriginMutation } from "@/lib/auth";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return Response.json({ error: "This request was not accepted." }, { status: 403 });
  }

  try {
    await destroySession();
    return Response.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error, "signing out");
  }
}
