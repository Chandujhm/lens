import "dotenv/config";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseDotenv } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/password";

type PasswordInput = { password?: unknown };

function configuredPassword(): string {
  if (process.argv.includes("--generate")) {
    return randomBytes(32).toString("base64url");
  }

  const rawInput = readFileSync(0, "utf8").replace(/\r?\n$/, "");
  let input: PasswordInput;
  try {
    input = JSON.parse(rawInput) as PasswordInput;
  } catch {
    throw new Error("Provide the new password using the hidden local prompt.");
  }
  if (typeof input.password !== "string") {
    throw new Error("The new password was not received.");
  }
  return input.password;
}

function replaceAdminPasswordInEnvironment(password: string) {
  const environmentFile = join(process.cwd(), ".env");
  const contents = readFileSync(environmentFile, "utf8");
  const newline = contents.includes("\r\n") ? "\r\n" : "\n";
  const hadTrailingNewline = /\r?\n$/.test(contents);
  const lines = contents.split(/\r?\n/);
  const matchingLines = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => /^\s*ADMIN_PASSWORD\s*=/.test(line));

  if (matchingLines.length > 1) {
    throw new Error("The .env file has duplicate ADMIN_PASSWORD entries. Resolve them before resetting the account.");
  }

  const encodedValue = JSON.stringify(password);
  const roundTrip = parseDotenv(`ADMIN_PASSWORD=${encodedValue}\n`).ADMIN_PASSWORD;
  if (roundTrip !== password) {
    throw new Error("The password could not be safely represented in .env.");
  }

  const replacement = `ADMIN_PASSWORD=${encodedValue}`;
  if (matchingLines.length === 1) {
    lines[matchingLines[0].index] = replacement;
  } else {
    lines.push(replacement);
  }

  writeFileSync(environmentFile, lines.join(newline) + (hadTrailingNewline ? newline : ""), "utf8");
}

async function main() {
  const password = configuredPassword();
  if (password.length < 12 || password.length > 128 || /[\u0000\r\n]/.test(password)) {
    throw new Error("Administrator passwords must be 12-128 characters and cannot contain line breaks.");
  }

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!email || !connectionString) {
    throw new Error("ADMIN_EMAIL and DATABASE_URL must be configured in .env.");
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, role: true, passwordHash: true },
    });
    if (!user) {
      throw new Error("The configured administrator account was not found. Run npm run db:seed-auth first.");
    }
    if (user.role !== "ADMIN") {
      throw new Error("The configured email belongs to a non-admin account. No role was changed.");
    }

    const previousHash = user.passwordHash;
    const passwordHash = await hashPassword(password);
    const updated = await prisma.user.updateMany({
      where: { id: user.id, role: "ADMIN" },
      data: { passwordHash },
    });
    if (updated.count !== 1) {
      throw new Error("The administrator account changed during reset. No other account was modified.");
    }

    try {
      replaceAdminPasswordInEnvironment(password);
    } catch (error) {
      await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: previousHash },
      });
      throw error;
    }

    console.log("PASS Configured administrator password reset; only the configured ADMIN account was updated.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Administrator password reset failed.";
  console.error(message);
  process.exitCode = 1;
});
