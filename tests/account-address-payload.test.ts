import assert from "node:assert/strict";
import { test } from "node:test";
import { addressPayloadFromForm } from "../src/lib/account-address-payload";

test("address payload sends an unchecked default-address checkbox as false", () => {
  const form = new FormData();
  form.set("label", "Home");
  form.set("line2", "");

  const payload = addressPayloadFromForm(form);

  assert.equal(payload.isDefault, false);
  assert.equal(typeof payload.isDefault, "boolean");
  assert.equal(payload.line2, "");
});

test("address payload sends a checked default-address checkbox as true", () => {
  const form = new FormData();
  form.set("isDefault", "on");

  assert.equal(addressPayloadFromForm(form).isDefault, true);
});
