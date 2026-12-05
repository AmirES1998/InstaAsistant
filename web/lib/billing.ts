import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getDb } from "./db.ts";
import { findPlan } from "./plans.ts";
import { manualPaymentConfig } from "./manual-payment.ts";
import { receiptDir } from "./paths.ts";

export type PurchaseStatus = "pending" | "reviewing" | "paid" | "cancelled";

export type Purchase = {
  id: string;
  user_id: string;
  plan_id: string;
  credits: number;
  amount_toman: number;
  provider: string;
  status: PurchaseStatus;
  idempotency_key: string;
  provider_reference: string | null;
  receipt_name: string | null;
  receipt_uploaded_at: string | null;
  created_at: string;
  paid_at: string | null;
};

export type ReviewPurchase = Purchase & { phone: string };

export class BillingError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const RECEIPT_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;
const RECEIPT_LIMIT = 4 * 1024 * 1024;

export function mockPaymentEnabled() {
  return process.env.PAYMENT_DRIVER === "mock" && process.env.NODE_ENV !== "production";
}

export function promoConfigured() {
  const code = process.env.PAYMENT_PROMO_CODE ?? "";
  return code.length >= 8 && code.length <= 80 && !/\s/.test(code);
}

export function cardPaymentEnabled() {
  return mockPaymentEnabled() || manualPaymentConfig() !== null;
}

export function paymentEnabled() {
  return cardPaymentEnabled() || promoConfigured();
}

function requireMock() {
  if (!mockPaymentEnabled()) throw new BillingError(503, "پرداخت آزمایشی در این محیط فعال نیست.");
}

function promoMatches(input: string) {
  const expected = process.env.PAYMENT_PROMO_CODE ?? "";
  if (!promoConfigured() || !input) return false;
  const hash = (value: string) => crypto.createHash("sha256").update(value).digest();
  return crypto.timingSafeEqual(hash(expected), hash(input));
}

function uniqueConstraint(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error
    && (error as { code?: string }).code === "SQLITE_CONSTRAINT_UNIQUE";
}

export function getPurchase(id: string, userId: string): Purchase | undefined {
  return getDb().prepare("SELECT * FROM purchases WHERE id = ? AND user_id = ?")
    .get(id, userId) as Purchase | undefined;
}

export function listPurchases(userId: string): Purchase[] {
  return getDb().prepare("SELECT * FROM purchases WHERE user_id = ? ORDER BY created_at DESC LIMIT 100")
    .all(userId) as Purchase[];
}

export function listPurchasesForReview(): ReviewPurchase[] {
  return getDb().prepare(`SELECT purchases.*, users.phone AS phone
    FROM purchases JOIN users ON users.id = purchases.user_id
    WHERE purchases.provider = 'manual' AND purchases.status IN ('reviewing', 'pending')
    ORDER BY CASE purchases.status WHEN 'reviewing' THEN 0 ELSE 1 END,
      COALESCE(purchases.receipt_uploaded_at, purchases.created_at) ASC
    LIMIT 200`).all() as ReviewPurchase[];
}

