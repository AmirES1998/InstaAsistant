import crypto from "crypto";
import fs from "fs";
import path from "path";
import { rootDir } from "./paths.ts";

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET تنظیم نشده است");
  return value;
}

export function hashCode(phone: string, code: string): string {
  return crypto.createHmac("sha256", secret()).update(`${phone}:${code}`).digest("hex");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function newToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function newCode(): string {
  return crypto.randomInt(0, 100000).toString().padStart(5, "0");
}

export function codesMatch(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isAdminOtp(code: string): boolean {
  const expected = process.env.ADMIN_OTP ?? "";
  if (!/^\d{5}$/.test(expected)) return false;
  return codesMatch(expected, code);
}

export async function sendLoginCode(phone: string, code: string): Promise<void> {
  const driver = process.env.SMS_DRIVER || (process.env.NODE_ENV === "production" ? "" : "console");
  if (driver === "console") {
    const file = path.join(rootDir, "data", "dev-otp.log");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, `${new Date().toISOString()} ${phone} ${code}\n`);
    console.info(`OTP for ${phone} written to data/dev-otp.log`);
    return;
  }
  if (driver === "kavenegar") {
    const key = process.env.KAVENEGAR_API_KEY;
    const template = process.env.KAVENEGAR_TEMPLATE;
    if (!key || !template) throw new Error("Kavenegar تنظیم نشده است");
    const body = new URLSearchParams({
      receptor: phone.replace("+98", "0"),
      token: code,
      template,
    });
    const response = await fetch(`https://api.kavenegar.com/v1/${key}/verify/lookup.json`, {
      method: "POST",
      body,
    });
    if (!response.ok) throw new Error("ارسال پیامک ناموفق بود");
    return;
  }
  if (driver === "ippanel") {
    await sendIppanelPattern(phone, code);
    return;
  }
  throw new Error("ارسال پیامک تنظیم نشده است");
}

async function sendIppanelPattern(phone: string, code: string): Promise<void> {
  const key = process.env.IPPANEL_API_KEY;
  const pattern = process.env.IPPANEL_PATTERN_CODE;
  const sender = process.env.IPPANEL_FROM_NUMBER;
  const param = process.env.IPPANEL_PATTERN_PARAM || "code";
  if (!key || !pattern || !sender) throw new Error("IPPanel تنظیم نشده است");

  const base = (process.env.IPPANEL_BASE_URL || "https://edge.ippanel.com/v1/api").replace(/\/$/, "");
  const response = await fetch(`${base}/send`, {
    method: "POST",
    headers: {
      Authorization: key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      sending_type: "pattern",
      from_number: sender,
      code: pattern,
      recipients: [phone],
      params: { [param]: code },
    }),
  });
  const payload = (await response.json().catch(() => null)) as {
    meta?: { status?: boolean; message?: string };
  } | null;
  if (!response.ok || payload?.meta?.status === false) {
    console.error("IPPanel SMS failed", payload?.meta?.message ?? response.status);
    throw new Error("ارسال پیامک ناموفق بود");
  }
}
