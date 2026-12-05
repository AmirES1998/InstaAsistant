"use client";
import { useRef, useState } from "react";

export function MockPayment({purchaseId}: {purchaseId: string}) {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function settle(outcome: "paid" | "cancelled") {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/purchases/${purchaseId}/simulate`, {
        method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({outcome}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "پرداخت ثبت نشد.");
      window.location.reload();
    } catch (error) {
      setError(error instanceof Error ? error.message : "ارتباط برقرار نشد؛ دوباره تلاش کنید.");
      busy.current = false;
      setPending(false);
    }
  }
  return <div><div className="checkout-actions">
    <button className="button" disabled={pending} onClick={() => settle("paid")}>{pending ? "در حال ثبت…" : "شبیه‌سازی پرداخت موفق"}</button>
    <button className="button secondary" disabled={pending} onClick={() => settle("cancelled")}>لغو پرداخت</button>
  </div>{error && <p className="form-error" role="alert">{error}</p>}</div>;
}
