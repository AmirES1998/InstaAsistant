import { redirect } from "next/navigation";
import { TopBar } from "@/components/TopBar.tsx";
import { AdminLogsViewer } from "@/components/AdminLogsViewer.tsx";
import { isAdminPhone } from "@/lib/admin.ts";
import { readLogsSnapshot } from "@/lib/logs.ts";
import { readSession } from "@/lib/session.ts";

export const dynamic = "force-dynamic";

export default async function AdminLogsPage() {
  const user = await readSession();
  if (!user) redirect("/login");
  if (!isAdminPhone(user.phone)) {
    return (
      <>
        <TopBar />
        <main className="sheet">
          <a className="back-link" href="/studio">→ استودیو</a>
          <section className="checkout-card">
            <h1>این صفحه برای پشتیبان است.</h1>
            <p className="lede">با این حساب به لاگ‌های سیستم دسترسی نداری.</p>
          </section>
        </main>
      </>
    );
  }

  const initial = readLogsSnapshot({ limit: 200 });

  return (
    <>
      <TopBar />
      <main className="sheet">
        <div className="nav-links">
          <a className="back-link" href="/studio">→ استودیو</a>
          <a className="back-link" href="/studio/admin/receipts">فیش‌های واریز</a>
          <a className="back-link" href="/studio/admin/activity">تعاملات</a>
        </div>
        <div className="studio-heading">
          <div>
            <p className="kicker">مانیتورینگ</p>
            <h1>لاگ‌های JSON سیستم</h1>
            <p className="lede">مشاهده زنده و فیلتر لاگ‌های ساختاریافته Next.js، Worker و Nginx.</p>
          </div>
        </div>
        <AdminLogsViewer initial={initial} />
      </main>
    </>
  );
}
