"use client";

import { useState } from "react";
import { creationPrompt } from "@/lib/creation-prompt.ts";
import { formatCount } from "@/lib/format.ts";
import { Icon } from "./Icon.tsx";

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

const LOCKED_LINES = [
  ["قلاب", "نمای نزدیک از پارچه، قبل از هر معرفی، با یک مکث کوتاه"],
  ["قالب", "برش بین سه زاویه و یک جمله کوتاه روی تصویر"],
  ["چرا دیده شده", "سوال انتهای ویدیو مکث را طولانی کرده است"],
  ["الگوی قابل تکرار", "نتیجه را اول نشان بده و جزئیات را بعدا بگو"],
];

function LockedAnalysis() {
  return (
    <div className="analysis-lock">
      <div className="analysis analysis-ghost" aria-hidden="true">
        {LOCKED_LINES.map(([label, text]) => (
          <div key={label}>
            <h3>{label}</h3>
            <p>{text}</p>
          </div>
        ))}
      </div>
      <a className="lock-cta" href="/studio/plans">
        <Icon name="lock" size={16} />
        <span>تحلیل بیش از ۶ ریلز در پلن‌های حرفه‌ای و پولی قابل مشاهده است</span>
      </a>
    </div>
  );
}

export function ReelCard({ reel, topic, locked = false }: { reel: ReelView; topic: string; locked?: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const prompt = !locked && reel.analysis ? creationPrompt(reel.analysis, topic) : "";
  return (
    <article className={locked ? "card is-locked" : "card"}>
      <a className="cover" href={reel.url} target="_blank" rel="noopener noreferrer">
        {reel.imageUrl && failedUrl !== reel.imageUrl ? (
          <img src={reel.imageUrl} alt={reel.title || "کاور پست"} loading="lazy" onError={() => setFailedUrl(reel.imageUrl)} />
        ) : (
          <span className="cover-placeholder">
            <Icon name="instagram" size={56} />
            <span>ویدیو را در اینستاگرام ببین</span>
          </span>
        )}
        <span className="rank">{formatCount(reel.rank)}</span>
        <span className="open">مشاهده در اینستاگرام<Icon name="arrowUpRight" size={15} /></span>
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
            <small>امتیاز رشد</small>
          </div>
        </div>
        {locked ? (
          <LockedAnalysis />
        ) : reel.analysis ? (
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
            <div className="repeatable-pattern">
              <h3>الگوی قابل تکرار</h3>
              <p>{reel.analysis.replicablePattern}</p>
            </div>
            <div>
              <h3>دعوت به اقدام</h3>
              <p>{reel.analysis.cta}</p>
            </div>
            <div className="creation-prompt">
              <h3>پرامپت ساخت ریلز</h3>
              <p>عکس و فیلم خودتان را همراه این متن به مدل بدهید.</p>
              <pre>{prompt}</pre>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  navigator.clipboard.writeText(prompt).then(() => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2000);
                  }, () => {});
                }}
              >
                {copied ? "کپی شد" : "کپی پرامپت"}
              </button>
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
