"use client";
import { useRef, useState, type FormEvent } from "react";

export function ReceiptForm({purchaseId, replacing}: {purchaseId: string; replacing: boolean}) {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const input = event.currentTarget.elements.namedItem("receipt");
    const file = input instanceof HTMLInputElement ? input.files?.[0] : undefined;
    if (!file) { setError("تصویر فیش را انتخاب کن."); return; }
    if (file.size > 4 * 1024 * 1024) { setError("حجم فیش باید کمتر از ۴ مگابایت باشد."); return; }
    busy.current = true;
    setPending(true);
    setError("");
    const body = new FormData();
    body.set("receipt", file);
    try {
      const response = await fetch(`/api/purchases/${purchaseId}/receipt`, {method: "POST", body});
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "فیش ثبت نشد.");
      window.location.reload();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "ارتباط برقرار نشد. دوباره تلاش کنید.");
      busy.current = false;
      setPending(false);
    }
  }
  return <form className="receipt-form" onSubmit={upload}>
    <label htmlFor="receipt">{replacing ? "جایگزینی تصویر فیش" : "تصویر فیش واریز"}</label>
    <input id="receipt" name="receipt" type="file" accept="image/jpeg,image/png,image/webp" required />
    <button className="button" type="submit" disabled={pending}>{pending ? "در حال بارگذاری…" : replacing ? "جایگزینی فیش" : "ثبت فیش و شروع بررسی"}</button>
    {error && <p className="form-error" role="alert">{error}</p>}
  </form>;
}
