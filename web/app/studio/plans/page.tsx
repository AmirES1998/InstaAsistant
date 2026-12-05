import { redirect } from "next/navigation";
import { TopBar } from "@/components/TopBar.tsx";
import { PurchaseButton } from "@/components/PurchaseButton.tsx";
import { readSession } from "@/lib/session.ts";
import { remainingOf } from "@/lib/present.ts";
import { listPurchases, mockPaymentEnabled } from "@/lib/billing.ts";
import { PLANS, formatToman } from "@/lib/plans.ts";

export const dynamic = "force-dynamic";
const STATUS = {pending: "در انتظار پرداخت", paid: "موفق", cancelled: "لغوشده"};

export default async function PlansPage() {
  const user = await readSession();
  if (!user) redirect("/login");
  const purchases = listPurchases(user.id);
  const enabled = mockPaymentEnabled();
  return <><TopBar /><main className="sheet">
    <a className="back-link" href="/studio">→ بازگشت به استودیو</a>
    <div className="studio-heading"><div><p className="kicker">فضای بیشتر برای کشف ایده</p>
      <h1>پلن مناسب خودت را انتخاب کن.</h1>
      <p className="lede">هر درخواست، یک جستجوی ترند است. اعتبار هر خرید به موجودی فعلی‌ات اضافه می‌شود.</p>
    </div><span className="credit-balance">{new Intl.NumberFormat("fa-IR").format(remainingOf(user))}<small>درخواست باقی‌مانده</small></span></div>
    <div className="payment-notice" role="note">{enabled ? "حالت آزمایشی فعال است؛ پولی دریافت نمی‌شود و به اطلاعات کارت بانکی نیاز نیست." : "پرداخت فعلاً غیرفعال است؛ امکان ثبت خرید وجود ندارد."}</div>
    <div className="plans-grid">{PLANS.map(plan => <article className={`plan-card ${plan.credits === 20 ? "featured" : ""}`} key={plan.id}>
      <p className="kicker">{plan.title}</p><h2>{new Intl.NumberFormat("fa-IR").format(plan.credits)} <span>درخواست ترندیابی</span></h2>
      <p className="plan-price">{formatToman(plan.amountToman)}</p>
      <ul><li>کشف و رتبه‌بندی ریلزهای مرتبط</li><li>تحلیل محتوا و الگوهای قابل تکرار</li><li>اضافه‌شدن به اعتبار باقی‌مانده</li></ul>
      <PurchaseButton planId={plan.id} enabled={enabled} />
    </article>)}</div>
    <p className="fine">دو درخواست اولیه حفظ می‌شود. این پلن‌ها خرید اعتبار هستند و تمدید خودکار ندارند.</p>
    <section className="history-section"><div className="section-heading"><h2>سوابق خرید</h2><span>آخرین ۱۰۰ خرید</span></div>
      {purchases.length ? <ul className="history purchase-history">{purchases.map(p => <li key={p.id}><a href={`/studio/checkout/${p.id}`}>
        <span>{new Intl.NumberFormat("fa-IR").format(p.credits)} درخواست <small>{formatToman(p.amount_toman)} · {new Date(p.created_at).toLocaleDateString("fa-IR", {timeZone:"Asia/Tehran"})}</small></span>
        <span className={`status-badge status-${p.status === "paid" ? "succeeded" : p.status === "cancelled" ? "failed" : "queued"}`}>{STATUS[p.status]}{p.provider === "mock" ? " · آزمایشی" : ""}</span>
      </a></li>)}</ul> : <div className="empty-state"><h3>هنوز خریدی ثبت نشده</h3><p>پلنت را انتخاب کن؛ وضعیت خرید همین‌جا قابل پیگیری است.</p></div>}
    </section>
  </main></>;
}
