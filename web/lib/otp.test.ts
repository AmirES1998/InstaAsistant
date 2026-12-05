import assert from "node:assert/strict";
import test from "node:test";
import { isAdminOtp } from "./otp.ts";

test("admin otp matches only the env code", () => {
  const previous = process.env.ADMIN_OTP;
  process.env.ADMIN_OTP = "48291";
  try {
    assert.equal(isAdminOtp("48291"), true);
    assert.equal(isAdminOtp("00000"), false);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_OTP;
    else process.env.ADMIN_OTP = previous;
  }
});

test("admin otp stays off when unset or not five digits", () => {
  const previous = process.env.ADMIN_OTP;
  delete process.env.ADMIN_OTP;
  try {
    assert.equal(isAdminOtp("48291"), false);
    process.env.ADMIN_OTP = "1234";
    assert.equal(isAdminOtp("1234"), false);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_OTP;
    else process.env.ADMIN_OTP = previous;
  }
});
