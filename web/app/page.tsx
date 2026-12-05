import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/constants.ts";
import { Brand } from "@/components/Brand.tsx";

export default async function HomePage() {
  const jar = await cookies();
  const authed = Boolean(jar.get(SESSION_COOKIE)?.value);
  const href = authed ? "/studio" : "/login";
  return (
    <div className="landing">
      <header className="landing-nav"><Brand /><a className="button secondary" href={href}>{authed ? "استودیوی من" : "ورود به استودیو"}<span aria-hidden="true">↖</span></a></header>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow"><span /> از ایده تا محتوای دیده‌شدنی</p>
            <h1>ترندها را پیدا کن.<br /><em>دلیل رشدشان</em><br />را بشناس.</h1>
            <p className="lede">به‌جای ساعت‌ها گشتن در اینستاگرام، موضوعت را بنویس. ریلزهای مرتبط را کشف کن و بفهم چه چیزی باعث دیده‌شدنشان شده.</p>
            <div className="hero-actions"><a className="button" href={href}>شروع کشف ریلزها <span aria-hidden="true">←</span></a><span className="fine">۲ جستجوی اولیه برای هر شماره موبایل</span></div>
          </div>
          <div className="preview-panel" aria-label="نمونه گزارش InstaAssistant">
            <div className="preview-toolbar"><span className="preview-dot" /> نمونه گزارش <span className="demo-label">در حال رشد</span></div>
            <div className="signal-card"><div><span className="signal-label">موضوع</span><strong>کفش چرم دست‌دوز</strong></div><span className="signal-score">+۴۸٪</span></div>
            <div className="signal-list"><div><span className="signal-rank">۱</span><div><strong>قلاب مسئله‌محور</strong><p>«چرا این کفش بعد از یک سال بهتر می‌شود؟»</p></div><b>۸.۴×</b></div><div><span className="signal-rank">۲</span><div><strong>نمای نزدیک از جزئیات</strong><p>بافت و دوخت در ۳ ثانیه اول</p></div><b>۶.۹×</b></div><div><span className="signal-rank">۳</span><div><strong>دعوت به ذخیره‌کردن</strong><p>راهنمای انتخاب سایز در کپشن</p></div><b>۵.۷×</b></div></div>
            <div className="insight-row"><span className="insight-icon">↗</span><div><strong>رتبه‌بندی بر اساس سرعت رشد</strong><p>بازدید خام تنها معیار نیست</p></div></div>
          </div>
        </section>
        <section className="workflow" aria-label="روش کار">
          {[["۰۱", "موضوع از تو", "حوزه یا محصولت را به زبان خودت بنویس."], ["۰۲", "کشف و رتبه‌بندی از ما", "ریلزهای مرتبط بر اساس سرعت رشد مرتب می‌شوند."], ["۰۳", "ایده برای محتوای بعدی", "دلیل دیده‌شدن و الگوهای محتوا را بررسی کن."]].map(([n, title, desc]) => <article key={n}><span className="step-number">{n}</span><h2>{title}</h2><p>{desc}</p></article>)}
        </section>
      </main>
      <footer className="landing-footer"><span>InstaAssistant · از ترند، به ایده</span><span>دو جستجوی اولیه + امکان خرید اعتبار بیشتر</span></footer>
    </div>
  );
}
