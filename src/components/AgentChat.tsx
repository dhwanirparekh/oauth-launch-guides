"use client";
import { useEffect, useRef, useState } from "react";
import type { Guide } from "@/lib/types";
import { useProfile } from "@/lib/profile";
import { readEvents } from "@/lib/readStream";
import { appName } from "@/lib/terms";
import { Markdown } from "./Markdown";

type Msg = { role: "user" | "assistant"; content: string; notes?: string[]; error?: boolean };

export function AgentChat({ guide, done, autoSend, pinned }: { guide: Guide; done: string[]; autoSend?: { id: number; text: string }; pinned?: React.ReactNode }) {
  const [profile] = useProfile();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  const past = profile.pastIntegrations.filter((s) => s !== guide.id);
  const suggestions = [
    `I'm stuck. What's my next step?`,
    `My agent needs to ${guide.capabilities[0]?.action.toLowerCase() ?? "read data"}. Which scopes, and what review?`,
    past[0] ? `Explain ${guide.provider}'s setup in terms of how ${appName(past[0])} works` : `Explain the terminology simply`,
    `How do I avoid getting rejected in review?`,
  ];

  const lastAuto = useRef(0);
  useEffect(() => {
    if (autoSend && autoSend.id !== lastAuto.current) {
      lastAuto.current = autoSend.id;
      send(autoSend.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSend]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    const history: Msg[] = [...msgs.filter((m) => !m.error), { role: "user", content: text.trim() }];
    setMsgs([...history, { role: "assistant", content: "", notes: [] }]);
    setInput("");
    setBusy(true);
    const doneTitles = guide.steps.filter((s) => done.includes(s.id)).map((s) => s.title);
    try {
      const res = await fetch("/api/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guide, profile, progress: doneTitles, messages: history.map(({ role, content }) => ({ role, content })) }),
      });
      for await (const ev of readEvents(res)) {
        setMsgs((cur) => {
          const copy = [...cur];
          const last = { ...copy[copy.length - 1] };
          if (ev.type === "text") last.content += ev.text;
          else if (ev.type === "search") last.notes = [...(last.notes ?? []), `Searching: ${ev.query}`];
          else if (ev.type === "note") last.notes = [...(last.notes ?? []), ev.text];
          else if (ev.type === "error") { last.content = ev.message; last.error = true; }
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
        <div className="text-[12px] text-muted">Blockers, scopes, review prep for {guide.provider}. Don't paste secrets.</div>
      </div>
      {pinned}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
        {msgs.length === 0 && (
          <div className="flex flex-col gap-2">
            {suggestions.map((s) => (
              <button key={s} onClick={() => send(s)} className="text-left text-[13px] card px-3 py-2 hover:bg-raised">{s}</button>
            ))}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={m.role === "user" ? "self-end max-w-[85%] bg-raised rounded-lg px-3 py-2 text-[13px]" : "text-[13px]"}>
            {m.role === "assistant" && m.notes && m.notes.length > 0 && (
              <div className="mb-1.5 flex flex-col gap-0.5">
                {m.notes.slice(-3).map((n, j) => <div key={j} className="text-[11px] text-faint truncate">· {n}</div>)}
              </div>
            )}
            {m.role === "assistant" ? (
              m.error ? <div className="text-bad">{m.content}</div> : m.content ? <Markdown text={m.content} /> : <span className="pulse text-muted">Thinking…</span>
            ) : (
              m.content
            )}
          </div>
        ))}
        <div ref={bottom} />
      </div>
      <form className="p-3 border-t border-line flex gap-2" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <input className="input" placeholder="e.g. Login says 'no account found'" value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="btn btn-primary" disabled={busy || !input.trim()}>Send</button>
      </form>
    </div>
  );
}
