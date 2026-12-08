"use client";
import { useEffect, useRef, useState } from "react";
import type { AssistContext, Guide, StepResult } from "@/lib/types";
import { useProfile } from "@/lib/profile";
import { readEvents } from "@/lib/readStream";
import { Markdown } from "./Markdown";
import { humanizeStepIds } from "@/lib/template";

/** A screenshot or PDF the developer attached, sent to Claude as an image or document block. */
type Attachment = { name: string; mediaType: string; data: string };
type Msg = { role: "user" | "assistant"; content: string; display?: string; attachment?: Attachment; notes?: string[]; error?: boolean; result?: StepResult; stepId?: string };
/** A value Composio Agent asks the user for, to fill a form row (e.g. the support email). */
export type AgentAsk = { id: number; key: string; label: string; question: string; known?: Record<string, string> };
export type AgentRequest = { id: number; text: string; display?: string; mode?: "chat" | "step"; stepId?: string };
/** What the agent's latest reply means for the user: it needs an answer, or it finished something on its own. */
export type AgentStatus = { n: number; kind: "waiting"; question: string } | { n: number; kind: "done"; headline: string };

/** The question the agent is waiting on, if any: an open choice in a step result, or a chat reply that ends by asking. */
function statusOf(m: Msg, n: number): AgentStatus | null {
  if (m.role !== "assistant" || m.error) return null;
  if (m.result) {
    const q = m.result.choices.find((c) => c.options.length > 0);
    return q ? { n, kind: "waiting", question: q.question } : { n, kind: "done", headline: m.result.headline };
  }
  const last = m.content.trim().split("\n").map((l) => l.replace(/[*_`>#-]/g, "").trim()).filter(Boolean).pop();
  return last && last.endsWith("?") ? { n, kind: "waiting", question: last } : null;
}

/** Show step numbers the user sees ("step 2") instead of internal ids ("g3"), even if the model slips. */
function humanizeResult(r: StepResult, steps?: { id: string; n: number }[]): StepResult {
  const h = (t: string) => humanizeStepIds(t, steps);
  return {
    ...r, headline: h(r.headline), youDo: r.youDo.map(h), details: r.details ? h(r.details) : r.details,
    outputs: r.outputs.map((o) => ({ ...o, label: h(o.label) })),
    choices: r.choices.map((c) => ({ question: h(c.question), options: c.options.map((o) => ({ label: h(o.label), effect: h(o.effect) })) })),
  };
}
/** True when markdown has real words, not just empty bullets. */
const hasText = (md?: string) => !!md && /[A-Za-z0-9]/.test(md.replace(/^\s*([-*•]|\d+\.)\s*$/gm, ""));
const cleanMd = (md: string) => md.split("\n").filter((l) => !/^\s*([-*•]|\d+\.)\s*$/.test(l)).join("\n");

/** Compact text version of a step result, so follow-up turns keep the context. */
const resultAsText = (r: StepResult) =>
  [`Result: ${r.headline}`, r.scopes?.length ? `Scopes: ${r.scopes.join(", ")}` : "", r.youDo.length ? `You do: ${r.youDo.join("; ")}` : ""].filter(Boolean).join("\n");

export function AgentChat({ guide, done, autoSend, ask, onAnswer, context, onDone, onApplyScopes, onStatus, placeholder }: {
  guide: Guide; done: string[]; autoSend?: AgentRequest; context?: AssistContext;
  /** Ask the user for one value; their next message answers it and fills the table row. */
  ask?: AgentAsk; onAnswer?: (key: string, value: string) => void;
  onDone?: (stepId: string) => void; onApplyScopes?: (scopes: string[]) => void;
  /** Called once each reply finishes, with what (if anything) the agent now needs from the user. */
  onStatus?: (s: AgentStatus | null) => void;
  /** Input hint, e.g. when the chat was opened from a specific step. */
  placeholder?: string;
}) {
  const [profile] = useProfile();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  // Screenshots (PNG, JPEG, WebP, GIF) and PDFs up to 5 MB, read in the browser and sent with the next message.
  const attach = (file?: File | null) => {
    setAttachError(null);
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$|^application\/pdf$/.test(file.type)) { setAttachError("Attach a screenshot (PNG, JPEG, WebP, GIF) or a PDF."); return; }
    if (file.size > 5 * 1024 * 1024) { setAttachError("That file is over 5 MB."); return; }
    const r = new FileReader();
    r.onload = () => setAttachment({ name: file.name || "screenshot.png", mediaType: file.type, data: String(r.result).split(",")[1] ?? "" });
    r.readAsDataURL(file);
  };
  const bottom = useRef<HTMLDivElement>(null);


  // Report each finished reply once, so the page can decide whether to ask for the user's attention.
  const reported = useRef(0);
  useEffect(() => {
    if (busy || msgs.length === 0 || msgs.length === reported.current) return;
    reported.current = msgs.length;
    onStatus?.(statusOf(msgs[msgs.length - 1], msgs.length));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, msgs]);

  const lastAuto = useRef(0);
  useEffect(() => {
    if (autoSend && autoSend.id !== lastAuto.current) {
      lastAuto.current = autoSend.id;
      send(autoSend.text, autoSend);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSend]);

  // A pending question for a form value: the next user message is the answer, handled here without a model call.
  const [pending, setPending] = useState<AgentAsk | null>(null);
  const lastAsk = useRef(0);
  useEffect(() => {
    if (!ask || ask.id === lastAsk.current) return;
    lastAsk.current = ask.id;
    setPending(ask);
    setMsgs((cur) => [...cur, { role: "assistant", content: ask.question }]);
  }, [ask]);
  // Only a plain yes or no is taken as is; anything longer ("not sure", "no idea, what does that mean?") goes to Claude.
  const yesNo = (v: string) => (/^(y|yes|yeah|yep|sure|correct)[.!]?$/i.test(v.trim()) ? "yes" : /^(n|no|nope)[.!]?$/i.test(v.trim()) ? "no" : null);
  const checkAnswer = (key: string, v: string) =>
    key.startsWith("q_") ? (yesNo(v) ? null : "Just yes or no is enough. Which is it?")
    : /email/i.test(key) ? (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : "That doesn't look like an email address. What should I use?")
    : /url/i.test(key) ? (/^https?:\/\/\S+$/.test(v) ? null : "That doesn't look like a full URL (starting with https://). What should I use?")
    : null;

  async function send(text: string, opts: Omit<AgentRequest, "id" | "text"> = {}) {
    if ((!text.trim() && !attachment) || busy) return;
    if (!text.trim()) text = attachment?.mediaType === "application/pdf" ? "What does this document mean for my setup?" : "What's going on in this screenshot, and what should I do?";
    if (pending && !opts.mode && !attachment) {
      let v = text.trim();
      setInput("");
      setMsgs((cur) => [...cur, { role: "user", content: v }]);
      // A plain email, URL or yes/no is taken as is. Anything else ("same", "use my support email")
      // is read by Claude against the values already given.
      if (checkAnswer(pending.key, v)) {
        setBusy(true);
        let got: { value?: string; reply?: string } | null = null;
        try {
          const res = await fetch("/api/answer", { method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ key: pending.key, label: pending.label, question: pending.question, answer: v, known: pending.known ?? {} }) });
          if (res.ok) got = await res.json();
        } catch {}
        setBusy(false);
        // If Claude can't be reached, still handle "same" by reusing the last value of the same kind.
        if (!got && /^(the )?same\b/i.test(v)) {
          const sameKind = Object.values(pending.known ?? {}).filter((x) => !checkAnswer(pending.key, x));
          if (sameKind.length) got = { value: sameKind[sameKind.length - 1] };
        }
        const value = got?.value ? (pending.key.startsWith("q_") ? yesNo(got.value) ?? got.value : got.value) : undefined;
        if (!value || checkAnswer(pending.key, value)) {
          setMsgs((cur) => [...cur, { role: "assistant", content: got?.reply || checkAnswer(pending.key, v)! }]);
          return;
        }
        v = value;
        if (!pending.key.startsWith("q_")) {
          onAnswer?.(pending.key, v);
          setMsgs((cur) => [...cur, { role: "assistant", content: `Got it: **${v}**. I've added it to the table as **${pending.label}**, ready to copy.` }]);
          setPending(null);
          return;
        }
      }
      if (pending.key.startsWith("q_")) {
        const a = yesNo(v)!;
        onAnswer?.(pending.key, a);
        setMsgs((cur) => [...cur, { role: "assistant", content: `Got it (${a}). I've updated **Before you start** to match.` }]);
        setPending(null);
        return;
      }
      onAnswer?.(pending.key, v);
      setMsgs((cur) => [...cur, { role: "assistant", content: `Thanks. I've added it to the table as **${pending.label}**, ready to copy. I'll reuse it in later steps.` }]);
      setPending(null);
      return;
    }
    const history: Msg[] = [...msgs.filter((m) => !m.error), { role: "user", content: text.trim(), display: opts.display, attachment: attachment ?? undefined }];
    setAttachment(null);
    setMsgs([...history, { role: "assistant", content: "", notes: [], stepId: opts.stepId }]);
    setInput("");
    setBusy(true);
    const doneTitles = guide.steps.filter((s) => done.includes(s.id)).map((s) => s.title);
    try {
      const res = await fetch("/api/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guide, profile, progress: doneTitles, context, mode: opts.mode ?? "chat",
          // Only the latest attachment is sent again; earlier ones are summarized by the conversation so far.
          messages: history.map((m, idx) => ({ role: m.role, content: m.result ? resultAsText(m.result) : m.content, ...(m.attachment && idx === history.length - 1 ? { attachment: { mediaType: m.attachment.mediaType, data: m.attachment.data } } : {}) })).filter((m) => m.content),
        }),
      });
      for await (const ev of readEvents(res)) {
        setMsgs((cur) => {
          const copy = [...cur];
          const last = { ...copy[copy.length - 1] };
          if (ev.type === "text") last.content += ev.text;
          else if (ev.type === "search") last.notes = [...(last.notes ?? []), `Searching: ${ev.query}`];
          else if (ev.type === "note") last.notes = [...(last.notes ?? []), ev.text];
          else if (ev.type === "status") last.notes = [...(last.notes ?? []), ev.text];
          else if (ev.type === "error") { last.content = ev.message; last.error = true; }
          else if (ev.type === "step_result") { last.result = ev.result; last.stepId = ev.result.stepId ?? last.stepId; }
          copy[copy.length - 1] = last;
          return copy;
        });
        bottom.current?.scrollIntoView({ behavior: "smooth" });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="px-4 py-3 border-b border-line">
        <div className="font-medium text-[14px]">✦ Composio Agent</div>
        <div className="text-[12px] text-muted">Blockers, scopes, review prep for {guide.provider}. Paste or attach a screenshot of an error. Don&apos;t paste secrets.</div>
      </div>
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {msgs.map((m, i) => (
          <div key={i} className={m.role === "user" ? "self-end max-w-[85%] bg-raised rounded-lg px-3 py-2 text-[13px]" : "text-[13px]"}>
            {m.role === "assistant" && m.notes && m.notes.length > 0 && (
              <div className="mb-1.5 flex flex-col gap-0.5">
                {m.notes.slice(-3).map((n, j) => <div key={j} className="text-[11px] text-faint truncate">· {n}</div>)}
              </div>
            )}
            {m.role === "assistant" ? (
              m.error ? <div className="text-bad">{m.content}</div>
              : m.result ? (
                <StepResultCard result={humanizeResult(m.result, context?.steps)} isDone={!!m.stepId && done.includes(m.stepId)} busy={busy}
                  onChoose={(q, label) => send(`${q} → ${label}. Update the step result.`, { mode: "step", stepId: m.stepId, display: label })}
                  onConfirm={m.stepId && onDone ? () => { onDone(m.stepId!); if (m.result?.scopes?.length) onApplyScopes?.(m.result.scopes); } : undefined}
                  onApplyScopes={m.result.scopes?.length && onApplyScopes ? () => onApplyScopes(m.result!.scopes!) : undefined} />
              )
              : m.content ? <Markdown text={humanizeStepIds(m.content, context?.steps)} /> : <span className="pulse text-muted">Working…</span>
            ) : (
              <>
                {m.attachment && (m.attachment.mediaType.startsWith("image/")
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={`data:${m.attachment.mediaType};base64,${m.attachment.data}`} alt={m.attachment.name} className="max-h-40 rounded mb-1.5" />
                  : <div className="text-[12px] text-muted mb-1">📄 {m.attachment.name}</div>)}
                {m.display ?? m.content}
              </>
            )}
          </div>
        ))}
        <div ref={bottom} />
      </div>
      {(attachment || attachError) && (
        <div className="px-3 pt-2 flex items-center gap-2 text-[12px]">
          {attachment ? <>
            <span className="chip border-line-strong text-fg truncate max-w-[220px]">{attachment.mediaType === "application/pdf" ? "📄" : "🖼"} {attachment.name}</span>
            <button type="button" className="text-muted hover:text-fg" onClick={() => setAttachment(null)} aria-label="Remove attachment">✕</button>
          </> : <span className="text-bad">{attachError}</span>}
        </div>
      )}
      <form className="p-3 border-t border-line flex gap-2" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif,application/pdf" className="hidden" onChange={(e) => { attach(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" className="btn btn-ghost !px-2.5" title="Attach a screenshot or PDF" aria-label="Attach a screenshot or PDF" onClick={() => fileInput.current?.click()}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" /></svg>
        </button>
        <input className="input" onPaste={(e) => { const f = Array.from(e.clipboardData.files)[0]; if (f) { e.preventDefault(); attach(f); } }} placeholder={pending ? `Your answer: ${pending.label}` : placeholder ?? "Ask anything about this setup"} key={pending ? `ask-${pending.id}` : placeholder} autoFocus={!!placeholder || !!pending} value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="btn btn-primary" disabled={busy || (!input.trim() && !attachment)}>Send</button>
      </form>
    </div>
  );
}

