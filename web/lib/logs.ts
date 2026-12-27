import fs from "fs";
import path from "path";
import { logDir, type LogLevel } from "./logger.ts";

export type LogEntry = {
  id: string;
  ts: string;
  level: LogLevel;
  service: string;
  event: string;
  message: string;
  meta: Record<string, unknown>;
};

export type LogSourceInfo = {
  service: string;
  path: string;
  available: boolean;
  bytes: number;
};

export type LogStats = {
  total: number;
  error: number;
  warn: number;
  info: number;
  byService: Record<string, number>;
};

export type LogsSnapshot = {
  logs: LogEntry[];
  stats: LogStats;
  sources: LogSourceInfo[];
};

const TAIL_BYTES = 512 * 1024;
const LEVELS = new Set<LogLevel>(["info", "warn", "error"]);

function resolveNginxLogPath(): string {
  if (process.env.INSTA_NGINX_LOG) return process.env.INSTA_NGINX_LOG;
  const local = path.join(logDir, "nginx.jsonl");
  if (fs.existsSync(local)) return local;
  const system = "/var/log/nginx/instaassistant.access.jsonl";
  if (fs.existsSync(system)) return system;
  return local;
}

function readTailLines(filePath: string): { lines: string[]; available: boolean; bytes: number } {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size === 0) {
      return { lines: [], available: true, bytes: 0 };
    }
    const readSize = Math.min(stat.size, TAIL_BYTES);
    const start = stat.size - readSize;
    const buffer = Buffer.allocUnsafe(readSize);
    const fd = fs.openSync(filePath, "r");
    try {
      fs.readSync(fd, buffer, 0, readSize, start);
    } finally {
      fs.closeSync(fd);
    }
    const text = buffer.toString("utf8");
    const rawLines = text.split(/\r?\n/);
    // If we started mid-line, drop the partial first line
    if (start > 0 && rawLines.length > 0) rawLines.shift();
    return {
      lines: rawLines.filter((line) => line.trim().length > 0),
      available: true,
      bytes: stat.size,
    };
  } catch {
    return { lines: [], available: false, bytes: 0 };
  }
}

function normalizeLevel(value: unknown, status?: unknown): LogLevel {
  if (typeof value === "string" && LEVELS.has(value as LogLevel)) {
    return value as LogLevel;
  }
  const code = typeof status === "number" ? status : Number(status);
  if (Number.isFinite(code)) {
    if (code >= 500) return "error";
    if (code >= 400) return "warn";
  }
  return "info";
}

function parseLine(line: string, defaultService: string, index: number): LogEntry | null {
  try {
    const raw = JSON.parse(line) as Record<string, unknown>;
    if (!raw || typeof raw !== "object") return null;

    const service = typeof raw.service === "string" && raw.service ? raw.service : defaultService;
    const ts = typeof raw.ts === "string" && raw.ts
      ? raw.ts
      : typeof raw.time_iso8601 === "string"
        ? raw.time_iso8601
        : new Date(0).toISOString();

    const level = normalizeLevel(raw.level, raw.status);

    let event = typeof raw.event === "string" && raw.event ? raw.event : "";
    let message = typeof raw.message === "string" && raw.message ? raw.message : "";
    let meta: Record<string, unknown> =
      raw.meta && typeof raw.meta === "object" && !Array.isArray(raw.meta)
        ? (raw.meta as Record<string, unknown>)
        : {};

    if (service === "nginx" && !event) {
      event = "http.request";
      const method = typeof raw.method === "string" ? raw.method : "";
      const uri = typeof raw.uri === "string" ? raw.uri : "";
      const status = raw.status ?? "";
      message = message || `${method} ${uri} -> ${status}`.trim();
      const { ts: _ts, level: _lvl, service: _svc, event: _ev, message: _msg, ...rest } = raw;
      meta = { ...rest, ...meta };
    } else if (Object.keys(meta).length === 0) {
      const { ts: _ts, level: _lvl, service: _svc, event: _ev, message: _msg, ...rest } = raw;
      meta = rest;
    }

    return {
      id: `${service}-${ts}-${index}`,
      ts,
      level,
      service,
      event: event || "log",
      message: message || event || "—",
      meta,
    };
  } catch {
    return null;
  }
}

export function readLogsSnapshot(options: {
  service?: string;
  level?: string;
  q?: string;
  limit?: number;
} = {}): LogsSnapshot {
  const limit = Math.min(Math.max(Number(options.limit) || 200, 1), 500);
  const serviceFilter = (options.service ?? "").trim();
  const levelFilter = LEVELS.has(options.level as LogLevel) ? (options.level as LogLevel) : "";
  const query = (options.q ?? "").trim().toLowerCase();

  const sourceDefs = [
    { service: "web", path: path.join(logDir, "app.jsonl") },
    { service: "worker", path: path.join(logDir, "worker.jsonl") },
    { service: "nginx", path: resolveNginxLogPath() },
  ];

  const sources: LogSourceInfo[] = [];
  const allEntries: LogEntry[] = [];

  for (const src of sourceDefs) {
    const { lines, available, bytes } = readTailLines(src.path);
    sources.push({ service: src.service, path: src.path, available, bytes });
    for (let i = 0; i < lines.length; i++) {
      const entry = parseLine(lines[i], src.service, i);
      if (entry) allEntries.push(entry);
    }
  }

  allEntries.sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));

  const stats: LogStats = {
    total: allEntries.length,
    error: 0,
    warn: 0,
    info: 0,
    byService: {},
  };

  for (const entry of allEntries) {
    stats[entry.level] += 1;
    stats.byService[entry.service] = (stats.byService[entry.service] ?? 0) + 1;
  }

  const filtered = allEntries.filter((entry) => {
    if (serviceFilter && entry.service !== serviceFilter) return false;
    if (levelFilter && entry.level !== levelFilter) return false;
    if (query) {
      const haystack = `${entry.service} ${entry.event} ${entry.message} ${JSON.stringify(entry.meta)}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  return {
    logs: filtered.slice(0, limit),
    stats,
    sources,
  };
}
