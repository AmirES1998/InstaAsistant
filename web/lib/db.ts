import crypto from "crypto";
import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import { QUOTA_LIMIT } from "./constants.ts";
import { dbPath, rootDir } from "./paths.ts";

export type UserRow = {
  id: string;
  phone: string;
  searches_used: number;
  created_at: string;
};

export type SearchRow = {
  id: string;
  user_id: string;
  topic: string;
  status: "queued" | "running" | "review" | "succeeded" | "failed";
  stage: string | null;
  hashtags: string | null;
  brief: string | null;
  error: string | null;
  idempotency_key: string;
  quota_refunded: number;
  tier: "free" | "paid";
  created_at: string;
  updated_at: string;
};

export type ReelRow = {
  id: string;
  search_id: string;
  rank: number;
  url: string;
  image_name: string | null;
  caption: string | null;
  title: string | null;
  owner: string | null;
  tag: string | null;
  views: number;
  likes: number;
  comments: number;
  published_on: string | null;
  virality_score: number;
  analysis: string | null;
};

export type ReserveResult =
  | { ok: true; created: boolean; search: SearchRow }
  | { ok: false; error: "quota" }
  | { ok: false; error: "active"; searchId: string };

let database: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!database) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const next = new Database(dbPath);
    try {
      next.pragma("journal_mode = WAL");
      next.pragma("busy_timeout = 5000");
      next.exec(fs.readFileSync(path.join(rootDir, "schema.sql"), "utf8"));
      migratePurchases(next);
      migrateSearchTier(next);
      next.exec("CREATE INDEX IF NOT EXISTS idx_purchases_review ON purchases (status, receipt_uploaded_at)");
      database = next;
    } catch (error) {
      next.close();
      throw error;
    }
  }
  return database;
}

export function migrateSearchTier(db: Database.Database) {
  const names = new Set(
    (db.prepare("PRAGMA table_info(searches)").all() as { name: string }[]).map((column) => column.name),
  );
  if (!names.size || names.has("tier")) return;
  db.exec("ALTER TABLE searches ADD COLUMN tier TEXT NOT NULL DEFAULT 'free'");
  const users = db.prepare("SELECT DISTINCT user_id FROM searches").all() as { user_id: string }[];
  const kept = db.prepare(
    `SELECT id FROM searches WHERE user_id = ? AND quota_refunded = 0 ORDER BY created_at ASC`,
  );
  const markPaid = db.prepare("UPDATE searches SET tier = 'paid' WHERE id = ?");
  for (const user of users) {
    const rows = kept.all(user.user_id) as { id: string }[];
    for (const row of rows.slice(QUOTA_LIMIT)) markPaid.run(row.id);
  }
}

// Keep the rebuilt table aligned with the purchases definition in schema.sql.
export function migratePurchases(db: Database.Database) {
  const existing = db.prepare(
    "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'purchases'",
  ).get() as { sql: string } | undefined;
  if (!existing) return;
  const names = new Set(
    (db.prepare("PRAGMA table_info(purchases)").all() as { name: string }[]).map((column) => column.name),
  );
  const ready = names.has("receipt_name")
    && names.has("receipt_uploaded_at")
    && existing.sql.includes("'reviewing'")
    && existing.sql.includes("amount_toman >= 0");
  if (ready) return;
  const receiptName = names.has("receipt_name") ? "receipt_name" : "NULL";
  const receiptAt = names.has("receipt_uploaded_at") ? "receipt_uploaded_at" : "NULL";
  const upgrade = db.transaction(() => {
    db.exec("DROP TABLE IF EXISTS purchases_next");
    db.exec(`CREATE TABLE purchases_next (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      plan_id TEXT NOT NULL,
      credits INTEGER NOT NULL CHECK (credits > 0),
      amount_toman INTEGER NOT NULL CHECK (amount_toman >= 0),
      provider TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'paid', 'cancelled')),
      idempotency_key TEXT NOT NULL,
      provider_reference TEXT UNIQUE,
      receipt_name TEXT,
      receipt_uploaded_at TEXT,
      created_at TEXT NOT NULL,
      paid_at TEXT,
      UNIQUE (user_id, idempotency_key)
    )`);
    db.exec(`INSERT INTO purchases_next (
      id, user_id, plan_id, credits, amount_toman, provider, status, idempotency_key,
      provider_reference, receipt_name, receipt_uploaded_at, created_at, paid_at
    ) SELECT
      id, user_id, plan_id, credits, amount_toman, provider, status, idempotency_key,
      provider_reference, ${receiptName}, ${receiptAt}, created_at, paid_at
    FROM purchases`);
    db.exec("DROP TABLE purchases");
    db.exec("ALTER TABLE purchases_next RENAME TO purchases");
    db.exec("CREATE INDEX IF NOT EXISTS idx_purchases_user_status ON purchases (user_id, status)");
    db.exec("CREATE INDEX IF NOT EXISTS idx_purchases_review ON purchases (status, receipt_uploaded_at)");
  });
  upgrade();
}

