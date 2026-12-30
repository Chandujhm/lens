import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

type CheckStatus = "PASS" | "FAIL" | "BLOCKED";

function print(name: string, status: CheckStatus, detail?: string) {
  console.log(`${status} ${name}${detail ? ` - ${detail}` : ""}`);
}

async function main() {
  let failed = false;
  const connectionString = process.env.DATABASE_URL?.trim();

  if (!connectionString) {
    print("DATABASE_URL", "FAIL", "Missing DATABASE_URL");
    process.exitCode = 1;
    return;
  }

  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    print("DATABASE_URL", "FAIL", "The value is not a valid connection URL");
    process.exitCode = 1;
    return;
  }

  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || !url.pathname.slice(1)) {
    print("DATABASE_URL", "FAIL", "Use postgresql://ROLE:PASSWORD@HOST:PORT/DATABASE");
    process.exitCode = 1;
    return;
  }

  print("DATABASE_URL", "PASS", `${url.hostname}:${url.port || "5432"}/${url.pathname.slice(1)}`);

  const pool = new Pool({
    connectionString,
    connectionTimeoutMillis: 5_000,
  });

  try {
    await pool.query("SELECT 1");
    print("SELECT 1", "PASS", "Real PostgreSQL query succeeded");
    const identity = await pool.query<{ database: string; role: string }>(
      "SELECT current_database() AS database, current_user AS role",
    );
    print("PostgreSQL authentication", "PASS", "A real database query succeeded");
    print("Current database and role", "PASS", `${identity.rows[0].database} / ${identity.rows[0].role}`);

    const role = await pool.query<{ can_login: boolean }>(
      "SELECT rolcanlogin AS can_login FROM pg_roles WHERE rolname = current_user",
    );
    const roleCanLogin = Boolean(role.rows[0]?.can_login);
    print("Database role", roleCanLogin ? "PASS" : "FAIL", "Current role LOGIN status");
    if (!roleCanLogin) failed = true;

    const tables = await pool.query<{ table_name: string }>(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_type = 'BASE TABLE'`,
    );
    const names = new Set(tables.rows.map((row) => row.table_name));
    const requiredAuthTables = ["User", "AuthSession", "AuthThrottle"];
    const missingAuthTables = requiredAuthTables.filter((name) => !names.has(name));
    const authTablesExist = missingAuthTables.length === 0;
    print(
      "Authentication tables",
      authTablesExist ? "PASS" : "BLOCKED",
      authTablesExist ? "Required tables exist" : `Missing: ${missingAuthTables.join(", ")}`,
    );
    if (!authTablesExist) failed = true;

    const migration = await pool.query<{ exists: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM information_schema.tables
         WHERE table_schema = 'public' AND table_name = '_prisma_migrations'
       ) AS exists`,
    );
    if (migration.rows[0]?.exists) {
      const migrationStatus = await pool.query<{ failed: string }>(
        `SELECT COUNT(*)::text AS failed
         FROM "_prisma_migrations"
         WHERE finished_at IS NULL OR rolled_back_at IS NOT NULL`,
      );
      const failedCount = Number(migrationStatus.rows[0]?.failed ?? 0);
      const migrationsComplete = failedCount === 0;
      print("Prisma migrations", migrationsComplete ? "PASS" : "FAIL", migrationsComplete ? "No incomplete migrations detected" : `${failedCount} incomplete migration(s)`);
      if (!migrationsComplete) failed = true;
    } else {
      print("Prisma migrations", "BLOCKED", "Migration history table is not present");
      failed = true;
    }

    if (names.has("User")) {
      const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      if (!adminEmail) {
        print("Administrator account", "BLOCKED", "ADMIN_EMAIL is not configured");
      } else {
        const admin = await pool.query<{ exists: boolean }>(
          `SELECT EXISTS (
             SELECT 1 FROM "User"
             WHERE lower(email) = lower($1) AND role = 'ADMIN'
           ) AS exists`,
          [adminEmail],
        );
        const administratorExists = Boolean(admin.rows[0]?.exists);
        print("Administrator account", administratorExists ? "PASS" : "BLOCKED", administratorExists ? "Configured administrator exists" : "Configured administrator is missing");
        if (!administratorExists) failed = true;
      }
    }
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code)
      : null;
    if (code === "28P01" || code === "P1000") {
      print("PostgreSQL authentication", "FAIL", "The configured role or password was rejected");
    } else if (code === "3D000") {
      print("PostgreSQL database", "FAIL", "The configured database does not exist");
    } else if (code === "ECONNREFUSED" || code === "ETIMEDOUT") {
      print("PostgreSQL connectivity", "FAIL", "The database server was unreachable");
    } else {
      print("PostgreSQL connectivity", "FAIL", "The database operation failed");
    }
    failed = true;
  } finally {
    await pool.end();
  }

  if (failed) process.exitCode = 1;
}

main().catch(() => {
  process.exitCode = 1;
});
