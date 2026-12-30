import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword, verifyPassword } from "../src/lib/password";

test("password hashes verify only the original password", async () => {
  const hash = await hashPassword("unique-test-password-2026");

  assert.notEqual(hash, "unique-test-password-2026");
  assert.equal(await verifyPassword("unique-test-password-2026", hash), true);
  assert.equal(await verifyPassword("incorrect-test-password", hash), false);
});

test("malformed password hashes fail closed", async () => {
  assert.equal(await verifyPassword("any-password", "not-a-valid-hash"), false);
  assert.equal(await verifyPassword("any-password", "scrypt$bad-salt$bad-key"), false);
});
