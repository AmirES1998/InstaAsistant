import crypto from "crypto";
import { logError, logInfo } from "./logger.ts";
import fs from "fs";
import http from "node:http";
import https from "node:https";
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
    if (!response.ok) {
      logError("otp.sms_failed", "Kavenegar SMS failed", { driver: "kavenegar", status: response.status });
      throw new Error("ارسال پیامک ناموفق بود");
    }
    logInfo("otp.sent", "OTP sent via Kavenegar", { driver: "kavenegar", phone });
    return;
  }
  if (driver === "ippanel") {
    await sendIppanelPattern(phone, code);
    logInfo("otp.sent", "OTP sent via IPPanel", { driver: "ippanel", phone });
    return;
  }
  if (driver === "relay") {
    await sendViaRelay(phone, code);
    logInfo("otp.sent", "OTP sent via relay", { driver: "relay", phone });
    return;
  }
  throw new Error("ارسال پیامک تنظیم نشده است");
}

async function sendViaRelay(phone: string, code: string): Promise<void> {
  const rawUrl = process.env.OTP_RELAY_URL?.trim();
  const token = process.env.OTP_RELAY_TOKEN?.trim();
  if (!rawUrl || !token) throw new Error("واسط پیامک تنظیم نشده است");
  if (!/^[a-f0-9]{64}$/i.test(token)) throw new Error("توکن واسط پیامک نامعتبر است");
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("آدرس واسط پیامک نامعتبر است");
  }
  if (
    url.protocol !== "https:" ||
    !url.hostname ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error("آدرس واسط پیامک باید https و بدون پارامتر باشد");
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "X-Relay-Token": token,
        "X-Request-ID": crypto.randomUUID(),
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ phone, code }),
      redirect: "manual",
      signal: AbortSignal.timeout(25000),
    });
  } catch (error) {
    logError("otp.sms_failed", "OTP relay request failed", {
      driver: "relay",
      error: error instanceof Error ? error.name : "unknown",
    });
    throw new Error("ارسال پیامک ناموفق بود");
  }

  const body = await response.text().catch(() => "");
  const payload = parseRelayResponse(body);
  if (response.status !== 200 || payload?.ok !== true) {
    logError("otp.sms_failed", "OTP relay rejected request", {
      driver: "relay",
      status: response.status,
      detail: typeof payload?.error === "string" ? payload.error : null,
    });
    throw new Error("ارسال پیامک ناموفق بود");
  }
}

function parseRelayResponse(body: string): { ok?: boolean; error?: string } | null {
  try {
    return JSON.parse(body) as { ok?: boolean; error?: string };
  } catch {
    return null;
  }
}

async function sendIppanelPattern(phone: string, code: string): Promise<void> {
  const key = process.env.IPPANEL_API_KEY;
  const pattern = process.env.IPPANEL_PATTERN_CODE;
  const sender = process.env.IPPANEL_FROM_NUMBER;
  const param = process.env.IPPANEL_PATTERN_PARAM || "code";
  if (!key || !pattern || !sender) throw new Error("IPPanel تنظیم نشده است");

  const base = (process.env.IPPANEL_BASE_URL || "https://edge.ippanel.com/v1/api").replace(/\/$/, "");
  const response = await postJson(`${base}/send`, {
    Authorization: key,
    "Content-Type": "application/json",
  }, JSON.stringify({
    sending_type: "pattern",
    from_number: sender,
    code: pattern,
    recipients: [phone],
    params: { [param]: code },
  }));
  const payload = parseJson(response.body);
  if (response.status < 200 || response.status >= 300 || payload?.meta?.status === false) {
    logError("otp.sms_failed", "IPPanel SMS failed", {
      driver: "ippanel",
      status: response.status,
      detail: payload?.meta?.message ?? null,
    });
    console.error("IPPanel SMS failed", payload?.meta?.message ?? response.status);
    throw new Error("ارسال پیامک ناموفق بود");
  }
}

function parseJson(body: string): { meta?: { status?: boolean; message?: string } } | null {
  try {
    return JSON.parse(body) as { meta?: { status?: boolean; message?: string } };
  } catch {
    return null;
  }
}

function postJson(url: string, headers: Record<string, string>, body: string): Promise<{ status: number; body: string }> {
  const proxy = ippanelProxy();
  if (!proxy) return nodeRequest(url, headers, body);
  return proxiedRequest(url, headers, body, proxy);
}

function ippanelProxy(): URL | null {
  const raw = process.env.IPPANEL_PROXY_URL?.trim();
  if (!raw) return null;
  const proxy = new URL(raw);
  if (proxy.protocol !== "http:") throw new Error("پروکسی پیامک باید http باشد");
  return proxy;
}

function nodeRequest(url: string, headers: Record<string, string>, body: string): Promise<{ status: number; body: string }> {
  const target = new URL(url);
  return new Promise((resolve, reject) => {
    const req = https.request(target, { method: "POST", headers }, (res) => collect(res, resolve, reject));
    req.on("error", reject);
    req.end(body);
  });
}

function proxiedRequest(
  url: string,
  headers: Record<string, string>,
  body: string,
  proxy: URL,
): Promise<{ status: number; body: string }> {
  const target = new URL(url);
  const proxyHeaders: Record<string, string> = {};
  if (proxy.username) {
    const user = decodeURIComponent(proxy.username);
    const password = decodeURIComponent(proxy.password);
    proxyHeaders["Proxy-Authorization"] = `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`;
  }
  return new Promise((resolve, reject) => {
    const connect = http.request({
      host: proxy.hostname,
      port: proxy.port || 80,
      method: "CONNECT",
      path: `${target.hostname}:443`,
      headers: proxyHeaders,
    });
    connect.on("connect", (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy();
        reject(new Error(`proxy ${res.statusCode ?? "closed"}`));
        return;
      }
      const options = {
        host: target.hostname,
        servername: target.hostname,
        path: `${target.pathname}${target.search}`,
        method: "POST",
        headers,
        socket,
        agent: false,
      } as https.RequestOptions;
      const req = https.request(options, (response) => collect(response, resolve, reject));
      req.on("error", reject);
      req.end(body);
    });
    connect.on("error", reject);
    connect.end();
  });
}

function collect(
  res: http.IncomingMessage,
  resolve: (value: { status: number; body: string }) => void,
  reject: (reason: Error) => void,
): void {
  const chunks: Buffer[] = [];
  res.on("data", (chunk: Buffer) => chunks.push(chunk));
  res.on("end", () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString("utf8") }));
  res.on("error", reject);
}
