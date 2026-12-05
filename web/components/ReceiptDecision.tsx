"use client";
import { useRef, useState } from "react";

export function ReceiptDecision({purchaseId, canReject}: {purchaseId: string; canReject: boolean}) {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [reference, setReference] = useState("");
  const [error, setError] = useState("");
  async function decide(action: "approve" | "reject") {
    if (busy.current) return;
    if (action === "approve" && !reference.trim()) { setError("شماره پیگیری بانکی را وارد کن."); return; }
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/purchases/${purchaseId}`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({action, reference}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "عملیات انجام نشد.");
      window.location.reload();
    } catch (decideError) {
      setError(decideError instanceof Error ? decideError.message : "ارتباط برقرار نشد. دوباره تلاش کنید.");
      busy.current = false;
      setPending(false);
    }
  }
  return <div className="review-actions">
    <input className="field" value={reference} maxLength={120} autoComplete="off" spellCheck={false}
      placeholder="شماره پیگیری بانکی" aria-label="شماره پیگیری بانکی" onChange={(event) => setReference(event.target.value)} />
    <button className="button" type="button" disabled={pending} onClick={() => decide("approve")}>{pending ? "در حال ثبت…" : "تأیید و افزودن اعتبار"}</button>
    {canReject && <button className="button secondary" type="button" disabled={pending} onClick={() => decide("reject")}>رد فیش</button>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </div>;
}
