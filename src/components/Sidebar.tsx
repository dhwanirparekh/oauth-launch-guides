"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "Agent", icon: "✦" },
  { href: "/apps", label: "App Library", icon: "▦" },
  { href: "/history", label: "My Guides", icon: "≡" },
  { href: "/profile", label: "Developer Profile", icon: "◉" },
];

export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="w-[220px] shrink-0 border-r border-line bg-panel hidden md:flex flex-col sticky top-0 h-screen">
      <div className="px-4 py-4 flex items-center gap-2 border-b border-line">
        <div className="w-6 h-6 rounded-md bg-white text-black grid place-items-center text-[13px] font-bold">O</div>
        <div className="leading-tight">
          <div className="text-[13px] font-semibold">OAuth Launch Guide</div>
          <div className="text-[10px] text-muted font-mono tracking-wider">FOR COMPOSIO DEVS</div>
        </div>
      </div>
      <nav className="p-2 flex flex-col gap-0.5">
        {NAV.map((n) => {
          const active = n.href === "/" ? path === "/" || path.startsWith("/investigate") : path.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-[13px] ${active ? "bg-raised text-fg" : "text-muted hover:text-fg hover:bg-raised"}`}
            >
              <span className="w-4 text-center text-[12px]">{n.icon}</span>
              {n.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto p-3 text-[11px] text-faint leading-relaxed border-t border-line">
        Guides are researched from provider docs and firsthand console tests. Always confirm against the linked sources.
      </div>
    </aside>
  );
}
