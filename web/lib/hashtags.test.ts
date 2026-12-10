import test from "node:test";
import assert from "node:assert/strict";
import { cleanHashtags } from "./hashtags.ts";

test("strips hashes and keeps one to five tags", () => {
  assert.deepEqual(cleanHashtags(["#کفش_چرم", " leather "]), ["کفش_چرم", "leather"]);
  assert.equal(cleanHashtags([]), null);
  assert.equal(cleanHashtags(["کفش", "چرم", "کیف", "کمربند", "ساعت", "عطر"]), null);
});

test("rejects spaces, short tags, and duplicates", () => {
  assert.equal(cleanHashtags(["کف ش"]), null);
  assert.equal(cleanHashtags(["ک"]), null);
  assert.equal(cleanHashtags(["کفش", "#کفش"]), null);
  assert.equal(cleanHashtags(["ک".repeat(41)]), null);
});