function StepResultCard({ result, isDone, busy, onChoose, onConfirm, onApplyScopes }: {
  result: StepResult; isDone: boolean; busy: boolean;
  onChoose: (question: string, label: string) => void; onConfirm?: () => void; onApplyScopes?: () => void;
}) {
  const [copied, setCopied] = useState<number | null>(null);
  const [picked, setPicked] = useState<Record<number, string>>({});
  const copy = async (i: number, v: string) => { await navigator.clipboard.writeText(v); setCopied(i); setTimeout(() => setCopied(null), 1200); };
  return (
    <div className="card p-3 flex flex-col gap-3">
      <div className="font-semibold text-[14px] leading-snug">{result.headline}</div>

      {!!result.scopes?.length && (
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap gap-1.5">{result.scopes.map((s) => <span key={s} className="chip bg-accent-bg text-accent">{s.replace("https://www.googleapis.com/auth/", "")}</span>)}</div>
          <div className="flex gap-3 text-[12px]">
            <button className="link" onClick={() => copy(-1, result.scopes!.join(" "))}>{copied === -1 ? "Copied" : "Copy scopes"}</button>
            {onApplyScopes && <button className="link" onClick={onApplyScopes}>Show in scope mapper</button>}
          </div>
        </div>
      )}

      {result.outputs.map((o, i) => (
        <div key={i} className="flex items-center justify-between gap-2 rounded-md border border-line px-2.5 py-1.5">
          <span className="text-[12.5px] truncate">{o.label}</span>
          <button className="link text-[12px] shrink-0" onClick={() => copy(i, o.value)}>{copied === i ? "Copied" : "Copy"}</button>
        </div>
      ))}

      {result.choices.map((c, i) => (
        <div key={i}>
          <div className="text-[12.5px] text-muted mb-1.5">{c.question}</div>
          <div className="flex flex-wrap gap-1.5">
            {c.options.map((o) => (
              <button key={o.label} title={o.effect} disabled={busy}
                onClick={() => { setPicked((p) => ({ ...p, [i]: o.label })); onChoose(c.question, o.label); }}
                className={`rounded-full border px-2.5 py-1 text-[12px] ${picked[i] === o.label ? "border-accent text-accent" : "border-line-strong hover:border-muted"}`}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      ))}

      {result.youDo.length > 0 && (
        <div>
          <div className="label mb-1 !text-warn">You do</div>
          <ul className="flex flex-col gap-1">{result.youDo.map((y) => <li key={y} className="flex gap-2 text-[12.5px]"><span className="text-faint">○</span>{y}</li>)}</ul>
        </div>
      )}

      {hasText(result.details) && (
        <details className="text-[12.5px]">
          <summary className="cursor-pointer text-muted hover:text-fg">Why, and what I ruled out</summary>
          <div className="mt-1.5"><Markdown text={cleanMd(result.details!)} /></div>
        </details>
      )}

      {onConfirm && (
        <button className={`btn ${isDone ? "btn-ghost" : "btn-primary"} self-start`} disabled={isDone} onClick={onConfirm}>
          {isDone ? "✓ Step done" : "Confirm and mark step done"}
        </button>
      )}
    </div>
  );
}