export function createPurchase(userId: string, planId: string, key: string, promoCode = ""): Purchase {
  const code = promoCode.trim();
  const promo = code ? promoMatches(code) : false;
  if (code && !promo) throw new BillingError(422, "کد تخفیف معتبر نیست.");
  if (!promo && !cardPaymentEnabled()) {
    throw new BillingError(promoConfigured() ? 422 : 503, promoConfigured()
      ? "برای ثبت رایگان این پلن، کد تخفیف را وارد کن."
      : "اطلاعات پرداخت تنظیم نشده است؛ با پشتیبانی تماس بگیرید.");
  }
  const provider = promo ? "promo" : mockPaymentEnabled() ? "mock" : "manual";
  const plan = findPlan(planId);
  if (!plan) throw new BillingError(422, "پلن معتبر نیست.");
  if (!/^[A-Za-z0-9-]{8,80}$/.test(key)) throw new BillingError(400, "شناسه درخواست معتبر نیست.");
  const db = getDb();
  return db.transaction(() => {
    const previous = db.prepare("SELECT * FROM purchases WHERE user_id = ? AND idempotency_key = ?")
      .get(userId, key) as Purchase | undefined;
    if (previous) {
      if (previous.plan_id !== planId) throw new BillingError(409, "شناسه درخواست متعلق به پلن دیگری است.");
      return previous;
    }
    if (promo && db.prepare("SELECT id FROM purchases WHERE user_id = ? AND provider = 'promo'").get(userId)) {
      throw new BillingError(409, "این کد تخفیف قبلاً برای حساب تو استفاده شده است.");
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    try {
      db.prepare(`INSERT INTO purchases
        (id, user_id, plan_id, credits, amount_toman, provider, status, idempotency_key, provider_reference, created_at, paid_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, userId, plan.id, plan.credits, promo ? 0 : plan.amountToman, provider,
          promo ? "paid" : "pending", key, promo ? `promo-${userId}` : null, now, promo ? now : null);
    } catch (error) {
      if (!uniqueConstraint(error)) throw error;
      const sameKey = db.prepare("SELECT * FROM purchases WHERE user_id = ? AND idempotency_key = ?")
        .get(userId, key) as Purchase | undefined;
      if (sameKey) return sameKey;
      throw new BillingError(409, "این کد تخفیف قبلاً برای حساب تو استفاده شده است.");
    }
    return getPurchase(id, userId)!;
  }).immediate();
}

export function simulatePayment(id: string, userId: string, outcome: string): Purchase {
  requireMock();
  if (outcome !== "paid" && outcome !== "cancelled") throw new BillingError(422, "نتیجه پرداخت معتبر نیست.");
  const db = getDb();
  return db.transaction(() => {
    const purchase = getPurchase(id, userId);
    if (!purchase) throw new BillingError(404, "خرید پیدا نشد.");
    if (purchase.provider !== "mock") throw new BillingError(409, "این خرید آزمایشی نیست.");
    // Terminal states cannot be reversed. Repeated callbacks never grant more credit.
    if (purchase.status !== "pending") return purchase;
    db.prepare(`UPDATE purchases SET status = ?, paid_at = ?, provider_reference = ?
      WHERE id = ? AND user_id = ? AND status = 'pending'`)
      .run(outcome, outcome === "paid" ? new Date().toISOString() : null,
        outcome === "paid" ? `mock-${id}` : null, id, userId);
    return getPurchase(id, userId)!;
  }).immediate();
}

function imageKind(bytes: Buffer): "jpg" | "png" | "webp" | null {
  if (bytes.length < 12 || bytes.length > RECEIPT_LIMIT) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  return null;
}

export function saveReceipt(id: string, userId: string, bytes: Buffer): Purchase {
  if (bytes.length > RECEIPT_LIMIT) throw new BillingError(422, "حجم فیش باید کمتر از ۴ مگابایت باشد.");
  const kind = imageKind(bytes);
  if (!kind) throw new BillingError(422, "فقط تصویر JPG، PNG یا WebP قابل قبول است.");
  const db = getDb();
  const purchase = getPurchase(id, userId);
  if (!purchase) throw new BillingError(404, "خرید پیدا نشد.");
  if (purchase.provider !== "manual") throw new BillingError(409, "برای این خرید بارگذاری فیش لازم نیست.");
  if (purchase.status !== "pending" && purchase.status !== "reviewing") {
    throw new BillingError(409, "وضعیت این خرید اجازه ثبت فیش نمی‌دهد.");
  }
  const name = `${purchase.id}.${kind}`;
  fs.mkdirSync(receiptDir, { recursive: true });
  const target = path.join(receiptDir, name);
  const temporary = path.join(receiptDir, `.${purchase.id}.${crypto.randomUUID()}.tmp`);
  fs.writeFileSync(temporary, bytes, { flag: "wx" });
  try {
    fs.renameSync(temporary, target);
  } catch (error) {
    fs.rmSync(temporary, { force: true });
    throw error;
  }
  for (const ext of ["jpg", "png", "webp"]) {
    if (ext !== kind) fs.rmSync(path.join(receiptDir, `${purchase.id}.${ext}`), { force: true });
  }
  const updated = db.prepare(`UPDATE purchases
    SET status = 'reviewing', receipt_name = ?, receipt_uploaded_at = ?
    WHERE id = ? AND user_id = ? AND provider = 'manual' AND status IN ('pending', 'reviewing')`)
    .run(name, new Date().toISOString(), id, userId);
  if (updated.changes !== 1) throw new BillingError(409, "وضعیت این خرید اجازه ثبت فیش نمی‌دهد.");
  return getPurchase(id, userId)!;
}

export function receiptFile(name: string | null): { file: string; type: string } | null {
  if (!name || !RECEIPT_NAME.test(name)) return null;
  const root = path.resolve(receiptDir);
  const file = path.resolve(root, name);
  if (file !== path.join(root, name)) return null;
  const ext = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
  const type = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
  return { file, type };
}

export function receiptIsStored(name: string | null) {
  const located = receiptFile(name);
  return Boolean(located && fs.existsSync(located.file));
}

// Server-operator command and the admin review page. Not a public payment API.
export function approveManualPurchase(id: string, reference: string): Purchase {
  reference = reference.trim();
  if (!reference || reference.length > 120) throw new BillingError(422, "شماره پیگیری بانکی معتبر نیست.");
  const db = getDb();
  return db.transaction(() => {
    const purchase = db.prepare("SELECT * FROM purchases WHERE id = ?").get(id) as Purchase | undefined;
    if (!purchase) throw new BillingError(404, "خرید پیدا نشد.");
    if (purchase.provider !== "manual") throw new BillingError(409, "این خرید کارت‌به‌کارت نیست.");
    const bankReference = `manual-${reference}`;
    if (purchase.status === "paid" && purchase.provider_reference === bankReference) return purchase;
    if (purchase.status !== "pending" && purchase.status !== "reviewing") {
      throw new BillingError(409, "این خرید قبلاً تعیین تکلیف شده است.");
    }
    if (db.prepare("SELECT id FROM purchases WHERE provider_reference = ?").get(bankReference)) {
      throw new BillingError(409, "این شماره پیگیری برای خرید دیگری ثبت شده است.");
    }
    db.prepare(`UPDATE purchases SET status = 'paid', paid_at = ?, provider_reference = ?
      WHERE id = ? AND status IN ('pending', 'reviewing')`)
      .run(new Date().toISOString(), bankReference, id);
    return getPurchase(id, purchase.user_id)!;
  }).immediate();
}

export function rejectManualPurchase(id: string): Purchase {
  const db = getDb();
  return db.transaction(() => {
    const purchase = db.prepare("SELECT * FROM purchases WHERE id = ?").get(id) as Purchase | undefined;
    if (!purchase) throw new BillingError(404, "خرید پیدا نشد.");
    if (purchase.provider !== "manual") throw new BillingError(409, "این خرید کارت‌به‌کارت نیست.");
    if (purchase.status === "cancelled") return purchase;
    if (purchase.status !== "reviewing") throw new BillingError(409, "فقط خرید در حال بررسی را می‌توان رد کرد.");
    db.prepare("UPDATE purchases SET status = 'cancelled' WHERE id = ? AND status = 'reviewing'").run(id);
    return getPurchase(id, purchase.user_id)!;
  }).immediate();
}
