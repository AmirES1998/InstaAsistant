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
  const behindCdn = new Request("http://127.0.0.1:3000/api/purchases", {headers:{
    origin: "https://techmir.shop", host: "techmir.shop", "x-forwarded-proto": "https",
  }});
  assert.doesNotThrow(() => checkBillingOrigin(behindCdn));
  assert.throws(() => checkBillingOrigin(new Request("http://127.0.0.1:3000/api/purchases", {headers:{
    origin: "https://evil.example", host: "techmir.shop", "x-forwarded-proto": "https",
  }})));
});

test("manual payment requires configuration, bank verification and unique reference", async () => {
  const {manualPaymentConfig} = await import("./manual-payment.ts");
  const {approveManualPurchase} = await import("./billing.ts");
  const previous = {...process.env};
  try {
    Object.assign(process.env, {PAYMENT_DRIVER: "manual", NODE_ENV: "production", PAYMENT_CARD_NUMBER: "", PAYMENT_CARD_HOLDER: "", PAYMENT_TELEGRAM_ID: "", PAYMENT_EITAA_ID: ""});
    const user = ensureUser("manual-test");
    assert.equal(manualPaymentConfig(), null);
    assert.throws(() => createPurchase(user.id, "credits-10", "manual-key"));
    Object.assign(process.env, {PAYMENT_CARD_NUMBER: "1234 5678 9012 3456", PAYMENT_CARD_HOLDER: "Test holder", PAYMENT_EITAA_ID: "@support_test"});
    assert.equal(manualPaymentConfig()?.contacts[0].url, "https://eitaa.com/support_test");
    const order = createPurchase(user.id, "credits-10", "manual-key");
    assert.equal(order.provider, "manual");
    assert.equal(order.status, "pending");
    assert.equal(purchasedCredits(user.id), 0);
    assert.equal(createPurchase(user.id, "credits-10", "manual-key").id, order.id);
    assert.throws(() => simulatePayment(order.id, user.id, "paid"));
    Object.assign(process.env, {PAYMENT_DRIVER: "mock", NODE_ENV: "test"});
    assert.throws(() => simulatePayment(order.id, user.id, "paid"));
    process.env.PAYMENT_DRIVER = "manual";
    assert.throws(() => approveManualPurchase(order.id, " "));
    approveManualPurchase(order.id, "bank-123");
    approveManualPurchase(order.id, "bank-123");
    assert.equal(purchasedCredits(user.id), 10);
    assert.throws(() => approveManualPurchase(order.id, "different"));
    const second = createPurchase(user.id, "credits-20", "manual-second");
    assert.throws(() => approveManualPurchase(second.id, "bank-123"));
    assert.equal(getPurchase(second.id, user.id)?.status, "pending");
    assert.equal(purchasedCredits(user.id), 10);
    process.env.PAYMENT_EITAA_ID = "https://evil.example/";
    assert.equal(manualPaymentConfig(), null);
    process.env.PAYMENT_TELEGRAM_ID = "@telegram_support";
    assert.equal(manualPaymentConfig()?.contacts[0].url, "https://t.me/telegram_support");
  } finally {
    for (const key of ["PAYMENT_DRIVER", "NODE_ENV", "PAYMENT_CARD_NUMBER", "PAYMENT_CARD_HOLDER", "PAYMENT_TELEGRAM_ID", "PAYMENT_EITAA_ID"]) {
      if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key];
    }
  }
});

