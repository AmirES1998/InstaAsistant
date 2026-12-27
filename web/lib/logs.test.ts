import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

test("writeJsonLog writes JSONL and readLogsSnapshot filters & normalizes nginx/worker/web logs", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "insta-logs-"));
  const previousLogDir = process.env.INSTA_LOG_DIR;
  const previousNginxLog = process.env.INSTA_NGINX_LOG;
  process.env.INSTA_LOG_DIR = tmpDir;
  process.env.INSTA_NGINX_LOG = path.join(tmpDir, "nginx.jsonl");

  try {
    const { writeJsonLog } = await import(`./logger.ts?t=${Date.now()}`);
    const { readLogsSnapshot } = await import(`./logs.ts?t=${Date.now()}`);

    writeJsonLog("info", "search.created", "Search 123 created", { searchId: "123" });
    writeJsonLog("error", "api.error", "Boom happened", { route: "/api/searches" });

    fs.writeFileSync(
      path.join(tmpDir, "worker.jsonl"),
      JSON.stringify({
        ts: "2026-12-10T12:00:00Z",
        level: "warn",
        service: "worker",
        event: "worker.recover",
        message: "Recovered 1 search",
        meta: { count: 1 },
      }) + "\n",
      "utf8",
    );

    fs.writeFileSync(
      path.join(tmpDir, "nginx.jsonl"),
      JSON.stringify({
        ts: "2026-12-10T12:01:00+00:00",
        service: "nginx",
        method: "POST",
        uri: "/api/searches",
        status: 502,
        bytes: 120,
        request_time: 0.42,
      }) + "\nnot-valid-json\n",
      "utf8",
    );

    const all = readLogsSnapshot({ limit: 50 });
    assert.equal(all.stats.total, 4);
    assert.equal(all.stats.error, 2);
    assert.equal(all.stats.warn, 1);
    assert.equal(all.stats.info, 1);
    assert.equal(all.sources.filter((s: { available: boolean }) => s.available).length, 3);

    const onlyErrors = readLogsSnapshot({ level: "error" });
    assert.equal(onlyErrors.logs.length, 2);

    const onlyWorker = readLogsSnapshot({ service: "worker" });
    assert.equal(onlyWorker.logs.length, 1);
    assert.equal(onlyWorker.logs[0].event, "worker.recover");

    const searchQuery = readLogsSnapshot({ q: "searchId" });
    assert.equal(searchQuery.logs.length, 1);
  } finally {
    if (previousLogDir === undefined) delete process.env.INSTA_LOG_DIR;
    else process.env.INSTA_LOG_DIR = previousLogDir;
    if (previousNginxLog === undefined) delete process.env.INSTA_NGINX_LOG;
    else process.env.INSTA_NGINX_LOG = previousNginxLog;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
