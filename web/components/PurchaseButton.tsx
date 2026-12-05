"use client";
import { useRef, useState } from "react";
import { newId } from "@/lib/id.ts";
import { usePromoCode } from "@/components/PromoPurchase.tsx";

export function PurchaseButton({planId, enabled, cardEnabled}: {planId: string; enabled: boolean; cardEnabled: boolean}) {
  const promoCode = usePromoCode();
  const key = useRef("");
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const canBuy = enabled && (cardEnabled || promoCode.length > 0);
  async function buy() {
    if (busy.current || !canBuy) return;
    busy.current = true;
    setPending(true);
    setError("");
    if (!key.current) key.current = newId();
    try {
      const response = await fetch("/api/purchases", {method: "POST", headers: {
        "Content-Type": "application/json", "Idempotency-Key": key.current,
      }, body: JSON.stringify({planId, ...(promoCode ? {promoCode} : {})})});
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
  return <><button className="button" disabled={!canBuy || pending} onClick={buy}>
    {pending ? "در حال ثبت…" : !enabled ? "پرداخت غیرفعال است" : !canBuy ? "اول کد تخفیف را وارد کن" : "انتخاب این پلن"}
  </button>{error && <p className="form-error" role="alert">{error}</p>}</>;
}
