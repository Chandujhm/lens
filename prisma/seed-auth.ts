import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/password";

type AccountToSeed = {
  email: string;
  password: string;
  role: "ADMIN" | "CUSTOMER";
  name: string;
};

class SeedSetupError extends Error {}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new SeedSetupError("DATABASE_URL must be configured before seeding sign-in accounts.");
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function seedAuthAccounts() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    throw new SeedSetupError("Set both ADMIN_EMAIL and ADMIN_PASSWORD before seeding the administrator.");
  }

  const accounts: AccountToSeed[] = [
    { email: adminEmail, password: adminPassword, role: "ADMIN", name: "Siri Glasses Admin" },
  ];
  const customerEmail = process.env.CUSTOMER_EMAIL?.trim().toLowerCase();
  const customerPassword = process.env.CUSTOMER_PASSWORD;
  if (Boolean(customerEmail) !== Boolean(customerPassword)) {
    throw new SeedSetupError("Set both CUSTOMER_EMAIL and CUSTOMER_PASSWORD to seed the optional customer account.");
  }
  if (customerEmail && customerPassword) {
    accounts.push({
      email: customerEmail,
      password: customerPassword,
      role: "CUSTOMER",
      name: process.env.CUSTOMER_NAME?.trim() || "Siri Customer",
    });
  }
  if (new Set(accounts.map((account) => account.email)).size !== accounts.length) {
    throw new SeedSetupError("ADMIN_EMAIL and CUSTOMER_EMAIL must be different.");
  }

  for (const account of accounts) {
    if (account.password.length < 8 || account.password.length > 128) {
      throw new SeedSetupError(`The ${account.role.toLowerCase()} seed password must be between 8 and 128 characters.`);
    }
  }

  await prisma.$transaction(async (tx) => {
    for (const account of accounts) {
      const existing = await tx.user.findUnique({
        where: { email: account.email },
        select: { role: true },
      });
      if (existing) {
        if (existing.role !== account.role) {
          throw new SeedSetupError(`The configured ${account.role.toLowerCase()} email already belongs to a different account role; no account was changed.`);
        }
        console.info(`The configured ${account.role.toLowerCase()} account already exists; it was left unchanged.`);
        continue;
      }

      await tx.user.create({
        data: {
          email: account.email,
          name: account.name,
          passwordHash: await hashPassword(account.password),
          role: account.role,
        },
      });
      console.info(`Created the configured ${account.role.toLowerCase()} account.`);
    }
  }, { maxWait: 10_000, timeout: 30_000 });
}

seedAuthAccounts()
  .catch((error: unknown) => {
    const details = error && typeof error === "object"
      ? {
          code: "code" in error && typeof error.code === "string" ? error.code : null,
          name: "name" in error && typeof error.name === "string" ? error.name : "UnknownError",
        }
      : { code: null, name: "UnknownError" };
    const message = error instanceof SeedSetupError ? error.message : "A database or seed operation failed.";
    console.error("Safe account seed failed.", { ...details, message });
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
