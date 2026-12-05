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
        {reel.imageUrl ? (
          <img src={reel.imageUrl} alt={reel.title || "کاور پست"} loading="lazy" />
        ) : (
          <span className="cover-placeholder" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <circle cx="17.4" cy="6.7" r="0.9" fill="currentColor" />
            </svg>
          </span>
        )}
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
