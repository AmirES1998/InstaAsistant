import { notFound, redirect } from "next/navigation";
import { readSession } from "@/lib/session.ts";
import { getPurchase, mockPaymentEnabled } from "@/lib/billing.ts";
import { formatToman } from "@/lib/plans.ts";
import { TopBar } from "@/components/TopBar.tsx";
import { manualPaymentConfig } from "@/lib/manual-payment.ts";
import { MockPayment } from "@/components/MockPayment.tsx";
import { ReceiptForm } from "@/components/ReceiptForm.tsx";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({params}: {params: Promise<{id: string}>}) {
  const user = await readSession();
  if (!user) redirect("/login");
  const {id} = await params;
  const purchase = getPurchase(id, user.id);
  if (!purchase) notFound();
  const manual = purchase.provider === "manual" ? manualPaymentConfig() : null;
  const promo = purchase.provider === "promo";
  const paid = purchase.status === "paid";
  const cancelled = purchase.status === "cancelled";
  const reviewing = purchase.status === "reviewing";
  const pending = purchase.status === "pending";
  const enabled = mockPaymentEnabled() && purchase.provider === "mock";
  const kicker = promo ? "خرید با کد تخفیف" : purchase.provider === "mock" ? "پرداخت آزمایشی · بدون دریافت وجه" : "پرداخت کارت‌به‌کارت";
  const title = paid ? "اعتبارت اضافه شد." : cancelled ? "پرداخت لغو شد." : reviewing ? "فیش در حال بررسی است." : "خریدت را تکمیل کن.";
  const lede = paid && promo
    ? "این پلن با کد تخفیف، بدون پرداخت، به اعتبارت اضافه شد."
    : paid ? "می‌توانی با موجودی جدید، جستجوی بعدی را شروع کنی."
    : cancelled ? "اعتباری اضافه نشده؛ برای تلاش دوباره، یک خرید جدید ثبت کن."
    : reviewing ? "تصویر فیش را گرفتیم. تا تأیید پشتیبان، اعتبار اضافه نمی‌شود. اگر تصویر اشتباه است می‌توانی جایگزینش کنی."
    : purchase.provider === "manual"
      ? "مبلغ دقیق پلن را واریز کن و تصویر فیش را همین‌جا بارگذاری کن. خرید به وضعیت در حال بررسی می‌رود و اعتبار پس از تأیید اضافه می‌شود."
      : "نتیجه پرداخت را برای آزمایش مسیر خرید انتخاب کن.";
  return <><TopBar /><main className="sheet"><a className="back-link" href="/studio/plans">→ همه پلن‌ها و سوابق خرید</a>
    <section className="checkout-card">
      <p className="kicker">{kicker}</p>
      <h1>{title}</h1>
      <p className="lede">{lede}</p>
      <dl className="purchase-details"><div><dt>اعتبار این پلن</dt><dd>{new Intl.NumberFormat("fa-IR").format(purchase.credits)} درخواست</dd></div>
        <div><dt>مبلغ</dt><dd>{purchase.amount_toman === 0 ? "رایگان" : formatToman(purchase.amount_toman)}</dd></div>
        <div><dt>شناسه خرید</dt><dd className="purchase-id" dir="ltr">{purchase.id}</dd></div></dl>
      {pending && manual && <section aria-label="راهنمای کارت‌به‌کارت">
        <dl className="purchase-details">
          <div><dt>شماره کارت مقصد</dt><dd dir="ltr">{manual.cardNumber.match(/.{4}/g)?.join(" ")}</dd></div>
          <div><dt>به نام</dt><dd>{manual.cardHolder}</dd></div>
        </dl>
      </section>}
      {(pending || reviewing) && purchase.provider === "manual" && <ReceiptForm purchaseId={purchase.id} replacing={reviewing} />}
      {pending && manual && <section aria-label="ارسال فیش در پیام‌رسان">
        <p>اگر بارگذاری روی سایت ممکن نبود، تصویر فیش و شناسه خرید را به یکی از حساب‌های زیر بفرست:</p>
        <div className="checkout-actions">{manual.contacts.map(contact => <a className="button secondary" key={contact.label} href={contact.url} target="_blank" rel="noopener noreferrer">ارسال فیش در {contact.label} · <bdi>@{contact.id}</bdi></a>)}</div>
        <p className="fine">بازکردن پیام‌رسان، فیش را خودکار ارسال نمی‌کند. تا تأیید پشتیبانی، اعتبار اضافه نمی‌شود.</p>
      </section>}
      {pending && enabled ? <MockPayment purchaseId={purchase.id} /> :
        <div className="checkout-actions"><a className="button" href={paid ? "/studio" : "/studio/plans"}>{paid ? "شروع ترندیابی" : "بازگشت به پلن‌ها"}</a></div>}
      {pending && !enabled && !manual && <p className="fine">اطلاعات پرداخت در دسترس نیست؛ پیش از واریز با پشتیبانی هماهنگ کن.</p>}
    </section>
  </main></>;
}
