import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
process.env.INSTA_DB = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "insta-billing-")), "app.db");
process.env.PAYMENT_DRIVER = "mock";
Object.assign(process.env, {NODE_ENV: "test"});
const {ensureUser, purchasedCredits, getDb} = await import("./db.ts");
const {createPurchase, simulatePayment, getPurchase, BillingError} = await import("./billing.ts");
const {checkBillingOrigin} = await import("./billing-http.ts");

for (const [credits, amount] of [[10,200000],[20,350000],[30,500000]]) {
  test(`${credits} credit pack: price snapshot, pending, repeated success and cancel`, () => {
    const user = ensureUser(`test-${credits}`);
    const order = createPurchase(user.id, `credits-${credits}`, `order-key-${credits}`);
    assert.equal(order.amount_toman, amount);
    assert.equal(purchasedCredits(user.id), 0);
    assert.equal(createPurchase(user.id, `credits-${credits}`, `order-key-${credits}`).id, order.id);
    simulatePayment(order.id, user.id, "paid");
    simulatePayment(order.id, user.id, "paid");
    assert.equal(simulatePayment(order.id, user.id, "cancelled").status, "paid");
    assert.equal(purchasedCredits(user.id), credits);
    assert.equal((getDb().prepare("SELECT COUNT(*) AS n FROM purchases WHERE user_id = ?").get(user.id) as {n: number}).n, 1);
  });
}

test("cancelled purchases grant nothing and cannot later succeed", () => {
  const user = ensureUser("cancel-test");
  const order = createPurchase(user.id, "credits-10", "cancel-key");
  simulatePayment(order.id, user.id, "cancelled");
  assert.equal(simulatePayment(order.id, user.id, "paid").status, "cancelled");
  assert.equal(purchasedCredits(user.id), 0);
});

test("other users cannot view or settle a purchase", () => {
  const owner = ensureUser("owner-test");
  const other = ensureUser("other-test");
  const order = createPurchase(owner.id, "credits-10", "owner-key");
  assert.equal(getPurchase(order.id, other.id), undefined);
  assert.throws(() => simulatePayment(order.id, other.id, "paid"), (error: unknown) => error instanceof BillingError && error.status === 404);
  assert.equal(purchasedCredits(owner.id), 0);
});

test("invalid plans, reused keys for different plans and outcomes rejected", () => {
  const user = ensureUser("invalid-test");
  assert.throws(() => createPurchase(user.id, "credits-9999", "valid-key"));
  assert.throws(() => createPurchase(user.id, "credits-10", ""));
  const order = createPurchase(user.id, "credits-10", "valid-key");
  assert.throws(() => createPurchase(user.id, "credits-20", "valid-key"));
  assert.throws(() => simulatePayment(order.id, user.id, "success"));
});

test("mock mutations disabled in production and when driver is unset", () => {
  const user = ensureUser("disabled-test");
  const order = createPurchase(user.id, "credits-10", "disabled-key");
  try {
    Object.assign(process.env, {NODE_ENV: "production"});
    assert.throws(() => createPurchase(user.id, "credits-10", "production-key"));
    assert.throws(() => simulatePayment(order.id, user.id, "paid"));
    Object.assign(process.env, {NODE_ENV: "test"});
    delete process.env.PAYMENT_DRIVER;
    assert.throws(() => simulatePayment(order.id, user.id, "paid"));
  } finally { Object.assign(process.env, {NODE_ENV: "test"}); process.env.PAYMENT_DRIVER = "mock"; }
});

test("cross-origin and originless mutations rejected", () => {
  assert.throws(() => checkBillingOrigin(new Request("http://localhost/api/purchases")));
  assert.throws(() => checkBillingOrigin(new Request("http://localhost/api/purchases", {headers:{origin:"https://other.example"}})));
  assert.doesNotThrow(() => checkBillingOrigin(new Request("http://localhost/api/purchases", {headers:{origin:"http://localhost"}})));
});
