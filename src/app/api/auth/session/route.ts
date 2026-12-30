import { connection } from "next/server";
import { apiErrorResponse } from "@/lib/api-response";
import { getCurrentSession } from "@/lib/auth";

export async function GET() {
  await connection();
  try {
    return Response.json({ session: await getCurrentSession() });
  } catch (error) {
    return apiErrorResponse(error, "reading the account session");
  }
}
