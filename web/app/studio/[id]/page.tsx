"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ReelCard, type ReelView } from "@/components/ReelCard.tsx";
import { TopBar } from "@/components/TopBar.tsx";

type SearchView = {
  id: string;
  topic: string;
  status: "queued" | "running" | "succeeded" | "failed";
  stage: string | null;
  error: string | null;
  hashtags: string[];
  brief: { summary: string; patterns: string[] } | null;
  reels?: ReelView[];
};

const STEPS = [
  ["hashtags", "هشتگ"],
  ["scrape", "جمع‌آوری ریلز"],
  ["rank", "رتبه‌بندی"],
  ["analyze", "تحلیل ویدیو"],
] as const;

const ORDER = ["queued", "hashtags", "scrape", "rank", "analyze", "done"];

function stepClass(step: string, stage: string | null): string {
  const current = ORDER.indexOf(stage || "queued");
  const index = ORDER.indexOf(step);
  if (index < current) return "is-done";
  if (index === current) return "is-current";
  return "";
}

function stepLabel(step: string, stage: string | null): string {
  const state = stepClass(step, stage);
  if (state === "is-done") return "انجام شد";
  if (state === "is-current") return "در حال اجرا";
  return "در انتظار";
}

export default function SearchPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [search, setSearch] = useState<SearchView | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let stop = false;
    let timer = 0;

    async function tick() {
      if (stop) return;
      const controller = new AbortController();
      const abortTimer = window.setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(`/api/searches/${params.id}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (stop) return;
        if (response.status === 401) {
          router.push("/login");
          return;
        }
        if (response.status === 404) {
          setMissing(true);
          return;
        }
        if (!response.ok) throw new Error("status");
        const data = (await response.json()) as SearchView;
        if (stop) return;
        setSearch(data);
        if (data.status === "queued" || data.status === "running") {
          timer = window.setTimeout(tick, 1500);
        }
      } catch {
        if (!stop) timer = window.setTimeout(tick, 1500);
      } finally {
        window.clearTimeout(abortTimer);
      }
    }

    void tick();
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [params.id, router]);

  return (
    <>
      <TopBar />
      <main className="sheet">
          <a className="back-link" href="/studio">→ بازگشت به استودیو</a>
        {missing ? <p className="quiet">این جستجو پیدا نشد.</p> : null}
        {!search && !missing ? <p className="quiet">در حال خواندن جستجو.</p> : null}
        {search ? (
          <>
            <div className="report-head">
              <p className="kicker">گزارش ترند</p>
              <h1>{search.topic}</h1>
              {search.brief?.summary ? <p className="lede">{search.brief.summary}</p> : null}
              {search.hashtags.length ? (
                <p className="tags">{search.hashtags.map((tag) => `#${tag.replace(/^#/, "")}`).join("  ·  ")}</p>
              ) : null}
            </div>
            {search.status === "failed" ? <p className="form-error">{search.error}</p> : null}
            {search.status === "queued" || search.status === "running" ? (
              <ol className="steps">
                {STEPS.map(([id, label]) => (
                  <li key={id} className={stepClass(id, search.stage)}>
                    <span>{label}</span>
                    <span>{stepLabel(id, search.stage)}</span>
                  </li>
                ))}
              </ol>
            ) : null}
            {search.brief?.patterns?.length ? (
              <ul className="patterns">
                {search.brief.patterns.map((pattern) => (
                  <li key={pattern}>{pattern}</li>
                ))}
              </ul>
            ) : null}
            {search.status === "succeeded" && search.reels?.length ? (
              <section><div className="section-heading results-heading"><h2>ریلزهای کشف‌شده</h2><span>{new Intl.NumberFormat("fa-IR").format(search.reels.length)} ریلز · مرتب‌شده بر اساس رشد</span></div><div className="grid">
                {search.reels.map((reel) => (
                  <ReelCard key={reel.id} reel={reel} />
                ))}
              </div></section>
            ) : null}
            {search.status === "succeeded" && !search.reels?.length ? (
              <p className="quiet">ریلز ویدیویی برای این موضوع پیدا نشد.</p>
            ) : null}
          </>
        ) : null}
      </main>
    </>
  );
}
