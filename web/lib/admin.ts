import { normalizeIranMobile } from "./phone.ts";
import { readSession } from "./session.ts";
import type { UserRow } from "./db.ts";

export function isAdminPhone(phone: string): boolean {
  const allowed = (process.env.ADMIN_PHONES ?? "")
    .split(/[,;\s]+/)
    .map((item) => normalizeIranMobile(item))
    .filter((item): item is string => Boolean(item));
  return allowed.includes(phone);
}

export async function requireAdmin(): Promise<UserRow | null> {
  const user = await readSession();
  if (!user || !isAdminPhone(user.phone)) return null;
  return user;
}
