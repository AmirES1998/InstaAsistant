import { cookies } from "next/headers";
import { findSessionUser, type UserRow } from "./db.ts";
import { hashToken } from "./otp.ts";
import { OTP_COOKIE, SESSION_COOKIE } from "./constants.ts";

export function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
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
