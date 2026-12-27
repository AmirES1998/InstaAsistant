import { redirect } from "next/navigation";
import { TopBar } from "@/components/TopBar.tsx";
import { readSession } from "@/lib/session.ts";
import { isAdminPhone } from "@/lib/admin.ts";
import { activitySnapshot, type ActivityEvent, type ActivityKind } from "@/lib/activity.ts";
import { findPlan } from "@/lib/plans.ts";
import { formatPhone } from "@/lib/phone.ts";

export const dynamic = "force-dynamic";

const fa = new Intl.NumberFormat("fa-IR");

function when(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("fa-IR", {timeZone: "Asia/Tehran"});
}

const searchStatus: Record<string, string> = {
  queued: "در صف", running: "در حال اجرا", review: "بازبینی هشتگ", succeeded: "موفق", failed: "ناموفق",
};
const purchaseStatus: Record<string, string> = {
  pending: "در انتظار فیش", reviewing: "در حال بررسی", paid: "موفق", cancelled: "لغو",
};
const badge: Record<string, string> = {
  succeeded: "succeeded", paid: "succeeded", failed: "failed", cancelled: "failed",
  running: "running", reviewing: "running", review: "queued", queued: "queued", pending: "queued",
};
const kindLabel: Record<ActivityKind, string> = {
  join: "عضویت", login: "ورود", search: "جستجو", purchase: "خرید",
};

function label(event: ActivityEvent) {
  if (event.kind === "join" || event.kind === "login") return kindLabel[event.kind];
  if (event.kind === "search") return event.title;
  return findPlan(event.title)?.title ?? event.title;
}

function statusText(event: ActivityEvent) {
  if (event.kind === "search") return searchStatus[event.status] ?? event.status;
  if (event.kind === "purchase") return purchaseStatus[event.status] ?? event.status;
  return "";
}

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ phone?: string; kind?: string }> }) {
  const user = await readSession();
  if (!user) redirect("/login");
  if (!isAdminPhone(user.phone)) {
    return <><TopBar /><main className="sheet"><a className="back-link" href="/studio">→ استودیو</a>
      <section className="checkout-card"><h1>این صفحه برای پشتیبان است.</h1><p className="lede">با این حساب به اکشن‌های کاربران دسترسی نداری.</p></section>
    </main></>;
  }
  const query = await searchParams;
  const data = activitySnapshot({ phone: query.phone, kind: query.kind });
  return <><TopBar /><main className="sheet">
    <div className="nav-links">
      <a className="back-link" href="/studio">→ استودیو</a>
      <a className="back-link" href="/studio/admin/receipts">فیش‌های واریز</a>
      <a className="back-link" href="/studio/admin/logs">لاگ‌های سیستم</a>
    </div>
    <div className="studio-heading"><div><p className="kicker">پشتیبانی</p>
      <h1>اکشن‌ها و تعاملات</h1>
      <p className="lede">هر شماره جدا است. فیلتر، همان حساب‌ها و رویدادهای زیرشان را محدود می‌کند.</p>
    </div></div>
    <div className="stats activity-stats">
      <div><b>{fa.format(data.users)}</b><small>کاربر</small></div>
      <div><b>{fa.format(data.logins)}</b><small>ورود</small></div>
      <div><b>{fa.format(data.searches)}</b><small>جستجو</small></div>
      <div><b>{fa.format(data.paid)}</b><small>خرید موفق</small></div>
    </div>
    <form className="activity-filter" action="/studio/admin/activity">
      <label>شماره<input className="field" name="phone" inputMode="tel" defaultValue={data.phone} placeholder="0912 یا بخشی از شماره" /></label>
      <label>نوع<select className="field" name="kind" defaultValue={data.kind}>
        <option value="">همه</option>
        <option value="join">عضویت</option>
        <option value="login">ورود</option>
        <option value="search">جستجو</option>
        <option value="purchase">خرید</option>
      </select></label>
      <button className="button" type="submit">اعمال فیلتر</button>
      {data.phone || data.kind ? <a className="text-button" href="/studio/admin/activity">حذف فیلتر</a> : null}
    </form>
    <section className="history-section">
      <div className="section-heading"><h2>به تفکیک شماره</h2><span>{fa.format(data.accounts.length)} حساب</span></div>
      {data.accounts.length ? <div className="review-list">{data.accounts.map((account) => <article className="review-card" key={account.phone}>
        <div className="row">
          <span className="topic" dir="ltr">{formatPhone(account.phone)}
            <small>{fa.format(account.logins)} ورود · {fa.format(account.searches)} جستجو · {fa.format(account.purchases)} خرید · {fa.format(account.paid_credits)} اعتبار</small>
          </span>
          <small>عضویت {when(account.created_at)}</small>
        </div>
        {account.events.length ? <ul className="history">{account.events.map((event) => {
          const text = statusText(event);
          return <li key={`${event.kind}-${event.id}`}><div className="row">
            <span className="topic">{event.kind === "search" || event.kind === "purchase" ? `${kindLabel[event.kind]} · ${label(event)}` : kindLabel[event.kind]}</span>
            <small>{text ? <span className={`status-badge status-${badge[event.status] ?? "queued"}`}>{text}</span> : null}{when(event.at)}</small>
          </div></li>;
        })}</ul> : <p className="fine">رویدادی برای این فیلتر نیست.</p>}
      </article>)}</div> : <div className="empty-state"><h3>حسابی با این فیلتر نیست</h3><p>شماره یا نوع را عوض کن.</p></div>}
    </section>
  </main></>;
}
