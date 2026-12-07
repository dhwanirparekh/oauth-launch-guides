"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Agent", icon: "✦" },
  { href: "/apps", label: "App Library", icon: "▦" },
  { href: "/history", label: "My Guides", icon: "≡" },
  { href: "/profile", label: "Developer Profile", icon: "◉" },
];

const isReading = (p: string) => /^\/apps\/[^/]+/.test(p) || p.startsWith("/g/") || p.startsWith("/investigate") || p.startsWith("/share");

export function Sidebar() {
  const path = usePathname();
  // Collapsed by default while reading a guide; the user can toggle either way.
  const [collapsed, setCollapsed] = useState(isReading(path));
  useEffect(() => setCollapsed(isReading(path)), [path]);

  return (
    <aside className={`${collapsed ? "w-[56px]" : "w-[220px]"} shrink-0 border-r border-line bg-panel hidden md:flex flex-col sticky top-0 h-screen transition-[width] duration-150`}>
      <div className={`py-4 flex items-center gap-2 border-b border-line ${collapsed ? "justify-center px-2" : "px-4"}`}>
        <Link href="/" className="w-6 h-6 shrink-0 rounded-md bg-primary text-primary-fg grid place-items-center text-[13px] font-bold">O</Link>
        {!collapsed && (
          <div className="leading-tight flex-1 min-w-0">
            <div className="text-[13px] font-semibold">OAuth Launch Guide</div>
            <div className="text-[10px] text-muted font-mono tracking-wider">FOR COMPOSIO DEVS</div>
          </div>
        )}
      </div>
      <nav className="p-2 flex flex-col gap-0.5">
        {NAV.map((n) => {
          const active = n.href === "/" ? path === "/" || path.startsWith("/investigate") : path.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href} title={collapsed ? n.label : undefined}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] ${collapsed ? "justify-center" : ""} ${active ? "bg-raised text-fg" : "text-muted hover:text-fg hover:bg-raised"}`}>
              <span className="w-4 text-center text-[12px]">{n.icon}</span>
              {!collapsed && n.label}
            </Link>
          );
        })}
      </nav>
      <ThemeToggle collapsed={collapsed} />
      <button onClick={() => setCollapsed((c) => !c)} title={collapsed ? "Expand menu" : "Collapse menu"}
        className={`mx-2 mb-2 px-2.5 py-1.5 rounded-md text-[12px] text-muted hover:text-fg hover:bg-raised flex items-center gap-2 ${collapsed ? "justify-center" : ""}`}>
        <span>{collapsed ? "»" : "«"}</span>{!collapsed && "Collapse"}
      </button>
    </aside>
  );
}

function ThemeToggle({ collapsed }: { collapsed: boolean }) {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark"), []);
  const flip = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem("olg.theme", next);
  };
  const label = theme === "dark" ? "Light mode" : "Dark mode";
  return (
    <button onClick={flip} title={label}
      className={`mt-auto mx-2 px-2.5 py-1.5 rounded-md text-[12px] text-muted hover:text-fg hover:bg-raised flex items-center gap-2 ${collapsed ? "justify-center" : ""}`}>
      <span>{theme === "dark" ? "☀" : "☾"}</span>{!collapsed && label}
    </button>
  );
}
