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
