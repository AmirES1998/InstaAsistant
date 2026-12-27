"use client";

import { useEffect, useState } from "react";
import { Brand } from "./Brand.tsx";
import { Icon } from "./Icon.tsx";
import { ThemeToggle } from "./ThemeToggle.tsx";

export function TopBar() {
  const [label, setLabel] = useState("");
  const [admin, setAdmin] = useState(false);

  useEffect(() => {
    fetch("/api/me")
      .then(async (response) => {
        if (!response.ok) return;
        const data = (await response.json()) as { remaining: number; limit: number; admin?: boolean };
        const format = new Intl.NumberFormat("fa-IR");
        setLabel(`${format.format(data.remaining)} از ${format.format(data.limit)} باقی مانده`);
        setAdmin(data.admin === true);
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
      <a className="text-button buy-credits-link" href="/studio/plans"><Icon name="wallet" size={18} />خرید اعتبار</a>
      {admin && <span className="admin-links">
        <a className="text-button" href="/studio/admin/receipts"><Icon name="check" size={18} />فیش‌ها</a>
        <a className="text-button" href="/studio/admin/activity"><Icon name="clock" size={18} />تعاملات</a>
        <a className="text-button" href="/studio/admin/logs"><Icon name="stack" size={18} />لاگ‌ها</a>
      </span>}
      <ThemeToggle />
      <button className="text-button" type="button" onClick={logout}>
        <Icon name="logout" size={18} /> خروج
      </button>
    </header>
  );
}
