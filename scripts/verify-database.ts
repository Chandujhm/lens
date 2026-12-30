import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

function report(name: string, passed: boolean, detail: string) {
  console.log(`${passed ? "PASS" : "FAIL"} ${name} - ${detail}`);
}

async function main() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    report("Database verification", false, "DATABASE_URL is not configured");
    process.exitCode = 1;
    return;
  }

  const pool = new Pool({ connectionString, connectionTimeoutMillis: 5_000 });
  let failed = false;
  try {
    const identity = await pool.query<{ database: string; role: string; superuser: boolean }>(
      `SELECT current_database() AS database,
              current_user AS role,
              (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS superuser`,
    );
    const session = identity.rows[0];
    report("App database identity", session?.database === "siri_glasses" && session?.role === "siri_glasses_user", `${session?.database ?? "unknown"} / ${session?.role ?? "unknown"}`);
    report("Application role privilege", session?.superuser === false, "Application connection is not a PostgreSQL superuser");
    if (session?.database !== "siri_glasses" || session?.role !== "siri_glasses_user" || session?.superuser !== false) failed = true;

    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (!adminEmail) {
      report("Administrator account", false, "ADMIN_EMAIL is not configured");
      failed = true;
    } else {
      const admin = await pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM "User"
         WHERE lower(email) = lower($1) AND role = 'ADMIN' AND "passwordHash" IS NOT NULL`,
        [adminEmail],
      );
      const adminExists = Number(admin.rows[0]?.count ?? 0) === 1;
      report("Administrator account", adminExists, adminExists ? "One configured ADMIN account has a password hash" : "Configured ADMIN account is missing or not unique");
      if (!adminExists) failed = true;
    }

    for (const [label, table] of [["Products", "Product"], ["Categories", "Category"], ["Brands", "Brand"]] as const) {
      const result = await pool.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM "${table}"`);
      const count = Number(result.rows[0]?.count ?? 0);
      report(label, count > 0, `${count} records`);
      if (count === 0) failed = true;
    }
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code)
      : null;
    report("Database verification", false, code === "42P01" ? "Required tables are missing; apply Prisma migrations and seed data" : "A required verification query failed");
    failed = true;
  } finally {
    await pool.end();
  }
  if (failed) process.exitCode = 1;
}

main().catch(() => {
  report("Database verification", false, "An unexpected verification error occurred");
  process.exitCode = 1;
});
