import { cookies } from "next/headers";
import { deleteSession } from "@/lib/db.ts";
import { hashToken } from "@/lib/otp.ts";
import { SESSION_COOKIE } from "@/lib/constants.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) deleteSession(hashToken(token));
  jar.delete(SESSION_COOKIE);
  return Response.json({ ok: true });
}
