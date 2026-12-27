"use client";

import { Brand } from "@/components/Brand.tsx";
import { ThemeToggle } from "@/components/ThemeToggle.tsx";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    const response = await fetch("/api/auth/otp/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone }),
    });
    const data = (await response.json().catch(() => null)) as { message?: string } | null;
    if (!response.ok) {
      setError(data?.message || "ارسال کد انجام نشد.");
      setPending(false);
      return;
    }
    router.push("/login/verify");
  }

  return (
    <main className="gate">
        <ThemeToggle />
        <Brand />
        <div className="auth-card">
      <p className="kicker">به استودیوی خودت خوش آمدی</p>
      <h1>اولین قدم برای کشف ترندها</h1>
        <p className="lede">شماره‌ات را وارد کن تا کد ورود را برایت بفرستیم.</p>
      <form onSubmit={submit}>
        <label htmlFor="phone">شماره موبایل</label>
        <input
          id="phone"
          className="field"
            required
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          placeholder="0912 345 6789"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
        {error ? <p className="form-error">{error}</p> : null}
        <div className="actions">
          <button className="button" type="submit" disabled={pending}>
            {pending ? "در حال ارسال" : "دریافت کد"}
          </button>
        </div>
        <p className="fine">کد تأیید پیامک می‌شود. هر شماره دو جستجوی اولیه دارد؛ برای ادامه می‌توانی اعتبار بخری.</p>
      </form>
    </div>
        <p className="auth-footer">کشف ریلزهای مرتبط، با نگاهی دقیق‌تر</p>
      </main>
  );
}
