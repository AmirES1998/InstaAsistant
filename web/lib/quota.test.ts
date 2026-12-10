import fs from "fs";
import os from "os";
import path from "path";
import test from "node:test";
import assert from "node:assert/strict";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "insta-quota-"));
process.env.INSTA_DB = path.join(dir, "app.db");

const { confirmHashtags, ensureUser, failSearch, findUserById, getDb, reserveSearch } = await import("./db.ts");

function finish(id: string) {
  getDb().prepare("UPDATE searches SET status = 'succeeded' WHERE id = ?").run(id);
}

test("two lifetime searches then refusal", () => {
  const user = ensureUser("+989120000001");
  const first = reserveSearch(user.id, "کفش چرم", "key-1");
  assert.equal(first.ok && first.created, true);
  if (!first.ok) return;
  finish(first.search.id);
  const second = reserveSearch(user.id, "دسته گل", "key-2");
  assert.equal(second.ok && second.created, true);
  if (!second.ok) return;
  finish(second.search.id);
  const third = reserveSearch(user.id, "ساعت", "key-3");
  assert.equal(third.ok, false);
  if (!third.ok) assert.equal(third.error, "quota");
  assert.equal(findUserById(user.id)?.searches_used, 2);
});

test("hashtag review blocks the next search until confirm", () => {
  const user = ensureUser("+989120000006");
  const reserved = reserveSearch(user.id, "چرم", "review-1");
  assert.equal(reserved.ok, true);
  if (!reserved.ok) return;
  getDb()
    .prepare("UPDATE searches SET status = 'review', stage = 'hashtags', hashtags = ? WHERE id = ?")
    .run(JSON.stringify(["قدیمی"]), reserved.search.id);
  const blocked = reserveSearch(user.id, "چرم نو", "review-2");
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.error, "active");
  const confirmed = confirmHashtags(reserved.search.id, user.id, ["کفش_چرم"]);
  assert.equal(confirmed.ok, true);
  if (!confirmed.ok) return;
  assert.equal(confirmed.search.status, "queued");
  assert.equal(confirmed.search.hashtags, JSON.stringify(["کفش_چرم"]));
  const again = confirmHashtags(reserved.search.id, user.id, ["دیگر"]);
  assert.equal(again.ok, true);
  if (again.ok) assert.equal(again.search.hashtags, JSON.stringify(["کفش_چرم"]));
  assert.deepEqual(confirmHashtags(reserved.search.id, "not-a-user", ["کفش_چرم"]), { ok: false, error: "missing" });
  finish(reserved.search.id);
  assert.deepEqual(confirmHashtags(reserved.search.id, user.id, ["کفش_چرم"]), { ok: false, error: "state" });
});

test("a running search blocks the next one", () => {
  const user = ensureUser("+989120000004");
  const first = reserveSearch(user.id, "ساعت", "active-1");
  const second = reserveSearch(user.id, "ساعت مچی", "active-2");
  assert.equal(first.ok, true);
  assert.equal(second.ok, false);
  if (!second.ok) assert.equal(second.error, "active");
});

test("idempotent key does not spend another search", () => {
  const user = ensureUser("+989120000002");
  const first = reserveSearch(user.id, "عطر", "same");
  const again = reserveSearch(user.id, "عطر", "same");
  assert.equal(first.ok && again.ok, true);
  if (first.ok && again.ok) {
    assert.equal(first.search.id, again.search.id);
    assert.equal(again.created, false);
  }
  assert.equal(findUserById(user.id)?.searches_used, 1);
});

test("refund before scrape restores the lifetime slot", () => {
  const user = ensureUser("+989120000003");
  const reserved = reserveSearch(user.id, "کیف", "refund-me");
  assert.equal(reserved.ok, true);
  if (!reserved.ok) return;
  failSearch(reserved.search.id, "ساخت هشتگ انجام نشد.", true);
  assert.equal(findUserById(user.id)?.searches_used, 0);
  const retry = reserveSearch(user.id, "کیف چرم", "refund-retry");
  assert.equal(retry.ok && retry.created, true);
});

test("only paid purchases extend quota and preserve refunds", () => {
  const user = ensureUser("+989120000005");
  const db = getDb();
  const insert = db.prepare(`INSERT INTO purchases
    (id, user_id, plan_id, credits, amount_toman, provider, status, idempotency_key, created_at)
    VALUES (?, ?, 'test', 10, 1, 'test', ?, ?, ?)`);
  insert.run("pending-order", user.id, "pending", "pending-key", new Date().toISOString());
  for (let i = 0; i < 2; i++) {
    const result = reserveSearch(user.id, "موضوع آزمایشی", `free-${i}`);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.search.tier, "free");
      finish(result.search.id);
    }
  }
  assert.deepEqual(reserveSearch(user.id, "موضوع آزمایشی", "no-credit"), {ok: false, error: "quota"});
  insert.run("paid-order", user.id, "paid", "paid-key", new Date().toISOString());
  const refunded = reserveSearch(user.id, "موضوع آزمایشی", "paid-refund");
  assert.equal(refunded.ok, true);
  if (refunded.ok) {
    failSearch(refunded.search.id, "خطای آزمایشی", true);
    failSearch(refunded.search.id, "خطای تکراری", true);
  }
  assert.equal(findUserById(user.id)?.searches_used, 2);
  for (let i = 0; i < 10; i++) {
    const result = reserveSearch(user.id, "موضوع آزمایشی", `paid-${i}`);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.search.tier, "paid");
      finish(result.search.id);
    }
  }
  assert.deepEqual(reserveSearch(user.id, "موضوع آزمایشی", "exhausted"), {ok: false, error: "quota"});
  insert.run("second-paid-order", user.id, "paid", "second-paid-key", new Date().toISOString());
  assert.equal(reserveSearch(user.id, "موضوع آزمایشی", "stacked").ok, true);
});
