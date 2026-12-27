import fs from "fs";
import path from "path";
import { dbPath } from "./paths.ts";

export type LogLevel = "info" | "warn" | "error";

export type JsonLogRecord = {
  ts: string;
  level: LogLevel;
  service: string;
  event: string;
  message: string;
  meta?: Record<string, unknown>;
};

export const logDir = process.env.INSTA_LOG_DIR || path.join(path.dirname(dbPath), "logs");
const MAX_LOG_BYTES = 10 * 1024 * 1024;

function rotateIfNeeded(filePath: string): void {
  try {
    const stat = fs.statSync(filePath);
    if (stat.size >= MAX_LOG_BYTES) {
      const backup = `${filePath}.1`;
      if (fs.existsSync(backup)) fs.unlinkSync(backup);
      fs.renameSync(filePath, backup);
    }
  } catch {
    // ignore missing or locked file during rotation
  }
}

export function serializeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return {
      name: err.name,
      message: err.message,
      stack: err.stack?.split("\n").slice(0, 6).join("\n"),
    };
  }
  return { message: String(err) };
}

export function writeJsonLog(
  level: LogLevel,
  event: string,
  message: string,
  meta?: Record<string, unknown>,
): JsonLogRecord {
  const record: JsonLogRecord = {
    ts: new Date().toISOString(),
    level,
    service: "web",
    event,
    message,
    ...(meta && Object.keys(meta).length > 0 ? { meta } : {}),
  };
  const line = JSON.stringify(record);

  try {
    fs.mkdirSync(logDir, { recursive: true });
    const filePath = path.join(logDir, "app.jsonl");
    rotateIfNeeded(filePath);
    fs.appendFileSync(filePath, `${line}\n`, "utf8");
  } catch {
    // never crash request handling if disk logging fails
  }

  if (process.env.NODE_ENV === "production" || process.env.INSTA_LOG_STDOUT === "1") {
    if (level === "error") console.error(line);
    else console.log(line);
  }

  return record;
}

export const logInfo = (event: string, message: string, meta?: Record<string, unknown>) =>
  writeJsonLog("info", event, message, meta);

export const logWarn = (event: string, message: string, meta?: Record<string, unknown>) =>
  writeJsonLog("warn", event, message, meta);

export const logError = (event: string, message: string, meta?: Record<string, unknown>) =>
  writeJsonLog("error", event, message, meta);

export function logApiError(route: string, err: unknown, meta?: Record<string, unknown>): void {
  logError("api.error", `${route} failed`, {
    route,
    ...meta,
    error: serializeError(err),
  });
}
