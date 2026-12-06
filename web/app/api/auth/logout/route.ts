import { cookies } from "next/headers";
import { deleteSession } from "@/lib/db.ts";
import { hashToken } from "@/lib/otp.ts";
import { cookieOptions } from "@/lib/session.ts";
import { SESSION_COOKIE } from "@/lib/constants.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) deleteSession(hashToken(token));
  // delete() omits Secure, so the browser keeps the HTTPS session cookie.
  jar.set(SESSION_COOKIE, "", cookieOptions(0, request));
  return Response.json({ ok: true });
}
