"use client";
import { useEffect, useId, useRef, useState } from "react";

export type SelectOption = { value: string; label: string; hint?: string };

/** Styled replacement for a native <select>: inset chevron, popover list, keyboard support. */
export function Select({ value, options, onChange, size = "md", ariaLabel, className = "" }: {
  value: string; options: SelectOption[]; onChange: (v: string) => void; size?: "sm" | "md"; ariaLabel?: string; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open, options, value]);

  const pick = (i: number) => { onChange(options[i].value); setOpen(false); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { setOpen(false); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      setActive((a) => (a + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
    }
    if ((e.key === "Enter" || e.key === " ") && open) { e.preventDefault(); pick(active); }
  };

  const sm = size === "sm";
  return (
    <div ref={root} className={`relative inline-block ${className}`}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)} onKeyDown={onKey}
        className={`w-full flex items-center gap-3 rounded-lg border bg-bg text-left text-fg transition-colors ${open ? "border-accent" : "border-line hover:border-muted"} ${sm ? "h-8 pl-2.5 pr-2 text-[12.5px]" : "h-10 pl-3.5 pr-3 text-[14px]"}`}>
        <span className="flex-1 truncate">{current?.label}</span>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
          className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}><path d="M4 6l4 4 4-4" /></svg>
      </button>
      {open && (
        <ul id={listId} role="listbox" className="absolute z-40 mt-1.5 min-w-full w-max max-w-[340px] rounded-lg border border-line bg-panel p-1 shadow-lg">
          {options.map((o, i) => {
            const selected = o.value === value;
            return (
              <li key={o.value} role="option" aria-selected={selected} onMouseEnter={() => setActive(i)} onMouseDown={(e) => { e.preventDefault(); pick(i); }}
                className={`flex items-start gap-2 rounded-md cursor-pointer ${sm ? "px-2 py-1.5 text-[12.5px]" : "px-2.5 py-2 text-[13.5px]"} ${i === active ? "bg-raised" : ""}`}>
                <span className="w-3.5 shrink-0 pt-0.5 text-accent">
                  {selected && <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3L13 4.5" /></svg>}
                </span>
                <span className="flex-1">
                  <span className="block text-fg">{o.label}</span>
                  {o.hint && <span className="block text-[12px] text-muted mt-0.5">{o.hint}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
