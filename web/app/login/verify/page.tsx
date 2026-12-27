"use client";

import { Brand } from "@/components/Brand.tsx";
import { ThemeToggle } from "@/components/ThemeToggle.tsx";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function VerifyPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    fetch("/api/auth/pending")
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as { phone: string };
        setPhone(data.phone);
      })
      .catch(() => undefined);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    const response = await fetch("/api/auth/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = (await response.json().catch(() => null)) as { message?: string } | null;
    if (!response.ok) {
      setError(data?.message || "ورود انجام نشد.");
      setPending(false);
      return;
    }
    router.push("/studio");
    router.refresh();
  }

  return (
    <main className="gate">
        <ThemeToggle />
        <Brand />
        <div className="auth-card">
      <p className="kicker">
        {phone ? (
          <>
            کد به <span dir="ltr">{phone}</span>
          </>
        ) : (
          "کد تأیید"
        )}
      </p>
      <h1>کد ورود را وارد کن</h1>
        <p className="lede">کد پنج‌رقمی پیامک‌شده را اینجا بنویس.</p>
      <form onSubmit={submit}>
        <label htmlFor="code">کد پیامک</label>
        <input
          id="code"
          className="field"
            required
          inputMode="numeric"
          autoComplete="one-time-code"
          dir="ltr"
          maxLength={5}
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        {error ? <p className="form-error">{error}</p> : null}
        <div className="actions">
          <button className="button" type="submit" disabled={pending}>
            {pending ? "در حال بررسی" : "ورود"}
          </button>
        </div>
        <p className="fine">
          <a href="/login">شماره را عوض کنید</a>
        </p>
      </form>
    </div>
        <p className="auth-footer">کشف ریلزهای مرتبط، با نگاهی دقیق‌تر</p>
      </main>
  );
}
