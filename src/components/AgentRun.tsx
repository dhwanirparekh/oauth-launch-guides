"use client";
import { useState } from "react";
import type { Automation, Step } from "@/lib/types";
import { fill } from "@/lib/template";

/**
 * Composio Agent prepares the step: values pre-filled, exact commands or a pre-filled link ready.
 * The user runs it where they're already signed in (the provider's console, Slack's create-app page), so no OAuth
 * client of ours is needed. Then they confirm, and later steps reuse the result.
 */
export function AgentRun({ step, automation, values, isDone, onSave, onDone, onClose }: {
  step: Step; automation: Automation; values: Record<string, string>; isDone: boolean;
  onSave: (vals: Record<string, string>) => void; onDone: (alsoCompletes: string[]) => void; onClose: () => void;
}) {
  const [form, setForm] = useState<Record<string, string>>(() =>
    Object.fromEntries((automation.fields ?? []).map((f) => [f.key, values[f.key] || fill(f.default, values)])));
  const [editing, setEditing] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [confirmed, setConfirmed] = useState(isDone);
  const [copied, setCopied] = useState<string | null>(null);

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
  const t = (s: string) => fill(s, all);
  const commands = (step.agentCommands ?? []).map(t);
  const copy = async (k: string, v: string) => { await navigator.clipboard.writeText(v); setCopied(k); setTimeout(() => setCopied(null), 1200); };
  const confirm = () => {
    onSave(Object.fromEntries((automation.produces ?? []).map((k) => [k, all[k]]).filter(([, v]) => v)));
    setConfirmed(true);
    onDone(automation.alsoCompletes ?? []);
  };

  return (
    <div className="card p-4 flex flex-col gap-3 text-[13px] border-accent/40">
      <div className="flex items-center justify-between">
        <div className="font-medium">✦ Composio Agent prepared this</div>
        <button className="text-muted hover:text-fg text-[16px] leading-none" onClick={onClose} aria-label="Close">×</button>
      </div>

      {(automation.fields ?? []).length > 0 && (
        <div className="flex flex-col gap-1.5">
          {(automation.fields ?? []).map((f) => (
            <div key={f.key}>
              <div className="flex items-center gap-2">
                <span className="text-muted w-[110px] shrink-0">{f.label}</span>
                {editing === f.key ? (
                  <input className="input !py-1 text-[13px] font-mono" autoFocus value={form[f.key]}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} onBlur={() => setEditing(null)} onKeyDown={(e) => e.key === "Enter" && setEditing(null)} />
                ) : (
                  <>
                    <span className="font-mono truncate">{form[f.key]}</span>
                    <button className="link text-[12px]" onClick={() => copy(f.key, form[f.key])}>{copied === f.key ? "Copied" : "Copy"}</button>
                    <button className="link text-[12px]" onClick={() => setEditing(f.key)}>Change</button>
                  </>
                )}
              </div>
              {editing === f.key && f.hint && <div className="text-[11.5px] text-faint mt-1 ml-[118px]">{f.hint}</div>}
            </div>
          ))}
        </div>
      )}

      {commands.length > 0 && !automation.commandsAlt && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-muted">Commands</span>
            <button className="link text-[12px]" onClick={() => copy("cmd", commands.join("\n"))}>{copied === "cmd" ? "Copied" : "Copy"}</button>
          </div>
          <pre className="bg-raised rounded-md p-2 text-[11.5px] overflow-x-auto">{commands.join("\n")}</pre>
        </div>
      )}

      <ol className="flex flex-col gap-1.5">
        {automation.howTo.map((h, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="w-[18px] h-[18px] shrink-0 mt-px rounded-full bg-raised border border-line text-[10.5px] text-muted grid place-items-center">{i + 1}</span>
            <span>{t(h)}</span>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-2">
        {commands.length > 0 && !automation.commandsAlt && (
          <button className="btn btn-ghost" onClick={() => copy("cmd", commands.join("\n"))}>{copied === "cmd" ? "✓ Copied" : "Copy commands"}</button>
        )}
        <a className="btn btn-primary" href={t(automation.open.url)} target="_blank" rel="noreferrer" onClick={() => setOpened(true)}>
          {automation.open.label} ↗
        </a>
      </div>

      {confirmed ? (
        <div className="rounded-md bg-[#22c55e]/10 border border-[#22c55e]/40 px-3 py-2">
          <span className="text-[#22c55e]">✓</span> <span className="font-medium">{t(automation.result)}</span>
          <div className="text-[12px] text-muted mt-0.5">
            Step marked done{automation.alsoCompletes?.length ? ", along with the step it also covers" : ""}.{automation.produces?.length ? " Later steps use this automatically." : ""}
          </div>
        </div>
      ) : (
        <div className={`flex flex-wrap items-center gap-2 pt-2 border-t border-line ${opened ? "" : "opacity-70"}`}>
          <span className="text-muted flex-1 min-w-[200px]">
            {automation.produces?.includes("projectId") ? <>Did it work? Check the project ID matches the one Google created.</> : <>Did it work?</>}
          </span>
          <button className="btn btn-ghost" onClick={confirm}>Yes, it worked</button>
        </div>
      )}

      {automation.commandsAlt && commands.length > 0 && (
        <details className="text-[12.5px]">
          <summary className="cursor-pointer text-muted hover:text-fg">Prefer a terminal? Run it in Cloud Shell instead</summary>
          <div className="flex items-center justify-between mt-2 mb-1">
            <span className="text-muted">Commands</span>
            <button className="link text-[12px]" onClick={() => copy("cmd", commands.join("\n"))}>{copied === "cmd" ? "Copied" : "Copy"}</button>
          </div>
          <pre className="bg-raised rounded-md p-2 text-[11.5px] overflow-x-auto">{commands.join("\n")}</pre>
          <a className="link text-[12px] inline-block mt-1.5" href={automation.commandsAlt.url} target="_blank" rel="noreferrer" onClick={() => setOpened(true)}>{automation.commandsAlt.label} ↗</a>
        </details>
      )}

      {(automation.files ?? []).map((f) => {
        const body = t(f.content);
        return (
          <details key={f.name} className="text-[12.5px]">
            <summary className="cursor-pointer text-muted hover:text-fg">See {f.name}</summary>
            <div className="flex justify-end mt-1"><button className="link text-[12px]" onClick={() => copy(f.name, body)}>{copied === f.name ? "Copied" : "Copy"}</button></div>
            <pre className="bg-raised rounded-md p-2 text-[11.5px] overflow-x-auto">{body}</pre>
          </details>
        );
      })}
    </div>
  );
}
