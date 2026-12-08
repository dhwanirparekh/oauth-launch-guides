"use client";
import { useEffect, useState } from "react";
import type { Automation, Step } from "@/lib/types";
import { fill } from "@/lib/template";

/** Values the step needs (e.g. project name and ID), the provider link with them filled in, and how to finish there. */
export function buildRun(automation: Automation, values: Record<string, string>, edits: Record<string, string>) {
  const form: Record<string, string> = Object.fromEntries((automation.fields ?? []).map((f) =>
    [f.key, edits[f.key] ?? (values[f.key] || fill(f.default, values))]));
  const base: Record<string, string> = { ...values, ...form };
  // A Slack-style app manifest from the chosen name, redirect URL and selected scopes.
  const manifest = base.appName ? {
    display_information: { name: base.appName },
    features: { bot_user: { display_name: base.appName } },
    oauth_config: { redirect_urls: [base.redirectUrl], scopes: { bot: JSON.parse(base.scopesJson || "[]") } },
  } : undefined;
  const all: Record<string, string> = {
    ...base,
    manifestPretty: manifest ? JSON.stringify(manifest, null, 2) : "",
    manifestEncoded: manifest ? encodeURIComponent(JSON.stringify(manifest)) : "",
  };
  return { form, all, t: (s: string) => fill(s, all) };
}

const CopyIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);
const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
);
const PencilIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);
const iconBtn = "w-7 h-7 grid place-items-center rounded-md text-muted hover:text-fg hover:bg-raised";

/**
 * The step's prepared values and instructions, shown inline. The user finishes on the provider's page,
 * signed in as themselves, then uses the step's normal Mark done. Values are saved for later steps.
 */
export function AgentRun({ step, automation, values, edits, onEdit, isDone, onSave }: {
  step: Step; automation: Automation; values: Record<string, string>; edits: Record<string, string>;
  onEdit: (edits: Record<string, string>) => void; isDone: boolean; onSave: (vals: Record<string, string>) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const { form, all, t } = buildRun(automation, values, edits);
  const commands = (step.agentCommands ?? []).map(t);
  const copy = async (k: string, v: string) => { await navigator.clipboard.writeText(v); setCopied(k); setTimeout(() => setCopied(null), 1200); };
  const produced = Object.fromEntries((automation.produces ?? []).map((k) => [k, all[k]]).filter(([, v]) => v));
  const producedKey = JSON.stringify(produced);

  // Once the step is marked done, later steps reuse what it produced (e.g. the project ID).
  useEffect(() => {
    if (isDone && Object.keys(produced).length) onSave(produced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDone, producedKey]);

  return (
    <div className="flex flex-col gap-4 text-[14px]">
      {(automation.fields ?? []).length > 0 && (
        <div className="flex flex-col gap-1">
          {(automation.fields ?? []).map((f) => (
            <div key={f.key}>
              <div className="flex items-center gap-2 min-h-[32px]">
                <span className="text-muted w-[120px] shrink-0 text-[13px]">{f.label}</span>
                {editing === f.key ? (
                  <input className="input !py-1 text-[13px] font-mono max-w-[360px]" autoFocus value={form[f.key]}
                    onChange={(e) => onEdit({ ...edits, [f.key]: e.target.value })} onBlur={() => setEditing(null)} onKeyDown={(e) => e.key === "Enter" && setEditing(null)} />
                ) : (
                  <>
                    <span className="font-mono text-[13px] truncate">{form[f.key]}</span>
                    <button className={iconBtn} onClick={() => copy(f.key, form[f.key])} title={copied === f.key ? "Copied" : `Copy ${f.label.toLowerCase()}`} aria-label={`Copy ${f.label.toLowerCase()}`}>
                      {copied === f.key ? <span className="text-[#22c55e]"><CheckIcon /></span> : <CopyIcon />}
                    </button>
                    <button className={`${iconBtn} -ml-1`} onClick={() => setEditing(f.key)} title={`Change ${f.label.toLowerCase()}`} aria-label={`Change ${f.label.toLowerCase()}`}><PencilIcon /></button>
                  </>
                )}
              </div>
              {editing === f.key && f.hint && <div className="text-[11.5px] text-faint mt-1 ml-[128px]">{f.hint}</div>}
            </div>
          ))}
        </div>
      )}

      {commands.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-muted text-[13px]">Commands</span>
            <button className={iconBtn} onClick={() => copy("cmd", commands.join("\n"))} title="Copy commands" aria-label="Copy commands">
              {copied === "cmd" ? <span className="text-[#22c55e]"><CheckIcon /></span> : <CopyIcon />}
            </button>
          </div>
          <pre className="bg-raised rounded-md p-2 text-[11.5px] overflow-x-auto">{commands.join("\n")}</pre>
        </div>
      )}

      <ol className="flex flex-col gap-3">
        {automation.howTo.map((h, i) => (
          <li key={i} className="flex gap-3">
            <span className="w-5 h-5 shrink-0 mt-0.5 rounded-full bg-raised border border-line text-[11px] text-muted grid place-items-center">{i + 1}</span>
            <span className="leading-relaxed">{t(h)}</span>
          </li>
        ))}
      </ol>

      {(automation.files ?? []).map((f) => {
        const body = t(f.content);
        return (
          <details key={f.name} className="text-[12.5px]">
            <summary className="cursor-pointer text-muted hover:text-fg">See {f.name}</summary>
            <div className="flex justify-end mt-1">
              <button className={iconBtn} onClick={() => copy(f.name, body)} title={`Copy ${f.name}`} aria-label={`Copy ${f.name}`}>
                {copied === f.name ? <span className="text-[#22c55e]"><CheckIcon /></span> : <CopyIcon />}
              </button>
            </div>
            <pre className="bg-raised rounded-md p-2 text-[11.5px] overflow-x-auto">{body}</pre>
          </details>
        );
      })}
    </div>
  );
}
