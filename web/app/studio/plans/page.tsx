import { redirect } from "next/navigation";
import { TopBar } from "@/components/TopBar.tsx";
import { PurchaseButton } from "@/components/PurchaseButton.tsx";
import { PromoPurchaseProvider } from "@/components/PromoPurchase.tsx";
import { readSession } from "@/lib/session.ts";
import { isAdminPhone } from "@/lib/admin.ts";
import { remainingOf } from "@/lib/present.ts";
import { cardPaymentEnabled, listPurchases, mockPaymentEnabled, paymentEnabled, promoConfigured, type Purchase } from "@/lib/billing.ts";
import { PLANS, formatToman } from "@/lib/plans.ts";

export const dynamic = "force-dynamic";
const STATUS = {pending: "در انتظار پرداخت", reviewing: "در حال بررسی", paid: "موفق", cancelled: "لغوشده"};

function purchaseLabel(purchase: Purchase) {
  if (purchase.provider === "promo" && purchase.status === "paid") return "رایگان";
  if (purchase.provider === "manual" && purchase.status === "pending") return "در انتظار پرداخت";
  if (purchase.status === "reviewing") return "در حال بررسی";
  return STATUS[purchase.status];
}

export default async function PlansPage() {
  const user = await readSession();
  if (!user) redirect("/login");
  const purchases = listPurchases(user.id);
  const enabled = paymentEnabled();
  const cardEnabled = cardPaymentEnabled();
  const promo = promoConfigured();
  const notice = mockPaymentEnabled()
    ? "حالت آزمایشی فعال است؛ پولی دریافت نمی‌شود و به اطلاعات کارت بانکی نیاز نیست."
    : cardEnabled
      ? `مبلغ را کارت‌به‌کارت کن و تصویر فیش را همین سایت بارگذاری کن. خرید به «در حال بررسی» می‌رود و اعتبار بعد از تأیید اضافه می‌شود.${promo ? " با کد تخفیف، همان پلن بدون پرداخت به حسابت می‌آید." : ""}`
      : promo
        ? "با کد تخفیف می‌توانی یکی از پلن‌ها را بدون پرداخت و کارت‌به‌کارت بگیری. هر حساب یک‌بار."
        : "پرداخت فعلاً غیرفعال است؛ امکان ثبت خرید وجود ندارد.";
  return <><TopBar /><main className="sheet">
    <div className="nav-links"><a className="back-link" href="/studio">→ بازگشت به استودیو</a>
      {isAdminPhone(user.phone) && <a className="back-link" href="/studio/admin/receipts">بررسی فیش‌های واریز</a>}</div>
    <div className="studio-heading"><div><p className="kicker">فضای بیشتر برای کشف ایده</p>
      <h1>پلن مناسب خودت را انتخاب کن.</h1>
      <p className="lede">هر درخواست، یک جستجوی ترند است. اعتبار هر خرید به موجودی فعلی‌ات اضافه می‌شود.</p>
    </div><span className="credit-balance">{new Intl.NumberFormat("fa-IR").format(remainingOf(user))}<small>درخواست باقی‌مانده</small></span></div>
    <div className="payment-notice" role="note">{notice}</div>
    <PromoPurchaseProvider enabled={promo}>
    <div className="plans-grid">{PLANS.map(plan => <article className={`plan-card ${plan.credits === 20 ? "featured" : ""}`} key={plan.id}>
      <p className="kicker">{plan.title}</p><h2>{new Intl.NumberFormat("fa-IR").format(plan.credits)} <span>درخواست ترندیابی</span></h2>
      <p className="plan-price">{formatToman(plan.amountToman)}</p>
      <ul><li>کشف و رتبه‌بندی ریلزهای مرتبط</li><li>تحلیل همه ریلزهای گزارش؛ با پرداخت این پلن باز می‌شود</li><li>اضافه‌شدن به اعتبار باقی‌مانده</li></ul>
      <PurchaseButton planId={plan.id} enabled={enabled} cardEnabled={cardEnabled} />
    </article>)}</div>
    </PromoPurchaseProvider>
    <p className="fine">دو درخواست اولیه حفظ می‌شود. این پلن‌ها خرید اعتبار هستند و تمدید خودکار ندارند.</p>
    <section className="history-section"><div className="section-heading"><h2>سوابق خرید</h2><span>آخرین ۱۰۰ خرید</span></div>
      {purchases.length ? <ul className="history purchase-history">{purchases.map(p => <li key={p.id}><a href={`/studio/checkout/${p.id}`}>
        <span>{new Intl.NumberFormat("fa-IR").format(p.credits)} درخواست <small>{formatToman(p.amount_toman)} · {new Date(p.created_at).toLocaleDateString("fa-IR", {timeZone:"Asia/Tehran"})}</small></span>
        <span className={`status-badge status-${p.status === "paid" ? "succeeded" : p.status === "cancelled" ? "failed" : "queued"}`}>{purchaseLabel(p)}{p.provider === "mock" ? " · آزمایشی" : ""}</span>
      </a></li>)}</ul> : <div className="empty-state"><h3>هنوز خریدی ثبت نشده</h3><p>پلنت را انتخاب کن؛ وضعیت خرید همین‌جا قابل پیگیری است.</p></div>}
    </section>
  </main></>;
}
