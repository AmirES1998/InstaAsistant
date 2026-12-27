# Layouts

Root layout sets lang=fa and dir=rtl. Authenticated pages use TopBar.

## web/app/layout.tsx

```tsx
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Vazirmatn } from "next/font/google";
import { BRAND_NAME } from "@/lib/brand.ts";
import "./creator.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600"],
  variable: "--font",
});

export const metadata: Metadata = {
  title: BRAND_NAME,
  applicationName: BRAND_NAME,
  description: "ریلزهای ترند اینستاگرام را پیدا کن و از الگوی آن‌ها برای محتوای بعدی‌ات ایده بگیر.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body className={`${vazirmatn.className} ${vazirmatn.variable}`}>{children}</body>
    </html>
  );
}

```

## web/components/TopBar.tsx

```tsx
"use client";

import { useEffect, useState } from "react";
import { Brand } from "./Brand.tsx";

export function TopBar() {
  const [label, setLabel] = useState("");

  useEffect(() => {
    fetch("/api/me")
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as { remaining: number; limit: number };
        const format = new Intl.NumberFormat("fa-IR");
        setLabel(`${format.format(data.remaining)} از ${format.format(data.limit)} باقی مانده`);
      })
      .catch(() => undefined);
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  return (
    <header className="top">
      <Brand href="/studio" />
      <span className="quota">{label}</span>
      <a className="text-button buy-credits-link" href="/studio/plans">خرید اعتبار</a>
      <button className="text-button" type="button" onClick={logout}>
        خروج
      </button>
    </header>
  );
}

```

## web/components/Brand.tsx

See the [shared ReelsGram wordmark](components.md#brand).

