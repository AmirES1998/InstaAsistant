import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

process.env.INSTA_DB = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "insta-activity-")), "app.db");
process.env.PAYMENT_DRIVER = "mock";
Object.assign(process.env, {NODE_ENV: "test"});

const {ensureUser, reserveSearch, createSession} = await import("./db.ts");
const {createPurchase, simulatePayment} = await import("./billing.ts");
const {activitySnapshot} = await import("./activity.ts");

test("activity lists join, login, search and paid purchase for one phone", () => {
  const user = ensureUser("+989000000001");
  createSession(user.id, "hash-one", new Date(Date.now() + 60_000).toISOString());
  const search = reserveSearch(user.id, "کافه", "activity-key");
  assert.equal(search.ok, true);
  const order = createPurchase(user.id, "credits-10", "activity-order");
  simulatePayment(order.id, user.id, "paid");

  const other = ensureUser("+989000000002");
  reserveSearch(other.id, "کتاب", "other-key");

  const snapshot = activitySnapshot();
  const mine = snapshot.accounts.find((account) => account.phone === user.phone);
  assert.ok(mine);
  assert.deepEqual(mine.events.map((event) => event.kind).sort(), ["join", "login", "purchase", "search"]);
  assert.equal(mine.events.find((event) => event.kind === "search")?.title, "کافه");
  assert.equal(mine.paid_credits, 10);
  assert.equal(mine.logins, 1);
  assert.equal(JSON.stringify(snapshot).includes("hash-one"), false);

  const byPhone = activitySnapshot({ phone: "09000000001" });
  assert.deepEqual(byPhone.accounts.map((account) => account.phone), [user.phone]);

  const searches = activitySnapshot({ phone: user.phone, kind: "search" });
  assert.equal(searches.accounts.length, 1);
  assert.deepEqual(searches.accounts[0]?.events.map((event) => event.kind), ["search"]);
  assert.equal(activitySnapshot({ kind: "nope" }).kind, "");
});
