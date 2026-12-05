import crypto from "node:crypto";
import { getDb } from "./db.ts";
import { findPlan } from "./plans.ts";

export type Purchase = {
  id: string;
  user_id: string;
  plan_id: string;
  credits: number;
  amount_toman: number;
  provider: string;
  status: "pending" | "paid" | "cancelled";
  idempotency_key: string;
  provider_reference: string | null;
  created_at: string;
  paid_at: string | null;
};

export class BillingError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function mockPaymentEnabled() {
  return process.env.PAYMENT_DRIVER === "mock" && process.env.NODE_ENV !== "production";
}

function requireMock() {
  if (!mockPaymentEnabled()) throw new BillingError(503, "پرداخت آزمایشی در این محیط فعال نیست.");
}

export function getPurchase(id: string, userId: string): Purchase | undefined {
  return getDb().prepare("SELECT * FROM purchases WHERE id = ? AND user_id = ?")
    .get(id, userId) as Purchase | undefined;
}

export function listPurchases(userId: string): Purchase[] {
  return getDb().prepare("SELECT * FROM purchases WHERE user_id = ? ORDER BY created_at DESC LIMIT 100")
    .all(userId) as Purchase[];
}

export function createPurchase(userId: string, planId: string, key: string): Purchase {
  requireMock();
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
    const id = crypto.randomUUID();
    db.prepare(`INSERT INTO purchases
      (id, user_id, plan_id, credits, amount_toman, provider, status, idempotency_key, created_at)
      VALUES (?, ?, ?, ?, ?, 'mock', 'pending', ?, ?)`)
      .run(id, userId, plan.id, plan.credits, plan.amountToman, key, new Date().toISOString());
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
