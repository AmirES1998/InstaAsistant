"use client";

import { Icon } from "./Icon.tsx";

export const THEME_STORAGE_KEY = "reelsgram-theme";

export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = next;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable in private mode; the theme still switches for this page.
    }
  }

  return (
    <button
      type="button"
      className="text-button theme-toggle"
      onClick={toggle}
      aria-label="تغییر تم روشن و تیره"
      title="تغییر تم روشن و تیره"
    >
      <span className="theme-icon theme-icon-sun"><Icon name="sun" size={18} /></span>
      <span className="theme-icon theme-icon-moon"><Icon name="moon" size={18} /></span>
      <span className="theme-label theme-label-light">تم روشن</span>
      <span className="theme-label theme-label-dark">تم تیره</span>
    </button>
  );
}
