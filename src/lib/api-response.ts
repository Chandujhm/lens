import { AuthError } from "@/lib/auth";
import { DatabaseConfigurationError } from "@/lib/prisma";

function errorDetails(error: unknown, depth = 0): { code: string | null; name: string | null } {
  if (!error || typeof error !== "object" || depth > 3) return { code: null, name: null };
  const code = "code" in error && typeof error.code === "string" ? error.code : null;
  const name = "name" in error && typeof error.name === "string" ? error.name : null;
  if (code || !("cause" in error)) return { code, name };
  const nested = errorDetails(error.cause, depth + 1);
  return { code: nested.code, name: name ?? nested.name };
}

export function apiErrorResponse(error: unknown, operation: string) {
  if (error instanceof AuthError) {
    return Response.json({ error: error.message }, { status: error.status });
  }

  const { code, name } = errorDetails(error);
  if (code === "P1000" || code === "28P01" || code === "28000") {
    console.error(`Database authentication failed while ${operation}.`, { code, errorName: name });
    return Response.json(
      { error: "PostgreSQL rejected the configured database account. Verify that the role exists and DATABASE_URL has its current password." },
      { status: 503 },
    );
  }
  if (code === "P1001") {
    console.error(`Database server unreachable while ${operation}.`, { code, errorName: name });
    return Response.json(
      { error: "The PostgreSQL server could not be reached. Check the configured host, port, and service status." },
      { status: 503 },
    );
  }
  if (code === "P1002") {
    console.error(`Database connection timed out while ${operation}.`, { code, errorName: name });
    return Response.json(
      { error: "The PostgreSQL connection timed out. Check the server and network, then try again." },
      { status: 503 },
    );
  }
  if (error instanceof DatabaseConfigurationError || name === "PrismaClientInitializationError" || code === "P1010") {
    console.error(`Database unavailable while ${operation}.`, { code, errorName: name });
    return Response.json(
      { error: "The store database is unavailable. Check DATABASE_URL, start PostgreSQL, and apply migrations." },
      { status: 503 },
    );
  }
  if (code === "P2002") {
    return Response.json({ error: "That email, phone, or record is already in use." }, { status: 409 });
  }
  if (code === "P2025") {
    return Response.json({ error: "The requested record was not found." }, { status: 404 });
  }

  console.error(`Request failed while ${operation}.`, {
    code,
    errorName: error instanceof Error ? error.name : "UnknownError",
  });
  return Response.json({ error: "The request could not be completed." }, { status: 500 });
}

export async function readJson(request: Request) {
  try {
    return await request.json() as unknown;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}
