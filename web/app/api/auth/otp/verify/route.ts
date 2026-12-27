import { cookies } from "next/headers";
import { createSession, ensureUser, latestChallenge, recordAttempt, supersedeChallenge } from "@/lib/db.ts";
import { logInfo, logWarn } from "@/lib/logger.ts";
import { codesMatch, hashCode, hashToken, isAdminOtp, newToken } from "@/lib/otp.ts";
import { cookieOptions, readOtpPhone } from "@/lib/session.ts";
import { OTP_COOKIE, OTP_MAX_ATTEMPTS, SESSION_COOKIE, SESSION_MS } from "@/lib/constants.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export async function POST(request: Request) {
  const phone = await readOtpPhone();
  if (!phone) {
    return Response.json({ error: "phone", message: "ابتدا شماره را وارد کنید." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as { code?: string } | null;
  const code = String(body?.code ?? "")
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/\D/g, "");
  if (!/^\d{5}$/.test(code)) {
    return Response.json({ error: "code", message: "کد پنج‌رقمی را وارد کنید." }, { status: 422 });
  }

  const admin = isAdminOtp(code);
  const challenge = latestChallenge(phone);
  if (!admin) {
    if (!challenge || Date.parse(challenge.expires_at) < Date.now()) {
      return Response.json({ error: "expired", message: "کد منقضی شده. دوباره درخواست کنید." }, { status: 401 });
    }
    if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
      supersedeChallenge(challenge.id);
      return Response.json({ error: "attempts", message: "تعداد تلاش تمام شد. کد تازه بگیرید." }, { status: 401 });
    }
    if (!codesMatch(challenge.code_hash, hashCode(phone, code))) {
      recordAttempt(challenge.id);
      logWarn("auth.login_failed", "Invalid OTP code", { phone });
      return Response.json({ error: "code", message: "کد درست نیست." }, { status: 401 });
    }
  }

  if (challenge) supersedeChallenge(challenge.id);
  const user = ensureUser(phone);
  const token = newToken();
  createSession(user.id, hashToken(token), new Date(Date.now() + SESSION_MS).toISOString());
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, cookieOptions(Math.floor(SESSION_MS / 1000), request));
  jar.delete(OTP_COOKIE);
  logInfo("auth.login_success", "User signed in", { userId: user.id, phone, admin });
  return Response.json({ ok: true });
}
