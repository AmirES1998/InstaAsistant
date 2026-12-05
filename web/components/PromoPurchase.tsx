"use client";
import { createContext, useContext, useState, type ReactNode } from "react";

const PromoContext = createContext("");

export function usePromoCode() {
  return useContext(PromoContext).trim();
}

export function PromoPurchaseProvider({enabled, children}: {enabled: boolean; children: ReactNode}) {
  const [code, setCode] = useState("");
  return <PromoContext.Provider value={code}>
    {enabled && <div className="promo-box">
      <label htmlFor="promo-code">کد تخفیف</label>
      <input id="promo-code" className="field" name="promo-code" value={code} maxLength={80}
        autoComplete="off" spellCheck={false} inputMode="text"
        placeholder="اگر کد اختصاصی داری وارد کن" onChange={(event) => setCode(event.target.value)} />
      <p className="fine">با کد معتبر، پلنی که انتخاب می‌کنی بدون پرداخت و کارت‌به‌کارت به حسابت اضافه می‌شود. هر حساب فقط یک‌بار.</p>
    </div>}
    {children}
  </PromoContext.Provider>;
}
