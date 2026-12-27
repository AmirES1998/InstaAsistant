import { redirect } from "next/navigation";
import { TopBar } from "@/components/TopBar.tsx";
import { ReceiptDecision } from "@/components/ReceiptDecision.tsx";
import { readSession } from "@/lib/session.ts";
import { isAdminPhone } from "@/lib/admin.ts";
import { listPurchasesForReview, receiptIsStored, type ReviewPurchase } from "@/lib/billing.ts";
import { formatToman } from "@/lib/plans.ts";
import { formatPhone } from "@/lib/phone.ts";

export const dynamic = "force-dynamic";

function when(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("fa-IR", {timeZone: "Asia/Tehran"});
}

function ReceiptCard({purchase}: {purchase: ReviewPurchase}) {
  const reviewing = purchase.status === "reviewing";
  const stored = receiptIsStored(purchase.receipt_name);
  return <article className="review-card">
    <dl className="purchase-details">
      <div><dt>خریدار</dt><dd dir="ltr">{formatPhone(purchase.phone)}</dd></div>
      <div><dt>اعتبار</dt><dd>{new Intl.NumberFormat("fa-IR").format(purchase.credits)} درخواست · {formatToman(purchase.amount_toman)}</dd></div>
      <div><dt>شناسه خرید</dt><dd className="purchase-id" dir="ltr">{purchase.id}</dd></div>
      <div><dt>وضعیت</dt><dd>{reviewing ? "در حال بررسی" : "در انتظار فیش"}</dd></div>
      <div><dt>زمان فیش</dt><dd>{when(purchase.receipt_uploaded_at)}</dd></div>
    </dl>
    {stored ? <img src={`/api/admin/receipts/${purchase.id}`} alt="فیش واریز" /> : reviewing ? <p className="fine">فایل فیش روی دیسک پیدا نشد.</p> : <p className="fine">هنوز فیشی روی سایت بارگذاری نشده. اگر فیش را در پیام‌رسان دیدی، بعد از تطبیق مبلغ می‌توانی همین‌جا تأیید کنی.</p>}
    <ReceiptDecision purchaseId={purchase.id} canReject={reviewing} />
  </article>;
}

export default async function ReceiptReviewPage() {
  const user = await readSession();
  if (!user) redirect("/login");
  if (!isAdminPhone(user.phone)) {
    return <><TopBar /><main className="sheet"><a className="back-link" href="/studio">→ استودیو</a>
      <section className="checkout-card"><h1>این صفحه برای پشتیبان است.</h1><p className="lede">با این حساب به بررسی فیش‌ها دسترسی نداری.</p></section>
    </main></>;
  }
  const purchases = listPurchasesForReview();
  const reviewing = purchases.filter((purchase) => purchase.status === "reviewing");
  const waiting = purchases.filter((purchase) => purchase.status === "pending");
  return <><TopBar /><main className="sheet">
    <div className="nav-links">
      <a className="back-link" href="/studio/plans">→ پلن‌ها</a>
      <a className="back-link" href="/studio/admin/activity">اکشن‌ها و تعاملات</a>
      <a className="back-link" href="/studio/admin/logs">لاگ‌های سیستم</a>
    </div>
    <div className="studio-heading"><div><p className="kicker">پشتیبانی پرداخت</p>
      <h1>فیش‌های واریز</h1>
      <p className="lede">تأیید، ظرفیت پلن را به حساب خریدار اضافه می‌کند. رد کردن، اعتباری اضافه نمی‌کند.</p>
    </div></div>
    <section className="history-section">
      <div className="section-heading"><h2>در حال بررسی</h2><span>{new Intl.NumberFormat("fa-IR").format(reviewing.length)} فیش</span></div>
      {reviewing.length ? <div className="review-list">{reviewing.map((purchase) => <ReceiptCard key={purchase.id} purchase={purchase} />)}</div>
        : <div className="empty-state"><h3>فیشی در صف نیست</h3><p>وقتی خریدار تصویر فیش را روی سایت بگذارد، اینجا دیده می‌شود.</p></div>}
    </section>
    <section className="history-section">
      <div className="section-heading"><h2>در انتظار فیش</h2><span>{new Intl.NumberFormat("fa-IR").format(waiting.length)} خرید</span></div>
      {waiting.length ? <div className="review-list">{waiting.map((purchase) => <ReceiptCard key={purchase.id} purchase={purchase} />)}</div>
        : <p className="fine">خرید کارت‌به‌کارتی در انتظار فیش نیست.</p>}
    </section>
  </main></>;
}
