import { cookies } from "next/headers";
import { BRAND_NAME_LATIN } from "@/lib/brand.ts";
import { SESSION_COOKIE } from "@/lib/constants.ts";
import { Brand } from "@/components/Brand.tsx";
import { Icon } from "@/components/Icon.tsx";
import { ThemeToggle } from "@/components/ThemeToggle.tsx";

export default async function HomePage() {
  const jar = await cookies();
  const authed = Boolean(jar.get(SESSION_COOKIE)?.value);
  const href = authed ? "/studio" : "/login";
  return (
    <div className="landing">
      <header className="landing-nav">
        <Brand />
        <span className="nav-caption"><Icon name="instagram" size={18} /> برای خالقان محتوا</span>
        <div className="nav-actions">
          <ThemeToggle />
          <a className="button secondary" href={href}>{authed ? "استودیوی من" : "ورود به استودیو"}<Icon name="arrowUpRight" size={18} /></a>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow"><Icon name="sparkle" size={17} /> کشف ترند، با نگاهی عمیق‌تر</p>
            <h1>ترندها را پیدا کن.<br /><em>دلیل رشدشان</em><br />را بشناس.</h1>
            <p className="lede">موضوعت را بنویس. ریلزهای رو‌به‌رشد را پیدا کن و از قلاب، قالب و الگوی آن‌ها برای محتوای بعدی‌ات ایده بگیر.</p>
            <div className="hero-actions">
              <a className="button" href={href}>{authed ? "استودیوی من" : "شروع کشف ترندها"}<Icon name="arrowLeft" /></a>
              <p className="hero-credit"><Icon name="check" size={18} />۲ جستجوی اولیه برای هر شماره</p>
            </div>
            <div className="hero-topics" aria-label="نمونه حوزه‌های قابل جستجو">
              <span>برای دنیای محتوای تو</span><span>لایف‌استایل</span><span>کسب‌وکار</span><span>آموزش</span>
            </div>
          </div>
          <figure className="showcase" aria-label="پیش‌نمایش تصویری محصول با تصاویر نمونه">
            <div className="showcase-topline"><span>CONTENT DISCOVERY</span><span className="live-label"><Icon name="trend" size={16} /> کشف الگوهای رشد</span></div>
            <div className="showcase-stage">
              <div className="reel-preview reel-preview-back">
                <img src="/design/flowers.jpg" alt="چیدمان گل با نورپردازی سینمایی؛ تصویر نمونه" width="480" height="720" />
                <span className="preview-category"><Icon name="instagram" size={16} /> لایف‌استایل</span>
                <div className="preview-caption"><small>جزئیات، سوژه‌ی محتوا هستند</small><strong>از یک زاویه‌ی تازه</strong></div>
              </div>
              <div className="reel-preview reel-preview-front">
                <img src="/design/coffee.jpg" alt="نمای نزدیک از آماده‌کردن قهوه؛ تصویر نمونه" width="640" height="900" fetchPriority="high" />
                <span className="preview-category"><Icon name="instagram" size={16} /> آموزش قهوه</span>
                <span className="preview-play" aria-hidden="true"><Icon name="play" size={28} weight="fill" /></span>
                <div className="preview-caption"><small>یک موضوع، چندین ایده</small><strong>قصه از جزئیات شروع می‌شود.</strong><span dir="ltr">#coffee · #coffeebrewing</span></div>
              </div>
              <div className="insight-float">
                <span className="insight-icon"><Icon name="sparkle" size={24} /></span>
                <div><small>نمونه‌ی الگوی قابل تکرار</small><strong>نمای نزدیک + یک نکته‌ی کاربردی</strong><p>از کشف ریلز، تا ایده‌ی بعدی</p></div>
              </div>
              <div className="growth-float"><Icon name="trend" size={24} /><span>معیار انتخاب<strong>سرعت رشد محتوا</strong></span></div>
            </div>
            <figcaption className="showcase-note">پیش‌نمایش نمایشی · تصاویر و تحلیل نمونه هستند</figcaption>
          </figure>
        </section>
        <section className="workflow-section" aria-labelledby="workflow-title">
          <div className="workflow-heading"><div><p className="kicker">مسیر کشف</p><h2 id="workflow-title">سه قدم تا ایده‌ی بعدی.</h2></div><p>از یک موضوع مشخص، به الگوهایی که می‌توانی تکرار کنی.</p></div>
          <div className="workflow">
            {([
              ["۰۱", "search", "موضوع از تو", "حوزه یا محصولت را به زبان خودت بنویس؛ هرچه مشخص‌تر، بهتر."],
              ["۰۲", "trend", "کشف و رتبه‌بندی", "ریلزهای مرتبط را بر اساس سرعت رشدشان بررسی کن."],
              ["۰۳", "idea", "ایده برای محتوای بعدی", "قلاب، قالب و دلیل دیده‌شدن را به یک الگوی قابل تکرار تبدیل کن."],
            ] as const).map(([number, icon, title, description]) => (
              <article key={number}><div className="workflow-card-head"><span className="workflow-icon"><Icon name={icon} size={26} /></span><span className="step-number">{number}</span></div><h3>{title}</h3><p>{description}</p></article>
            ))}
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <span lang="en" dir="ltr">{BRAND_NAME_LATIN}</span>
        <span>کشف و تحلیل ریلزهای اینستاگرام</span>
      </footer>
    </div>
  );
}