test("promo code grants one plan without payment and then refuses reuse", async () => {
  const {promoConfigured} = await import("./billing.ts");
  const previous = process.env.PAYMENT_PROMO_CODE;
  const previousDriver = process.env.PAYMENT_DRIVER;
  const previousEnv = process.env.NODE_ENV;
  try {
    process.env.PAYMENT_PROMO_CODE = "short";
    assert.equal(promoConfigured(), false);
    process.env.PAYMENT_PROMO_CODE = "free-plan-code";
    process.env.PAYMENT_DRIVER = "manual";
    Object.assign(process.env, {NODE_ENV: "production", PAYMENT_CARD_NUMBER: "", PAYMENT_CARD_HOLDER: ""});
    const user = ensureUser("promo-user");
    assert.throws(() => createPurchase(user.id, "credits-20", "promo-missing"), (error: unknown) => error instanceof BillingError && error.status === 422);
    assert.throws(() => createPurchase(user.id, "credits-20", "promo-wrong", "wrong-code-1"), (error: unknown) => error instanceof BillingError && error.status === 422);
    assert.equal((getDb().prepare("SELECT COUNT(*) AS n FROM purchases WHERE user_id = ?").get(user.id) as {n: number}).n, 0);
    const order = createPurchase(user.id, "credits-20", "promo-key", "free-plan-code");
    assert.equal(order.provider, "promo");
    assert.equal(order.status, "paid");
    assert.equal(order.amount_toman, 0);
    assert.equal(createPurchase(user.id, "credits-20", "promo-key", "free-plan-code").id, order.id);
    assert.equal(purchasedCredits(user.id), 20);
    assert.throws(() => createPurchase(user.id, "credits-10", "promo-again", "free-plan-code"), (error: unknown) => error instanceof BillingError && error.status === 409);
    assert.equal(purchasedCredits(user.id), 20);
  } finally {
    if (previous === undefined) delete process.env.PAYMENT_PROMO_CODE; else process.env.PAYMENT_PROMO_CODE = previous;
    if (previousDriver === undefined) delete process.env.PAYMENT_DRIVER; else process.env.PAYMENT_DRIVER = previousDriver;
    Object.assign(process.env, {NODE_ENV: previousEnv ?? "test"});
  }
});

test("uploaded receipt waits for review and approval adds capacity once", async () => {
  const {saveReceipt, approveManualPurchase, rejectManualPurchase} = await import("./billing.ts");
  const {manualPaymentConfig} = await import("./manual-payment.ts");
  const previous = {...process.env};
  try {
    Object.assign(process.env, {
      PAYMENT_DRIVER: "manual", NODE_ENV: "production",
      PAYMENT_CARD_NUMBER: "1234 5678 9012 3456", PAYMENT_CARD_HOLDER: "Test holder", PAYMENT_EITAA_ID: "support_test",
    });
    assert.ok(manualPaymentConfig());
    const owner = ensureUser("receipt-owner");
    const other = ensureUser("receipt-other");
    const order = createPurchase(owner.id, "credits-10", "receipt-key");
    const jpeg = Buffer.alloc(16, 0);
    jpeg[0] = 0xff; jpeg[1] = 0xd8; jpeg[2] = 0xff;
    assert.throws(() => saveReceipt(order.id, other.id, jpeg), (error: unknown) => error instanceof BillingError && error.status === 404);
    assert.throws(() => saveReceipt(order.id, owner.id, Buffer.from("not-an-image!!")), (error: unknown) => error instanceof BillingError && error.status === 422);
    const reviewing = saveReceipt(order.id, owner.id, jpeg);
    assert.equal(reviewing.status, "reviewing");
    assert.equal(reviewing.receipt_name, `${order.id}.jpg`);
    assert.equal(purchasedCredits(owner.id), 0);
    const replaced = Buffer.alloc(16, 0);
    replaced.write("RIFF", 0); replaced.write("WEBP", 8);
    assert.equal(saveReceipt(order.id, owner.id, replaced).receipt_name, `${order.id}.webp`);
    approveManualPurchase(order.id, "receipt-bank-1");
    approveManualPurchase(order.id, "receipt-bank-1");
    assert.equal(purchasedCredits(owner.id), 10);
    assert.throws(() => saveReceipt(order.id, owner.id, jpeg), (error: unknown) => error instanceof BillingError && error.status === 409);
    const rejected = createPurchase(owner.id, "credits-30", "receipt-reject");
    saveReceipt(rejected.id, owner.id, jpeg);
    rejectManualPurchase(rejected.id);
    assert.equal(getPurchase(rejected.id, owner.id)?.status, "cancelled");
    assert.throws(() => approveManualPurchase(rejected.id, "receipt-bank-2"));
    assert.equal(purchasedCredits(owner.id), 10);
  } finally {
    for (const key of ["PAYMENT_DRIVER", "NODE_ENV", "PAYMENT_CARD_NUMBER", "PAYMENT_CARD_HOLDER", "PAYMENT_TELEGRAM_ID", "PAYMENT_EITAA_ID"]) {
      if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key];
    }
  }
});

