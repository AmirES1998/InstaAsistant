import { notFound, redirect } from "next/navigation";
import { readSession } from "@/lib/session.ts";
import { getPurchase, mockPaymentEnabled } from "@/lib/billing.ts";
import { formatToman } from "@/lib/plans.ts";
import { TopBar } from "@/components/TopBar.tsx";
import { MockPayment } from "@/components/MockPayment.tsx";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({params}: {params: Promise<{id: string}>}) {
  const user = await readSession();
  if (!user) redirect("/login");
  const {id} = await params;
  const purchase = getPurchase(id, user.id);
  if (!purchase) notFound();
  const paid = purchase.status === "paid";
  const cancelled = purchase.status === "cancelled";
  const enabled = mockPaymentEnabled() && purchase.provider === "mock";
  return <><TopBar /><main className="sheet"><a className="back-link" href="/studio/plans">→ همه پلن‌ها و سوابق خرید</a>
    <section className="checkout-card">
      <p className="kicker">{purchase.provider === "mock" ? "پرداخت آزمایشی · بدون دریافت وجه" : "وضعیت پرداخت"}</p>
      <h1>{paid ? "اعتبارت اضافه شد." : cancelled ? "پرداخت لغو شد." : "خریدت را تکمیل کن."}</h1>
      <p className="lede">{paid ? "می‌توانی با موجودی جدید، جستجوی بعدی را شروع کنی." : cancelled ? "اعتباری اضافه نشده؛ برای تلاش دوباره، یک خرید جدید ثبت کن." : "نتیجه پرداخت را برای آزمایش مسیر خرید انتخاب کن."}</p>
      <dl className="purchase-details"><div><dt>اعتبار این پلن</dt><dd>{new Intl.NumberFormat("fa-IR").format(purchase.credits)} درخواست</dd></div>
        <div><dt>مبلغ پلن</dt><dd>{formatToman(purchase.amount_toman)}</dd></div>
        <div><dt>شناسه خرید</dt><dd className="purchase-id" dir="ltr">{purchase.id}</dd></div></dl>
      {purchase.status === "pending" && enabled ? <MockPayment purchaseId={purchase.id} /> :
        <div className="checkout-actions"><a className="button" href={paid ? "/studio" : "/studio/plans"}>{paid ? "شروع ترندیابی" : "بازگشت به پلن‌ها"}</a></div>}
      {purchase.status === "pending" && !enabled && <p className="fine">پرداخت آزمایشی در این محیط غیرفعال است.</p>}
    </section>
  </main></>;
}
