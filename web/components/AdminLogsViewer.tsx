"use client";

import { useCallback, useEffect, useState } from "react";
import type { LogEntry, LogsSnapshot } from "@/lib/logs.ts";

const fa = new Intl.NumberFormat("fa-IR");

function when(value: string): string {
  const ts = Date.parse(value);
  if (!Number.isFinite(ts)) return value;
  return new Date(ts).toLocaleString("fa-IR", { timeZone: "Asia/Tehran" });
}

const levelLabel: Record<string, string> = {
  error: "خطا",
  warn: "هشدار",
  info: "اطلاع",
};

const levelBadgeClass: Record<string, string> = {
  error: "failed",
  warn: "queued",
  info: "succeeded",
};

export function AdminLogsViewer({ initial }: { initial: LogsSnapshot }) {
  const [data, setData] = useState<LogsSnapshot>(initial);
  const [service, setService] = useState("");
  const [level, setLevel] = useState("");
  const [q, setQ] = useState("");
  const [live, setLive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const fetchLogs = useCallback(async (opts?: { service?: string; level?: string; q?: string }) => {
    const s = opts?.service ?? service;
    const l = opts?.level ?? level;
    const query = opts?.q ?? q;
    const params = new URLSearchParams();
    if (s) params.set("service", s);
    if (l) params.set("level", l);
    if (query.trim()) params.set("q", query.trim());
    params.set("limit", "200");

    setLoading(true);
    try {
      const res = await fetch(`/api/admin/logs?${params.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as LogsSnapshot;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, [service, level, q]);

  useEffect(() => {
    if (!live) return;
    const id = window.setInterval(() => {
      void fetchLogs();
    }, 5000);
    return () => window.clearInterval(id);
  }, [live, fetchLogs]);

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    void fetchLogs();
  }

  function resetFilters() {
    setService("");
    setLevel("");
    setQ("");
    void fetchLogs({ service: "", level: "", q: "" });
  }

  function toggleMeta(entry: LogEntry) {
    setExpanded((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }));
  }

  const downloadParams = new URLSearchParams({ format: "jsonl", limit: "500" });
  if (service) downloadParams.set("service", service);
  if (level) downloadParams.set("level", level);
  if (q.trim()) downloadParams.set("q", q.trim());

  return (
    <>
      <div className="stats activity-stats">
        <div><b>{fa.format(data.stats.total)}</b><small>کل لاگ‌های اخیر</small></div>
        <div><b>{fa.format(data.stats.error)}</b><small>خطا</small></div>
        <div><b>{fa.format(data.stats.warn)}</b><small>هشدار</small></div>
        <div><b>{fa.format(data.stats.info)}</b><small>اطلاع</small></div>
      </div>

      <form className="activity-filter" onSubmit={onSubmit}>
        <label>
          سرویس
          <select
            className="field"
            value={service}
            onChange={(e) => {
              const next = e.target.value;
              setService(next);
              void fetchLogs({ service: next });
            }}
          >
            <option value="">همه</option>
            <option value="web">web (Next.js)</option>
            <option value="worker">worker (Python)</option>
            <option value="nginx">nginx</option>
          </select>
        </label>
        <label>
          سطح
          <select
            className="field"
            value={level}
            onChange={(e) => {
              const next = e.target.value;
              setLevel(next);
              void fetchLogs({ level: next });
            }}
          >
            <option value="">همه</option>
            <option value="error">خطا (error)</option>
            <option value="warn">هشدار (warn)</option>
            <option value="info">اطلاع (info)</option>
          </select>
        </label>
        <label>
          جستجو در لاگ
          <input
            className="field"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="event، مسیر API، searchId یا خطا"
          />
        </label>
        <button className="button" type="submit" disabled={loading}>
          {loading ? "در حال خواندن..." : "بروزرسانی"}
        </button>
        <button
          className="text-button"
          type="button"
          onClick={() => setLive((v) => !v)}
        >
          {live ? "پایش زنده: روشن" : "پایش زنده: خاموش"}
        </button>
        <a className="text-button" href={`/api/admin/logs?${downloadParams.toString()}`}>
          دانلود JSONL
        </a>
        {(service || level || q) && (
          <button className="text-button" type="button" onClick={resetFilters}>
            حذف فیلتر
          </button>
        )}
      </form>

      <section className="history-section">
        <div className="section-heading">
          <h2>منابع لاگ</h2>
          <span>{data.sources.filter((s) => s.available).length} از {data.sources.length} فعال</span>
        </div>
        <div className="review-list" style={{ marginBottom: "1rem" }}>
          {data.sources.map((src) => (
            <article className="review-card" key={src.service}>
              <div className="row">
                <span className="topic" dir="ltr">
                  {src.service} · <code>{src.path}</code>
                </span>
                <small>
                  <span className={`status-badge status-${src.available ? "succeeded" : "queued"}`}>
                    {src.available ? "فعال" : "هنوز ساخته نشده"}
                  </span>
                  {src.available ? ` ${fa.format(Math.ceil(src.bytes / 1024))} KB` : ""}
                </small>
              </div>
            </article>
          ))}
        </div>

        <div className="section-heading">
          <h2>رویدادهای JSON</h2>
          <span>{fa.format(data.logs.length)} مورد</span>
        </div>

        {data.logs.length ? (
          <div className="review-list">
            {data.logs.map((entry) => {
              const hasMeta = Object.keys(entry.meta).length > 0;
              const isOpen = !!expanded[entry.id];
              return (
                <article className="review-card" key={entry.id}>
                  <div className="row">
                    <span className="topic" dir="ltr">
                      <span className={`status-badge status-${levelBadgeClass[entry.level] ?? "queued"}`}>
                        {levelLabel[entry.level] ?? entry.level}
                      </span>{" "}
                      <strong>[{entry.service}]</strong> {entry.event}
                    </span>
                    <small>{when(entry.ts)}</small>
                  </div>
                  <p className="fine" dir="ltr" style={{ marginTop: "0.35rem", wordBreak: "break-word" }}>
                    {entry.message}
                  </p>
                  {hasMeta && (
                    <div style={{ marginTop: "0.35rem" }}>
                      <button
                        className="text-button"
                        type="button"
                        onClick={() => toggleMeta(entry)}
                      >
                        {isOpen ? "بستن جزئیات JSON" : "نمایش جزئیات JSON"}
                      </button>
                      {isOpen && (
                        <pre
                          dir="ltr"
                          style={{
                            marginTop: "0.5rem",
                            padding: "0.75rem",
                            borderRadius: "8px",
                            background: "rgba(0,0,0,0.06)",
                            overflowX: "auto",
                            fontSize: "0.8rem",
                            lineHeight: 1.45,
                          }}
                        >
                          {JSON.stringify(entry.meta, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">
            <h3>لاگی با این فیلتر پیدا نشد</h3>
            <p>فیلترها را تغییر بده یا منتظر ثبت رویداد جدید بمان.</p>
          </div>
        )}
      </section>
    </>
  );
}
