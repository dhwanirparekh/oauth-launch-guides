"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/BrandMark";

// Line icons that say what each page is: apps grid, saved guides (book), and the developer (person).
const svg = (children: React.ReactNode) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const ICONS = {
  apps: svg(<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>),
  guides: svg(<><path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6.5A2.5 2.5 0 0 0 4 21.5v-2Z" /><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H19" /><path d="M8 7h7M8 11h5" /></>),
  profile: svg(<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>),
};

const NAV: { href: string; label: string; icon: React.ReactNode }[] = [
  { href: "/", label: "Composio Agent", icon: <span className="text-[13px]">✦</span> },
  { href: "/apps", label: "Guide Library", icon: ICONS.apps },
  { href: "/history", label: "My Guides", icon: ICONS.guides },
  { href: "/profile", label: "Developer Profile", icon: ICONS.profile },
];

const isReading = (p: string) => /^\/apps\/[^/]+/.test(p) || p.startsWith("/g/") || p.startsWith("/investigate") || p.startsWith("/share");

export function Sidebar() {
  const path = usePathname();
  // Collapsed by default while reading a guide; the user can toggle either way.
  const [collapsed, setCollapsed] = useState(isReading(path));
  useEffect(() => setCollapsed(isReading(path)), [path]);

  return (
    <aside className={`${collapsed ? "w-[56px]" : "w-[220px]"} shrink-0 border-r border-line bg-panel hidden md:flex flex-col sticky top-0 h-screen transition-[width] duration-150`}>
      <div className={`py-3 flex items-center gap-2 border-b border-line ${collapsed ? "justify-center px-2" : "px-3"}`}>
        <button onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? "Expand menu" : "Collapse menu"} title={collapsed ? "Expand menu" : "Collapse menu"}
          className="w-8 h-8 shrink-0 rounded-md grid place-items-center hover:bg-raised">
          <BrandMark size={22} />
        </button>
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
              <span className="w-4 h-4 grid place-items-center shrink-0">{n.icon}</span>
              {!collapsed && n.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