function stamp(): string {
  return new Date().toISOString();
}

export function findUserByPhone(phone: string): UserRow | undefined {
  return getDb().prepare("SELECT * FROM users WHERE phone = ?").get(phone) as UserRow | undefined;
}

export function findUserById(id: string): UserRow | undefined {
  return getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
}

export function ensureUser(phone: string): UserRow {
  const existing = findUserByPhone(phone);
  if (existing) return existing;
  const row: UserRow = {
    id: crypto.randomUUID(),
    phone,
    searches_used: 0,
    created_at: stamp(),
  };
  getDb()
    .prepare("INSERT INTO users (id, phone, searches_used, created_at) VALUES (?, ?, 0, ?)")
    .run(row.id, row.phone, row.created_at);
  return row;
}

export function countRecentChallenges(phone: string, sinceIso: string): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS count FROM otp_challenges WHERE phone = ? AND created_at >= ?")
    .get(phone, sinceIso) as { count: number };
  return row.count;
}

export function issueChallenge(phone: string, codeHash: string, expiresAt: string): void {
  const db = getDb();
  const write = db.transaction(() => {
    db.prepare("UPDATE otp_challenges SET superseded = 1 WHERE phone = ? AND superseded = 0").run(phone);
    db.prepare(
      `INSERT INTO otp_challenges
        (id, phone, code_hash, expires_at, attempts, superseded, created_at)
       VALUES (?, ?, ?, ?, 0, 0, ?)`,
    ).run(crypto.randomUUID(), phone, codeHash, expiresAt, stamp());
    db.prepare("DELETE FROM otp_challenges WHERE created_at < ?").run(
      new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    );
  });
  write();
}

export function latestChallenge(phone: string): {
  id: string;
  code_hash: string;
  expires_at: string;
  attempts: number;
} | undefined {
  return getDb()
    .prepare(
      `SELECT id, code_hash, expires_at, attempts
       FROM otp_challenges
       WHERE phone = ? AND superseded = 0
       ORDER BY created_at DESC
       LIMIT 1`,
    )
    .get(phone) as { id: string; code_hash: string; expires_at: string; attempts: number } | undefined;
}

export function recordAttempt(id: string): void {
  getDb().prepare("UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ?").run(id);
}

export function supersedeChallenge(id: string): void {
  getDb().prepare("UPDATE otp_challenges SET superseded = 1 WHERE id = ?").run(id);
}

