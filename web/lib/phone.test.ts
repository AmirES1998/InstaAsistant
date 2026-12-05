import assert from "node:assert/strict";
import test from "node:test";
import { cleanTopic, normalizeIranMobile } from "./phone.ts";

test("accepts Iranian mobile shapes", () => {
  assert.equal(normalizeIranMobile("09123456789"), "+989123456789");
  assert.equal(normalizeIranMobile("+98 912 345 6789"), "+989123456789");
  assert.equal(normalizeIranMobile("۰۰۹۸۹۱۲۳۴۵۶۷۸۹"), "+989123456789");
  assert.equal(normalizeIranMobile("9123456789"), "+989123456789");
});

test("rejects short and landline numbers", () => {
  assert.equal(normalizeIranMobile("02112345678"), null);
  assert.equal(normalizeIranMobile("0912"), null);
});

test("topic length", () => {
  assert.equal(cleanTopic("  کفش   چرم  "), "کفش چرم");
  assert.equal(cleanTopic("ک"), null);
});
