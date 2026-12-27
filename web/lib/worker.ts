import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { failSearch, getSearchById } from "./db.ts";
import { logError, logInfo, logWarn } from "./logger.ts";
import { dbPath, mediaDir, rootDir } from "./paths.ts";

const running = new Set<string>();

export function startWorker(searchId: string): void {
  if (running.has(searchId)) return;
  const current = getSearchById(searchId);
  if (!current || current.status !== "queued") return;
  running.add(searchId);

  const python = path.join(rootDir, ".venv", "bin", "python");
  const command = fs.existsSync(python) ? python : "python3";
  const logPath = path.join(rootDir, "data", "worker.log");
  fs.mkdirSync(path.dirname(logPath), { recursive: true });
  const logFd = fs.openSync(logPath, "a");
  const child = spawn(command, [path.join(rootDir, "worker.py"), searchId], {
    cwd: rootDir,
    env: {
      ...process.env,
      INSTA_DB: dbPath,
      INSTA_MEDIA: mediaDir,
    },
    stdio: ["ignore", logFd, logFd],
  });
  fs.closeSync(logFd);
  logInfo("worker.spawned", `Spawned worker for search ${searchId}`, { searchId, pid: child.pid });

  child.on("exit", (code, signal) => {
    running.delete(searchId);
    const row = getSearchById(searchId);
    if (!row || row.status === "succeeded" || row.status === "failed" || row.status === "review") {
      logInfo("worker.exited", `Worker exited for search ${searchId}`, {
        searchId,
        code,
        signal,
        status: row?.status ?? null,
      });
      return;
    }
    const refund = !row.stage || row.stage === "queued" || row.stage === "hashtags";
    const message = refund
      ? "پردازش ناتمام ماند. سهمیه این جستجو برگردانده شد."
      : "پردازش ناتمام ماند.";
    logError("worker.crashed", `Worker exited prematurely for search ${searchId}`, {
      searchId,
      code,
      signal,
      stage: row.stage,
      refund,
    });
    failSearch(searchId, message, refund);
  });
}
