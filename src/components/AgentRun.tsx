"use client";
import { useEffect, useRef, useState } from "react";
import type { Automation, Step } from "@/lib/types";
import { fill } from "@/lib/template";

type Phase = "ready" | "account" | "signing" | "running" | "done";

/**
 * Composio Agent running a step itself: confirm the pre-filled values, sign in once, watch it work,
 * get the result. In this demo the sign-in and run are simulated; the real commands sit underneath.
 */
export function AgentRun({ step, automation, values, isDone, onSave, onDone, onClose }: {
  step: Step; automation: Automation; values: Record<string, string>; isDone: boolean;
  onSave: (vals: Record<string, string>) => void; onDone: () => void; onClose: () => void;
}) {
  const initial = () => Object.fromEntries((automation.fields ?? []).map((f) => [f.key, values[f.key] || fill(f.default, values)]));
  const [form, setForm] = useState<Record<string, string>>(initial);
  const [choice, setChoice] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>(isDone ? "done" : "ready");
  const [shown, setShown] = useState(isDone ? automation.actions.length : 0);
  const [copied, setCopied] = useState<string | null>(null);
  const acct = automation.account;
  const [account, setAccount] = useState(acct ? values[acct.key] ?? "" : "");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const orgFlag = automation.choice && choice === 1 ? " --organization=<your-org-id>" : "";
  const all: Record<string, string> = {
    ...values, ...form, orgFlag,
    ...(acct ? { [acct.key]: account } : {}),
    account: automation.choice ? automation.choice.options[choice].replace(/^Personal (.*)$/, "personal account, no organization") : "",
  };
  const t = (s: string) => fill(s, all);

  // The sign-in first asks which account (pre-filled if you signed in before), then runs.
  const start = () => (acct && !account ? setPhase("account") : run());
  const run = () => {
    setPhase("signing");
    const n = automation.actions.length;
    timers.current.push(setTimeout(() => { setPhase("running"); setShown(1); }, 1300));
    for (let i = 2; i <= n; i++) timers.current.push(setTimeout(() => setShown(i), 1300 + (i - 1) * 900));
    timers.current.push(setTimeout(() => {
      const keep = Object.fromEntries((automation.produces ?? []).map((k) => [k, all[k]]).filter(([, v]) => v));
      onSave(keep);
      setPhase("done");
      onDone();
    }, 1300 + n * 900));
  };
  const copy = async (k: string, v: string) => { await navigator.clipboard.writeText(v); setCopied(k); setTimeout(() => setCopied(null), 1200); };
  const commands = (step.agentCommands ?? []).map(t);

  return (
    <div className="card p-4 flex flex-col gap-3 text-[13px] border-accent/40">
      <div className="flex items-center justify-between">
        <div className="font-medium">✦ Composio Agent</div>
        <button className="text-muted hover:text-fg text-[16px] leading-none" onClick={onClose} aria-label="Close">×</button>
      </div>

      {phase === "ready" && (
        <>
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
                      <button className="link text-[12px]" onClick={() => setEditing(f.key)}>Change</button>
                    </>
                  )}
                </div>
                {editing === f.key && f.hint && <div className="text-[11.5px] text-faint mt-1 ml-[118px]">{f.hint}</div>}
              </div>
            ))}
            {automation.choice && (
              <div className="flex items-center gap-2">
                <span className="text-muted w-[110px] shrink-0">{automation.choice.label}</span>
                <span>{automation.choice.options[choice]}</span>
                <button className="link text-[12px]" onClick={() => setChoice((c) => (c + 1) % automation.choice!.options.length)}>Change</button>
              </div>
            )}
          </div>
          {acct && account && (
            <div className="flex items-center gap-2">
              <span className="text-muted w-[110px] shrink-0">{acct.label}</span>
              <span>{account}</span>
              <button className="link text-[12px]" onClick={() => { setAccount(""); setPhase("account"); }}>Switch</button>
            </div>
          )}
          <button className="btn btn-primary self-start" onClick={start}>{automation.signIn} and run →</button>
        </>
      )}

      {phase === "account" && acct && (
        <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); if (account.trim()) run(); }}>
          <div className="font-medium">{automation.signIn}</div>
          <label className="text-muted text-[12.5px]">Which {acct.label.toLowerCase()} should this go into?</label>
          <input className="input text-[13px]" autoFocus placeholder={acct.placeholder} value={account} onChange={(e) => setAccount(e.target.value)} />
          <div className="flex gap-2">
            <button className="btn btn-primary" disabled={!account.trim()}>Continue</button>
            <button type="button" className="btn btn-ghost" onClick={() => setPhase("ready")}>Back</button>
          </div>
        </form>
      )}

      {phase === "signing" && <div className="pulse text-muted">Signing in{account ? ` as ${account}` : ""}…</div>}

      {(phase === "running" || phase === "done") && (
        <ul className="flex flex-col gap-1.5">
          {automation.actions.slice(0, shown).map((a, i) => {
            const active = phase === "running" && i === shown - 1;
            return (
              <li key={i} className="flex gap-2">
                <span className={active ? "text-muted pulse" : "text-[#22c55e]"}>{active ? "●" : "✓"}</span>
                <span className={active ? "text-fg" : "text-muted"}>{t(a)}{active ? "…" : ""}</span>
              </li>
            );
          })}
        </ul>
      )}

      {phase === "done" && (
        <div className="rounded-md bg-[#22c55e]/10 border border-[#22c55e]/40 px-3 py-2">
          <span className="text-[#22c55e]">✓</span> <span className="font-medium">{t(automation.result)}</span>
          <div className="text-[12px] text-muted mt-0.5">Step marked done{automation.produces?.length ? ". Later steps use this automatically." : "."}</div>
          {automation.link && (
            <div className="mt-1.5 text-[12.5px]">
              <a className="link" href={t(automation.link.url)} target="_blank" rel="noreferrer">{automation.link.label} ↗</a>
              <span className="text-faint"> · It won&apos;t be there yet: this run was simulated.</span>
            </div>
          )}
        </div>
      )}

      <div className="rounded-md border border-warn/40 bg-warn-bg px-2.5 py-1.5 text-[12px] text-warn">
        Simulated for the demo: no real sign-in happens and nothing is created in your account. To do it for real, run the commands under &ldquo;Prefer to run it yourself?&rdquo;.
      </div>

      <details className="text-[12.5px]">
        <summary className="cursor-pointer text-muted hover:text-fg">Prefer to run it yourself?</summary>
        <div className="mt-2 flex flex-col gap-2">
          {step.agentNeeds && <div className="text-muted">First: {step.agentNeeds}</div>}
          {(automation.files ?? []).map((f) => {
            const body = t(f.content);
            return (
              <div key={f.name}>
                <div className="flex items-center justify-between mb-1"><span className="font-mono text-[12px]">{f.name}</span><button className="link text-[12px]" onClick={() => copy(f.name, body)}>{copied === f.name ? "Copied" : "Copy"}</button></div>
                <pre className="bg-raised rounded-md p-2 text-[11.5px] overflow-x-auto">{body}</pre>
              </div>
            );
          })}
          {commands.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-1"><span className="text-muted">Commands</span><button className="link text-[12px]" onClick={() => copy("cmd", commands.join("\n"))}>{copied === "cmd" ? "Copied" : "Copy"}</button></div>
              <pre className="bg-raised rounded-md p-2 text-[11.5px] overflow-x-auto">{commands.join("\n")}</pre>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
