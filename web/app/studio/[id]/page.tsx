"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ReelCard, type ReelView } from "@/components/ReelCard.tsx";
import { FREE_ANALYSIS_LIMIT } from "@/lib/constants.ts";
import { cleanHashtags } from "@/lib/hashtags.ts";
import { TopBar } from "@/components/TopBar.tsx";

type SearchView = {
  id: string;
  topic: string;
  status: "queued" | "running" | "review" | "succeeded" | "failed";
  stage: string | null;
  error: string | null;
  hashtags: string[];
  brief: { summary: string; patterns: string[] } | null;
  tier?: "free" | "paid";
  reels?: ReelView[];
};

function HashtagForm({
  searchId,
  initial,
  onDone,
}: {
  searchId: string;
  initial: string[];
  onDone: (tags: string[]) => void;
}) {
  const [tags, setTags] = useState(initial.length ? initial : [""]);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const filled = tags.map((tag) => tag.trim()).filter(Boolean);
    if (!filled.length) {
      setError("حداقل یک هشتگ لازم است.");
      return;
    }
    const cleaned = cleanHashtags(filled);
    if (!cleaned) {
      setError("هر هشتگ ۲ تا ۴۰ حرف است، فاصله ندارد و تکراری نیست. حداکثر ۵ هشتگ.");
      return;
    }
    setPending(true);
    setError("");
    const response = await fetch(`/api/searches/${searchId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hashtags: cleaned }),
    });
    const data = (await response.json().catch(() => null)) as { message?: string } | null;
    if (!response.ok) {
      setError(data?.message || "هشتگ‌ها ثبت نشد.");
      setPending(false);
      return;
    }
    onDone(cleaned);
  }

  return (
    <form className="tag-editor" onSubmit={submit}>
      <p>این هشتگ‌ها از موضوع ساخته شده‌اند. قبل از جمع‌آوری ریلز می‌توانی ویرایششان کنی یا هشتگ تازه اضافه کنی.</p>
      {tags.map((tag, index) => (
        <div className="tag-row" key={index}>
          <input
            className="field"
            aria-label={`هشتگ ${index + 1}`}
            value={tag}
            disabled={pending}
            placeholder="هشتگ بدون #"
            onChange={(event) => setTags(tags.map((item, i) => (i === index ? event.target.value : item)))}
          />
          <button
            type="button"
            className="text-button"
            disabled={pending}
            onClick={() => setTags(tags.filter((_, i) => i !== index))}
          >
            حذف
          </button>
        </div>
      ))}
      {error ? <p role="alert" className="form-error">{error}</p> : null}
      <div className="actions">
        <button className="button" type="submit" disabled={pending}>
          {pending ? "در حال ثبت" : "ادامه با این هشتگ‌ها"}
        </button>
        <button
          type="button"
          className="text-button"
          disabled={pending || tags.length >= 5}
          onClick={() => setTags([...tags, ""])}
        >
          افزودن هشتگ
        </button>
      </div>
    </form>
  );
}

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
  const [generation, setGeneration] = useState(0);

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
  }, [params.id, router, generation]);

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
              {search.status !== "review" && search.hashtags.length ? (
                <p className="tags">{search.hashtags.map((tag) => `#${tag.replace(/^#/, "")}`).join("  ·  ")}</p>
              ) : null}
            </div>
            {search.status === "review" ? (
              <HashtagForm
                searchId={search.id}
                initial={search.hashtags}
                onDone={(tags) => {
                  setSearch({ ...search, status: "queued", stage: "hashtags", hashtags: tags });
                  setGeneration((value) => value + 1);
                }}
              />
            ) : null}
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
                  <ReelCard key={reel.id} reel={reel} topic={search.topic} locked={reel.rank > FREE_ANALYSIS_LIMIT} />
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
