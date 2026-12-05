import { getDb } from "./db.ts";
import { normalizeIranMobile } from "./phone.ts";

export type ActivityKind = "join" | "login" | "search" | "purchase";

export type ActivityEvent = {
  id: string;
  kind: ActivityKind;
  at: string;
  phone: string;
  title: string;
  status: string;
};

export type ActivityAccount = {
  phone: string;
  searches_used: number;
  created_at: string;
  last_at: string | null;
  paid_credits: number;
  logins: number;
  searches: number;
  purchases: number;
  events: ActivityEvent[];
};

export type ActivitySnapshot = {
  phone: string;
  kind: ActivityKind | "";
  users: number;
  searches: number;
  paid: number;
  logins: number;
  accounts: ActivityAccount[];
};

const KINDS = new Set<ActivityKind>(["join", "login", "search", "purchase"]);

function phoneParam(input: string): { clause: string; value: string } | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const exact = normalizeIranMobile(trimmed);
  if (exact) return { clause: "phone = ?", value: exact };
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 3) return null;
  return { clause: "phone LIKE ?", value: `%${digits}%` };
}

export function activitySnapshot(filter: { phone?: string; kind?: string } = {}): ActivitySnapshot {
  const db = getDb();
  const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
  const kind = KINDS.has(filter.kind as ActivityKind) ? filter.kind as ActivityKind : "";
  const phone = phoneParam(filter.phone ?? "");
  const where: string[] = [];
  const params: string[] = [];
  if (phone) { where.push(phone.clause); params.push(phone.value); }
  if (kind) { where.push("kind = ?"); params.push(kind); }
  const events = db.prepare(`
    SELECT kind, id, at, phone, title, status FROM (
      SELECT 'join' AS kind, id, created_at AS at, phone, '' AS title, '' AS status FROM users
      UNION ALL
      SELECT 'login', sessions.id, sessions.created_at, users.phone, '', ''
        FROM sessions JOIN users ON users.id = sessions.user_id
      UNION ALL
      SELECT 'search', searches.id, searches.created_at, users.phone, searches.topic, searches.status
        FROM searches JOIN users ON users.id = searches.user_id
      UNION ALL
      SELECT 'purchase', purchases.id, purchases.created_at, users.phone, purchases.plan_id, purchases.status
        FROM purchases JOIN users ON users.id = purchases.user_id
    )
    ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
    ORDER BY at DESC
    LIMIT 400
  `).all(...params) as ActivityEvent[];

  const accountWhere = phone ? `WHERE ${phone.clause}` : "";
  let accounts = db.prepare(`
    SELECT users.phone, users.searches_used, users.created_at,
      (SELECT MAX(created_at) FROM searches WHERE user_id = users.id) AS last_at,
      (SELECT COALESCE(SUM(credits), 0) FROM purchases WHERE user_id = users.id AND status = 'paid') AS paid_credits,
      (SELECT COUNT(*) FROM sessions WHERE user_id = users.id) AS logins,
      (SELECT COUNT(*) FROM searches WHERE user_id = users.id) AS searches,
      (SELECT COUNT(*) FROM purchases WHERE user_id = users.id) AS purchases
    FROM users
    ${accountWhere}
    ORDER BY COALESCE(last_at, users.created_at) DESC
    LIMIT 200
  `).all(...(phone ? [phone.value] : [])) as Omit<ActivityAccount, "events">[];

  const grouped = new Map<string, ActivityEvent[]>();
  for (const event of events.filter((row) => KINDS.has(row.kind))) {
    const list = grouped.get(event.phone) ?? [];
    list.push(event);
    grouped.set(event.phone, list);
  }
  if (kind) accounts = accounts.filter((account) => grouped.has(account.phone));

  return {
    phone: filter.phone?.trim() ?? "",
    kind,
    users: count("SELECT COUNT(*) AS n FROM users"),
    searches: count("SELECT COUNT(*) AS n FROM searches"),
    paid: count("SELECT COUNT(*) AS n FROM purchases WHERE status = 'paid'"),
    logins: count("SELECT COUNT(*) AS n FROM sessions"),
    accounts: accounts.map((account) => ({ ...account, events: grouped.get(account.phone) ?? [] })),
  };
}
