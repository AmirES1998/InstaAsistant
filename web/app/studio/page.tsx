"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TopBar } from "@/components/TopBar.tsx";
import { formatWhen } from "@/lib/format.ts";
import { newId } from "@/lib/id.ts";
import { Icon } from "@/components/Icon.tsx";

type SearchItem = {
  id: string;
  topic: string;
  status: "queued" | "running" | "review" | "succeeded" | "failed";
  createdAt: string;
};

const STATUS: Record<SearchItem["status"], string> = {
  queued: "در صف",
  running: "در حال پردازش",
  review: "بازبینی هشتگ",
  succeeded: "آماده",
  failed: "ناموفق",
};

export default function StudioPage() {
  const router = useRouter();
  const key = useRef("");
  const [topic, setTopic] = useState("");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [searches, setSearches] = useState<SearchItem[]>([]);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!key.current) key.current = newId();
    fetch("/api/me").then(async (response) => {
      if (response.status === 401) {
        router.push("/login");
        return;
      }
      const data = (await response.json()) as { remaining: number; searches: SearchItem[] };
      setRemaining(data.remaining);
      setSearches(data.searches);
      setReady(true);
    });
  }, [router]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    const response = await fetch("/api/searches", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": key.current,
      },
      body: JSON.stringify({ topic }),
    });
    const data = (await response.json().catch(() => null)) as {
      id?: string;
      message?: string;
      searchId?: string;
    } | null;
    if (response.status === 409 && data?.searchId) {
      router.push(`/studio/${data.searchId}`);
      return;
    }
    if (!response.ok || !data?.id) {
      setError(data?.message || "جستجو ثبت نشد.");
      setPending(false);
      if (response.status === 402) setRemaining(0);
      else key.current = newId();
      return;
    }
    router.push(`/studio/${data.id}`);
  }

  const blocked = remaining === 0;

  return (
    <>
      <TopBar />
      <main className="sheet">
        <div className="studio-heading"><div><p className="kicker">استودیوی کشف محتوا</p>
        <h1>ایده بعدی‌ات از اینجا شروع می‌شود.</h1>
        <p className="lede">یک موضوع بنویس؛ ریلزهای مرتبط و الگوی رشدشان را کشف کن.</p></div><span className="heading-symbol"><Icon name="sparkle" size={40} /></span></div>
          <div className="studio-layout"><section>
        {blocked && <div className="payment-notice">اعتبارت تمام شده است. <a href="/studio/plans">انتخاب پلن و افزایش اعتبار ←</a></div>}
        <form className="composer" onSubmit={submit}>
          <div className="section-label"><span className="mini-icon"><Icon name="search" /></span><h2>چه موضوعی را بررسی کنیم؟</h2></div>
            <label htmlFor="topic">حوزه فعالیت یا محصول</label>
          <textarea
            id="topic"
              placeholder="مثلاً کفش چرم دست‌دوز برای استفاده روزمره…"
              required
            className="field"
            aria-describedby="search-timing"
            value={topic}
            disabled={blocked || pending}
            onChange={(event) => setTopic(event.target.value)}
          />
          <div className="suggestions"><span>برای شروع:</span>{["کفش چرم تبریز", "دسته گل با تم صورتی", "آموزش قهوه"].map((example) => <button type="button" key={example} disabled={blocked || pending} onClick={() => setTopic(example)}>{example}</button>)}</div>
            {error ? <p role="alert" className="form-error">{error}</p> : null}
          <div className="actions">
            {blocked ? <a className="button" href="/studio/plans">انتخاب پلن و افزایش اعتبار<Icon name="wallet" size={20} /></a> : <button className="button" type="submit" disabled={!ready || pending || !topic.trim()}>
              {pending ? "در حال ثبت" : "پیدا کردن ریلزهای ترند"}<Icon name={pending ? "clock" : "sparkle"} size={20} />
            </button>}
          </div>
          <p className="fine" id="search-timing"><Icon name="clock" size={16} />جستجو چند دقیقه طول می‌کشد. با شروع پردازش، یک سهمیه کم می‌شود.</p>
        </form>
        <section className="history-section"><div className="section-heading"><h2>جستجوهای من</h2><span>مسیر ایده‌های قبلی</span></div>
        {ready && searches.length ? (
          <ul className="history">
            {searches.map((item) => (
              <li key={item.id}>
                <a href={`/studio/${item.id}`}>
                  <span className="topic">{item.topic}</span>
                  <small>
                    <span className={`status-badge status-${item.status}`}>{STATUS[item.status]}</span><span>{formatWhen(item.createdAt)}</span>
                  </small>
                </a>
              </li>
            ))}
          </ul>
        ) : null}
        {!ready ? <p className="quiet" role="status">در حال دریافت جستجوها…</p> : null}
          {ready && !searches.length ? <div className="empty-state"><span><Icon name="stack" size={28} /></span><h3>اولین گزارش تو، همین‌جا</h3><p>با جستجوی یک موضوع، گزارش آن همین‌جا ذخیره می‌شود.</p></div> : null}
          </section></section>
          <aside className="studio-guide"><span className="guide-emblem"><Icon name="idea" size={29} /></span><p className="kicker">از جستجو چه می‌گیری؟</p><h2>کمتر جستجو کن،<br />دقیق‌تر ایده بگیر.</h2><ol>{[["هشتگ‌های مرتبط", "هشتگ‌ها ساخته می‌شوند و قبل از جمع‌آوری ریلز می‌توانی آن‌ها را ویرایش یا اضافه کنی."], ["ریلزهای رتبه‌بندی‌شده", "سرعت رشد کمک می‌کند محتوای رو‌به‌رشد را پیدا کنی."], ["تحلیل شش ریلز اول", "در دو درخواست رایگان قلاب، قالب و دلیل دیده‌شدن شش ریلز اول را می‌بینی. تحلیل بقیه با تهیه پلن باز می‌شود."]].map(([title, description]) => <li key={title}><strong>{title}</strong><p>{description}</p></li>)}</ol><div className="guide-note">بهتر است موضوع مشخص باشد؛ «کفش چرم دست‌دوز» از «مد» دقیق‌تر است.</div></aside></div>
      </main>
    </>
  );
}
