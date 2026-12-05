# Components

Next.js React. No component library. Custom CSS in web/app/globals.css. Product font: Vazirmatn.

## Brand

- Path: `web/components/Brand.tsx`
- Wordmark link.

```tsx
export function Brand({ href = "/" }: { href?: string }) {
  return <a className="brand" href={href} aria-label="InstaAssistant، خانه"><span className="brand-mark" aria-hidden="true">✳</span><span dir="ltr">Insta<span className="brand-accent">Assistant</span><small>دستیار کشف و تحلیل ریلز</small></span></a>;
}

```

## TopBar

- Path: `web/components/TopBar.tsx`
- Account bar: brand, quota, buy, logout.

```tsx
"use client";

import { useEffect, useState } from "react";
import { Brand } from "./Brand.tsx";

export function TopBar() {
  const [label, setLabel] = useState("");

  useEffect(() => {
    fetch("/api/me")
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as { remaining: number; limit: number };
        const format = new Intl.NumberFormat("fa-IR");
        setLabel(`${format.format(data.remaining)} از ${format.format(data.limit)} باقی مانده`);
      })
      .catch(() => undefined);
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  return (
    <header className="top">
      <Brand href="/studio" />
      <span className="quota">{label}</span>
      <a className="text-button buy-credits-link" href="/studio/plans">خرید اعتبار</a>
      <button className="text-button" type="button" onClick={logout}>
        خروج
      </button>
    </header>
  );
}

```

## ReelCard

- Path: `web/components/ReelCard.tsx`
- One ranked reel.

```tsx
import { formatCount } from "@/lib/format.ts";

export type ReelView = {
  id: string;
  rank: number;
  url: string;
  imageUrl: string | null;
  caption: string;
  title: string;
  owner: string;
  tag: string;
  views: number;
  likes: number;
  comments: number;
  publishedOn: string;
  viralityScore: number;
  analysis: {
    hook: string;
    videoFormat: string;
    whyItSpread: string;
    replicablePattern: string;
    cta: string;
    source: "video" | "caption";
  } | null;
};

export function ReelCard({ reel }: { reel: ReelView }) {
  return (
    <article className="card">
      <a className="cover" href={reel.url} target="_blank" rel="noopener noreferrer">
        {reel.imageUrl ? <img src={reel.imageUrl} alt={reel.title || "کاور ریلز"} loading="lazy" /> : <span className="cover-placeholder">▷<small>مشاهده ویدیو در اینستاگرام</small></span>}
        <span className="rank">{formatCount(reel.rank)}</span>
        <span className="open">مشاهده در اینستاگرام</span>
      </a>
      <div className="body">
        {reel.tag ? <div className="tag">{reel.tag}</div> : null}
        <h2>{reel.title || "بدون عنوان"}</h2>
        {reel.owner ? (
          <div className="username" dir="ltr">
            @{reel.owner}
          </div>
        ) : null}
        <div className="stats">
          <div>
            <b>{formatCount(reel.views)}</b>
            <small>بازدید</small>
          </div>
          <div>
            <b>{formatCount(reel.likes)}</b>
            <small>پسند</small>
          </div>
          <div>
            <b>{formatCount(reel.comments)}</b>
            <small>نظر</small>
          </div>
          <div>
            <b>{formatCount(reel.viralityScore)}</b>
            <small>امتیاز</small>
          </div>
        </div>
        {reel.analysis ? (
          <div className="analysis">
            <p className="source">{reel.analysis.source === "video" ? "تحلیل از روی ویدیو" : "تحلیل از روی متن"}</p>
            <div>
              <h3>قلاب</h3>
              <p>{reel.analysis.hook}</p>
            </div>
            <div>
              <h3>قالب</h3>
              <p>{reel.analysis.videoFormat}</p>
            </div>
            <div>
              <h3>چرا دیده شده</h3>
              <p>{reel.analysis.whyItSpread}</p>
            </div>
            <div>
              <h3>الگوی قابل تکرار</h3>
              <p>{reel.analysis.replicablePattern}</p>
            </div>
            <div>
              <h3>دعوت به اقدام</h3>
              <p>{reel.analysis.cta}</p>
            </div>
          </div>
        ) : null}
        {reel.caption ? (
          <details>
            <summary>متن پست</summary>
            <p>{reel.caption}</p>
          </details>
        ) : null}
        {reel.publishedOn ? (
          <div className="date">
            تاریخ انتشار: <span>{reel.publishedOn}</span>
          </div>
        ) : null}
      </div>
    </article>
  );
}

```

## PurchaseButton

- Path: `web/components/PurchaseButton.tsx`
- Starts a plan purchase.

```tsx
"use client";
import { useRef, useState } from "react";

export function PurchaseButton({planId, enabled}: {planId: string; enabled: boolean}) {
  const key = useRef("");
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function buy() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    if (!key.current) key.current = crypto.randomUUID();
    try {
      const response = await fetch("/api/purchases", {method: "POST", headers: {
        "Content-Type": "application/json", "Idempotency-Key": key.current,
      }, body: JSON.stringify({planId})});
      const data = await response.json();
      if (response.status === 401) { window.location.href = "/login"; return; }
      if (!response.ok) throw new Error(data.message || "خرید ثبت نشد.");
      window.location.href = `/studio/checkout/${data.id}`;
    } catch (error) {
      setError(error instanceof Error ? error.message : "ارتباط برقرار نشد. دوباره تلاش کنید.");
      busy.current = false;
      setPending(false);
    }
  }
  return <><button className="button" disabled={!enabled || pending} onClick={buy}>
    {pending ? "در حال ثبت…" : enabled ? "انتخاب پلن و پرداخت آزمایشی" : "پرداخت غیرفعال است"}
  </button>{error && <p className="form-error" role="alert">{error}</p>}</>;
}

```

## MockPayment

- Path: `web/components/MockPayment.tsx`
- Trial payment result controls.

```tsx
"use client";
import { useRef, useState } from "react";

export function MockPayment({purchaseId}: {purchaseId: string}) {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function settle(outcome: "paid" | "cancelled") {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/purchases/${purchaseId}/simulate`, {
        method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({outcome}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "پرداخت ثبت نشد.");
      window.location.reload();
    } catch (error) {
      setError(error instanceof Error ? error.message : "ارتباط برقرار نشد؛ دوباره تلاش کنید.");
      busy.current = false;
      setPending(false);
    }
  }
  return <div><div className="checkout-actions">
    <button className="button" disabled={pending} onClick={() => settle("paid")}>{pending ? "در حال ثبت…" : "شبیه‌سازی پرداخت موفق"}</button>
    <button className="button secondary" disabled={pending} onClick={() => settle("cancelled")}>لغو پرداخت</button>
  </div>{error && <p className="form-error" role="alert">{error}</p>}</div>;
}

```