export function createSession(userId: string, tokenHash: string, expiresAt: string): void {
  getDb()
    .prepare("INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(crypto.randomUUID(), userId, tokenHash, expiresAt, stamp());
}

export function findSessionUser(tokenHash: string): UserRow | undefined {
  const row = getDb()
    .prepare(
      `SELECT users.*
       FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ?`,
    )
    .get(tokenHash, stamp()) as UserRow | undefined;
  return row;
}

export function deleteSession(tokenHash: string): void {
  getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
}

export function reserveSearch(userId: string, topic: string, idempotencyKey: string): ReserveResult {
  const db = getDb();
  const run = db.transaction((): ReserveResult => {
    const existing = db
      .prepare("SELECT * FROM searches WHERE user_id = ? AND idempotency_key = ?")
      .get(userId, idempotencyKey) as SearchRow | undefined;
    if (existing) return { ok: true, created: false, search: existing };

    const active = db
      .prepare(
        "SELECT id FROM searches WHERE user_id = ? AND status IN ('queued', 'running', 'review') LIMIT 1",
      )
      .get(userId) as { id: string } | undefined;
    if (active) return { ok: false, error: "active", searchId: active.id };

    const updated = db
      .prepare(`UPDATE users SET searches_used = searches_used + 1
          WHERE id = ? AND searches_used < ? + (
            SELECT COALESCE(SUM(credits), 0) FROM purchases
            WHERE user_id = users.id AND status = 'paid'
          )`)
      .run(userId, QUOTA_LIMIT);
    if (updated.changes !== 1) return { ok: false, error: "quota" };

    const createdAt = stamp();
    const id = crypto.randomUUID();
    const freeUsed = db
      .prepare(
        `SELECT COUNT(*) AS n FROM searches
         WHERE user_id = ? AND tier = 'free' AND quota_refunded = 0`,
      )
      .get(userId) as { n: number };
    const tier = freeUsed.n < QUOTA_LIMIT ? "free" : "paid";
    db.prepare(
      `INSERT INTO searches (
        id, user_id, topic, status, stage, hashtags, brief, error,
        idempotency_key, quota_refunded, tier, created_at, updated_at
      ) VALUES (?, ?, ?, 'queued', 'queued', NULL, NULL, NULL, ?, 0, ?, ?, ?)`,
    ).run(id, userId, topic, idempotencyKey, tier, createdAt, createdAt);

    const search = db.prepare("SELECT * FROM searches WHERE id = ?").get(id) as SearchRow;
    return { ok: true, created: true, search };
  });
  return run();
}

export function confirmHashtags(
  searchId: string,
  userId: string,
  hashtags: string[],
): { ok: true; search: SearchRow } | { ok: false; error: "missing" | "state" } {
  const db = getDb();
  const run = db.transaction((): { ok: true; search: SearchRow } | { ok: false; error: "missing" | "state" } => {
    const row = db
      .prepare("SELECT * FROM searches WHERE id = ? AND user_id = ?")
      .get(searchId, userId) as SearchRow | undefined;
    if (!row) return { ok: false, error: "missing" };
    if (row.status === "queued" || row.status === "running") return { ok: true, search: row };
    if (row.status !== "review") return { ok: false, error: "state" };
    const updatedAt = stamp();
    const updated = db
      .prepare(
        `UPDATE searches
         SET hashtags = ?, status = 'queued', stage = 'hashtags', error = NULL, updated_at = ?
         WHERE id = ? AND status = 'review'`,
      )
      .run(JSON.stringify(hashtags), updatedAt, searchId);
    const search = db.prepare("SELECT * FROM searches WHERE id = ?").get(searchId) as SearchRow;
    if (!updated.changes) {
      if (search.status === "queued" || search.status === "running") return { ok: true, search };
      return { ok: false, error: "state" };
    }
    return { ok: true, search };
  });
  return run();
}

export function getSearchForUser(id: string, userId: string): SearchRow | undefined {
  return getDb()
    .prepare("SELECT * FROM searches WHERE id = ? AND user_id = ?")
    .get(id, userId) as SearchRow | undefined;
}

export function getSearchById(id: string): SearchRow | undefined {
  return getDb().prepare("SELECT * FROM searches WHERE id = ?").get(id) as SearchRow | undefined;
}

export function listSearches(userId: string): SearchRow[] {
  return getDb()
    .prepare("SELECT * FROM searches WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId) as SearchRow[];
}

export function listReels(searchId: string): ReelRow[] {
  return getDb()
    .prepare("SELECT * FROM reels WHERE search_id = ? ORDER BY rank ASC")
    .all(searchId) as ReelRow[];
}

export function findReel(searchId: string, reelId: string, userId: string): ReelRow | undefined {
  return getDb()
    .prepare(
      `SELECT reels.*
       FROM reels
       JOIN searches ON searches.id = reels.search_id
       WHERE reels.search_id = ? AND reels.id = ? AND searches.user_id = ?`,
    )
    .get(searchId, reelId, userId) as ReelRow | undefined;
}

export function failSearch(searchId: string, message: string, refund: boolean): void {
  const db = getDb();
  const run = db.transaction(() => {
    const row = db
      .prepare("SELECT user_id, status, quota_refunded FROM searches WHERE id = ?")
      .get(searchId) as { user_id: string; status: string; quota_refunded: number } | undefined;
    if (!row || row.status === "succeeded" || row.status === "failed") return;
    const updatedAt = stamp();
    if (refund && row.quota_refunded === 0) {
      db.prepare("UPDATE users SET searches_used = searches_used - 1 WHERE id = ? AND searches_used > 0").run(
        row.user_id,
      );
      db.prepare(
        "UPDATE searches SET status = 'failed', error = ?, quota_refunded = 1, updated_at = ? WHERE id = ?",
      ).run(message, updatedAt, searchId);
      return;
    }
    db.prepare("UPDATE searches SET status = 'failed', error = ?, updated_at = ? WHERE id = ?").run(
      message,
      updatedAt,
      searchId,
    );
  });
  run();
}

export function purchasedCredits(userId: string): number {
  const row = getDb().prepare(
    "SELECT COALESCE(SUM(credits), 0) AS credits FROM purchases WHERE user_id = ? AND status = 'paid'",
  ).get(userId) as { credits: number };
  return row.credits;
}
