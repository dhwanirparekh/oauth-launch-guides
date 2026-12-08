"use client";
import { useState } from "react";
import type { FormRow } from "@/lib/types";
import { fill } from "@/lib/template";

export const CopyIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);
export const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
);
export const PencilIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);
export const iconBtn = "w-7 h-7 grid place-items-center rounded-md text-muted hover:text-fg hover:bg-raised";

/** A value only the developer knows, like "<your email>": shown muted, not copied. */
const isPlaceholder = (v: string) => /^<[^>]+>$/.test(v.trim());

/**
 * The provider's form as a table: field label as it appears there, the value to enter, and copy/edit icons,
 * so the developer can fill it in field by field without reading prose.
 */
export function FormTable({ rows, values, onEdit, asking, hints, onShowChat }: {
  rows: FormRow[]; values: Record<string, string>; onEdit?: (key: string, value: string) => void;
  /** The key Composio Agent is asking for in the chat right now; other missing values are asked after it. */
  asking?: string; hints?: Record<string, string>;
  /** Bring the chat back with the open question (e.g. if it was closed). */
  onShowChat?: () => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  const copy = async (i: number, v: string) => { await navigator.clipboard.writeText(v); setCopied(i); setTimeout(() => setCopied(null), 1200); };

  return (
    <div className="rounded-lg border border-line overflow-hidden">
      <table className="w-full text-[13.5px]">
        <thead>
          <tr className="bg-raised/60 text-left">
            <th className="label !text-[10.5px] font-medium px-3 py-2 w-[38%]">Field</th>
            <th className="label !text-[10.5px] font-medium px-3 py-2">Enter or choose</th>
            <th className="w-[72px]" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const v = r.key && values[r.key] ? values[r.key] : fill(r.value, values);
            const placeholder = isPlaceholder(v);
            const canEdit = !!(r.key && onEdit);
            return (
              <tr key={i} className="border-t border-line align-top">
                <td className="px-3 py-2.5 text-muted">{r.label}</td>
                <td className="px-3 py-2.5">
                  {editing === r.key && r.key ? (
                    <>
                      <input className="input !py-1 text-[13px] font-mono" autoFocus value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={() => { if (draft.trim()) onEdit!(r.key!, draft.trim()); setEditing(null); }}
                        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") setEditing(null); }} />
                      {hints?.[r.key] && <div className="text-[11.5px] text-faint mt-1">{hints[r.key]}</div>}
                    </>
                  ) : r.pick ? (
                    <span className="inline-flex items-center gap-1.5"><span className="text-faint text-[11px]">Choose</span><span className="font-medium">{v}</span></span>
                  ) : placeholder && r.ask ? (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <span className="chip bg-warn-bg text-warn">Needed</span>
                      {asking === r.key ? (
                        <button className="text-[12.5px] text-accent hover:underline" onClick={onShowChat}>Composio Agent is asking you in the chat</button>
                      ) : (
                        <span className="text-muted">{v.slice(1, -1)}</span>
                      )}
                    </span>
                  ) : placeholder ? (
                    <span className="text-muted italic">{v.slice(1, -1)}</span>
                  ) : (
                    <span className="font-mono text-[12.5px] break-all">{v}</span>
                  )}
                </td>
                <td className="px-2 py-1.5">
                  <div className="flex justify-end">
                    {!r.pick && !placeholder && (
                      <button className={iconBtn} onClick={() => copy(i, v)} title={copied === i ? "Copied" : `Copy ${r.label.toLowerCase()}`} aria-label={`Copy ${r.label.toLowerCase()}`}>
                        {copied === i ? <span className="text-ok"><CheckIcon /></span> : <CopyIcon />}
                      </button>
                    )}
                    {canEdit && editing !== r.key && (
                      <button className={iconBtn} onClick={() => { setDraft(placeholder ? "" : v); setEditing(r.key!); }} title={`Change ${r.label.toLowerCase()}`} aria-label={`Change ${r.label.toLowerCase()}`}><PencilIcon /></button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
