import { cookies } from "next/headers";
import { countRecentChallenges, issueChallenge } from "@/lib/db.ts";
import { hashCode, newCode, sendLoginCode } from "@/lib/otp.ts";
import { normalizeIranMobile } from "@/lib/phone.ts";
import { cookieOptions } from "@/lib/session.ts";
import { OTP_COOKIE, OTP_MAX_SENDS_PER_HOUR, OTP_TTL_MS } from "@/lib/constants.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { phone?: string } | null;
  const phone = normalizeIranMobile(String(body?.phone ?? ""));
  if (!phone) {
    return Response.json({ error: "phone", message: "شماره موبایل را کامل وارد کنید." }, { status: 422 });
  }

  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  if (countRecentChallenges(phone, since) >= OTP_MAX_SENDS_PER_HOUR) {
    return Response.json(
      { error: "rate", message: "تعداد درخواست کد زیاد است. یک ساعت دیگر دوباره امتحان کنید." },
      { status: 429 },
    );
  }

  const code = newCode();
  issueChallenge(phone, hashCode(phone, code), new Date(Date.now() + OTP_TTL_MS).toISOString());
  try {
    await sendLoginCode(phone, code);
  } catch {
    return Response.json({ error: "sms", message: "ارسال کد انجام نشد." }, { status: 502 });
  }

  const jar = await cookies();
  jar.set(OTP_COOKIE, phone, cookieOptions(10 * 60, request));
  return Response.json({ ok: true });
}
