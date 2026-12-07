"use client";
import { useEffect, useState } from "react";

/** Sun/moon switch pinned to the top-right corner of every page. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark"), []);
  const flip = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem("olg.theme", next);
  };
  const dark = theme === "dark";
  return (
    <button onClick={flip} role="switch" aria-checked={dark} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="fixed top-3 right-4 z-50 h-8 w-[60px] rounded-full border border-line bg-panel shadow-sm flex items-center px-1 hover:border-muted">
      <span className={`absolute top-1 h-6 w-6 rounded-full bg-raised border border-line transition-[left] duration-150 ${dark ? "left-[31px]" : "left-1"}`} />
      <span className={`relative z-10 w-6 grid place-items-center ${dark ? "text-muted" : "text-fg"}`}>
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><circle cx="8" cy="8" r="3" /><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" /></svg>
      </span>
      <span className={`relative z-10 w-6 ml-auto grid place-items-center ${dark ? "text-fg" : "text-muted"}`}>
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7z" /></svg>
      </span>
    </button>
  );
}
