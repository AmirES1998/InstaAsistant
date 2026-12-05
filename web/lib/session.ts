import { cookies } from "next/headers";
import { findSessionUser, type UserRow } from "./db.ts";
import { hashToken } from "./otp.ts";
import { OTP_COOKIE, SESSION_COOKIE } from "./constants.ts";

export function cookieOptions(maxAge: number, request?: Request) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: cookieSecure(request),
    path: "/",
    maxAge,
  };
}

function cookieSecure(request?: Request): boolean {
  const forwarded = request?.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (forwarded === "https") return true;
  if (forwarded === "http") return false;
  if (request) return request.url.startsWith("https:");
  return process.env.NODE_ENV === "production";
}

export async function readSession(): Promise<UserRow | undefined> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return undefined;
  return findSessionUser(hashToken(token));
}

export async function readOtpPhone(): Promise<string | undefined> {
  const jar = await cookies();
  return jar.get(OTP_COOKIE)?.value;
}