test("legacy purchase rows migrate to review status and free amounts", async () => {
  const Database = (await import("better-sqlite3")).default;
  const {migratePurchases} = await import("./db.ts");
  const file = path.join(os.tmpdir(), `legacy-purchases-${Date.now()}.db`);
  const db = new Database(file);
  db.exec(`CREATE TABLE purchases (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    plan_id TEXT NOT NULL,
    credits INTEGER NOT NULL CHECK (credits > 0),
    amount_toman INTEGER NOT NULL CHECK (amount_toman > 0),
    provider TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'cancelled')),
    idempotency_key TEXT NOT NULL,
    provider_reference TEXT UNIQUE,
    created_at TEXT NOT NULL,
    paid_at TEXT,
    UNIQUE (user_id, idempotency_key)
  )`);
  db.prepare(`INSERT INTO purchases
    (id, user_id, plan_id, credits, amount_toman, provider, status, idempotency_key, created_at)
    VALUES ('legacy-1', 'user-1', 'credits-10', 10, 200000, 'manual', 'pending', 'legacy-key', '2026-01-01T00:00:00.000Z')`).run();
  migratePurchases(db);
  migratePurchases(db);
  db.prepare("UPDATE purchases SET status = 'reviewing', receipt_name = 'legacy-1.jpg' WHERE id = 'legacy-1'").run();
  db.prepare(`INSERT INTO purchases
    (id, user_id, plan_id, credits, amount_toman, provider, status, idempotency_key, provider_reference, created_at, paid_at)
    VALUES ('legacy-free', 'user-1', 'credits-10', 10, 0, 'promo', 'paid', 'free-key', 'promo-user-1', '2026-01-02T00:00:00.000Z', '2026-01-02T00:00:00.000Z')`).run();
  const rows = db.prepare("SELECT id, status, amount_toman, receipt_name FROM purchases ORDER BY id").all() as {id: string; status: string; amount_toman: number; receipt_name: string | null}[];
  assert.deepEqual(rows, [
    {id: "legacy-1", status: "reviewing", amount_toman: 200000, receipt_name: "legacy-1.jpg"},
    {id: "legacy-free", status: "paid", amount_toman: 0, receipt_name: null},
  ]);
  db.close();
  fs.rmSync(file, {force: true});
});

test("schema reload migrates an existing purchases table", async () => {
  const Database = (await import("better-sqlite3")).default;
  const {migratePurchases} = await import("./db.ts");
  const {rootDir} = await import("./paths.ts");
  const file = path.join(os.tmpdir(), `legacy-schema-${Date.now()}.db`);
  const db = new Database(file);
  db.exec(`CREATE TABLE purchases (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    plan_id TEXT NOT NULL,
    credits INTEGER NOT NULL CHECK (credits > 0),
    amount_toman INTEGER NOT NULL CHECK (amount_toman > 0),
    provider TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'cancelled')),
    idempotency_key TEXT NOT NULL,
    provider_reference TEXT UNIQUE,
    created_at TEXT NOT NULL,
    paid_at TEXT,
    UNIQUE (user_id, idempotency_key)
  )`);
  db.prepare(`INSERT INTO purchases
    (id, user_id, plan_id, credits, amount_toman, provider, status, idempotency_key, created_at)
    VALUES ('keep-1', 'user-1', 'credits-10', 10, 200000, 'manual', 'pending', 'keep-key', '2026-01-01T00:00:00.000Z')`).run();
  db.exec(fs.readFileSync(path.join(rootDir, "schema.sql"), "utf8"));
  migratePurchases(db);
  db.exec("CREATE INDEX IF NOT EXISTS idx_purchases_review ON purchases (status, receipt_uploaded_at)");
  const names = (db.prepare("PRAGMA table_info(purchases)").all() as {name: string}[]).map((column) => column.name);
  assert.ok(names.includes("receipt_uploaded_at"));
  assert.equal((db.prepare("SELECT id FROM purchases WHERE id = 'keep-1'").get() as {id: string}).id, "keep-1");
  db.close();
  fs.rmSync(file, {force: true});
});

test("admin phone list accepts local and international forms", async () => {
  const {isAdminPhone} = await import("./admin.ts");
  const previous = process.env.ADMIN_PHONES;
  try {
    process.env.ADMIN_PHONES = "09121234567, +989121111111";
    assert.equal(isAdminPhone("+989121234567"), true);
    assert.equal(isAdminPhone("+989121111111"), true);
    assert.equal(isAdminPhone("+989120000000"), false);
    delete process.env.ADMIN_PHONES;
    assert.equal(isAdminPhone("+989121234567"), false);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_PHONES; else process.env.ADMIN_PHONES = previous;
  }
});
