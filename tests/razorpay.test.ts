import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import {
  normalizeRazorpayMethod,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "../src/lib/razorpay";

const secret = "local-test-secret";

function sign(value: string) {
  return createHmac("sha256", secret).update(value).digest("hex");
}

test("Razorpay payment signatures are matched against the order and payment IDs", () => {
  const signature = sign("order_test_1|pay_test_1");

  assert.equal(verifyRazorpayPaymentSignature("order_test_1", "pay_test_1", signature, secret), true);
  assert.equal(verifyRazorpayPaymentSignature("order_test_2", "pay_test_1", signature, secret), false);
  assert.equal(verifyRazorpayPaymentSignature("order_test_1", "pay_test_1", "not-a-signature", secret), false);
});

test("Razorpay webhooks require the exact raw-body signature", () => {
  const body = '{"event":"payment.captured"}';

  assert.equal(verifyRazorpayWebhookSignature(body, sign(body), secret), true);
  assert.equal(verifyRazorpayWebhookSignature(`${body} `, sign(body), secret), false);
});

test("Razorpay payment methods map only supported checkout methods", () => {
  assert.equal(normalizeRazorpayMethod("upi"), "UPI");
  assert.equal(normalizeRazorpayMethod("card"), "CARD");
  assert.equal(normalizeRazorpayMethod("netbanking"), "NETBANKING");
  assert.equal(normalizeRazorpayMethod("wallet"), null);
});
