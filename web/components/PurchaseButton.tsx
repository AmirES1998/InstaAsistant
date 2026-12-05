"use client";
import { useRef, useState } from "react";

export function PurchaseButton({planId, enabled}: {planId: string; enabled: boolean}) {
  const key = useRef("");
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function buy() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    if (!key.current) key.current = crypto.randomUUID();
    try {
      const response = await fetch("/api/purchases", {method: "POST", headers: {
        "Content-Type": "application/json", "Idempotency-Key": key.current,
      }, body: JSON.stringify({planId})});
      const data = await response.json();
      if (response.status === 401) { window.location.href = "/login"; return; }
      if (!response.ok) throw new Error(data.message || "خرید ثبت نشد.");
      window.location.href = `/studio/checkout/${data.id}`;
    } catch (error) {
      setError(error instanceof Error ? error.message : "ارتباط برقرار نشد. دوباره تلاش کنید.");
      busy.current = false;
      setPending(false);
    }
  }
  return <><button className="button" disabled={!enabled || pending} onClick={buy}>
    {pending ? "در حال ثبت…" : enabled ? "انتخاب پلن و پرداخت آزمایشی" : "پرداخت غیرفعال است"}
  </button>{error && <p className="form-error" role="alert">{error}</p>}</>;
}
