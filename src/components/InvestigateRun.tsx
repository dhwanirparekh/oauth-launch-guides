"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import type { Guide } from "@/lib/types";
import type { AgentEvent } from "@/lib/agent";
import { useProfile } from "@/lib/profile";
import { readEvents } from "@/lib/readStream";
import { saveLocal } from "@/lib/history";
import { GuideView } from "./GuideView";

type LogItem = { kind: "status" | "note" | "search" | "fetch" | "sources" | "error"; text: string; items?: { url: string; title: string }[] };

const STAGES = ["Finding the developer docs", "Reading the OAuth and scope docs", "Working out scopes and review rules", "Writing your setup steps"];

export function InvestigateRun() {
  const sp = useSearchParams();
  const q = sp.get("q") ?? "";
  const intent = sp.get("intent") ?? "";
  const audience = sp.get("audience") ?? "";
  const [profile] = useProfile();
  const [log, setLog] = useState<LogItem[]>([]);
  const [guide, setGuide] = useState<Guide | null>(null);
  const [error, setError] = useState<{ message: string; recoverable: boolean } | null>(null);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [showLog, setShowLog] = useState(false);
  const started = useRef(false);

  async function run() {
    setLog([]); setGuide(null); setError(null); setRunning(true); setElapsed(0);
    const t0 = Date.now();
    const timer = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 1000);
    try {
      const res = await fetch("/api/investigate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q, intent, audience, profile }),
      });
      for await (const ev of readEvents(res)) handle(ev);
    } catch (e) {
      setError({ message: (e as Error).message, recoverable: true });
    } finally {
      clearInterval(timer);
      setRunning(false);
    }
  }

  function handle(ev: AgentEvent) {
    if (ev.type === "guide") {
      setGuide(ev.guide);
      saveLocal(ev.guide, q);
      window.history.replaceState(null, "", `/g/${ev.guide.id}?${new URLSearchParams({ intent })}`);
      return;
    }
    if (ev.type === "error") { setError({ message: ev.message, recoverable: ev.recoverable }); return; }
    const item: LogItem | null =
      ev.type === "status" ? { kind: "status", text: ev.text }
      : ev.type === "note" ? { kind: "note", text: ev.text }
      : ev.type === "search" ? { kind: "search", text: ev.query }
      : ev.type === "fetch" ? { kind: "fetch", text: ev.url }
      : ev.type === "sources" ? { kind: "sources", text: "", items: ev.items }
      : null;
    if (item) setLog((l) => [...l, item]);
  }

  useEffect(() => {
    if (!q || started.current) return;
    started.current = true;
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  if (!q) return <div className="p-10">Nothing to investigate. <Link className="link" href="/">Start here</Link>.</div>;

  const searches = log.filter((l) => l.kind === "search").length;
  const pages = log.filter((l) => l.kind === "fetch").length;
  // Rough stage from what the research has done so far (search, read, then write up).
  const stage = pages >= 6 || elapsed > 100 ? 3 : pages >= 3 ? 2 : pages > 0 || searches > 1 ? 1 : 0;

  const Log = (
    <ol className="flex flex-col gap-2 text-[13px]">
      {log.map((l, i) => (
        <li key={i} className="flex gap-2">
          <span className="w-16 shrink-0 text-[11px] font-mono text-faint pt-0.5">{l.kind === "sources" ? "found" : l.kind}</span>
          <div className="min-w-0 flex-1">
            {l.kind === "sources" ? (
              <div className="flex flex-col gap-0.5">
                {l.items!.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="link truncate text-[12px]">{s.title || s.url}</a>)}
              </div>
            ) : l.kind === "fetch" ? (
              <a className="link truncate block" href={l.text} target="_blank" rel="noreferrer">{l.text}</a>
            ) : (
              <span className={l.kind === "note" ? "text-muted" : ""}>{l.text}</span>
            )}
          </div>
        </li>
      ))}
    </ol>
  );

  if (guide) {
    return (
      <div>
        <div className="border-b border-line px-6 lg:px-10 py-2.5 flex items-center gap-3 text-[12px] text-muted bg-panel">
          <span className="text-ok">✓ Investigated live</span>
          <span>{elapsed}s · {searches} searches · {pages} pages read · {guide.evidence.length} sources cited</span>
          <button className="link" onClick={() => setShowLog((v) => !v)}>{showLog ? "Hide" : "Show"} research log</button>
        </div>
        {showLog && <div className="px-6 lg:px-10 py-4 border-b border-line max-w-[960px]">{Log}</div>}
        <GuideView guide={guide} intent={intent} />
      </div>
    );
  }

  return (
    <div className="max-w-[760px] mx-auto px-6 py-12">
      <div className="label mb-2">Live investigation</div>
      <h1 className="text-[24px] font-semibold">{q}</h1>
      {intent && <p className="text-muted mt-1">Use case: {intent}</p>}
      <div className="card p-6 mt-6">
        {error ? (
          <div className="font-medium">Investigation stopped</div>
        ) : (
          <div className="flex flex-col items-center text-center py-4">
            {/* A calm loader instead of the raw log: rings ripple out while the stages tick along. */}
            <div className="relative w-20 h-20 grid place-items-center">
              <span className="ripple" /><span className="ripple r2" /><span className="ripple r3" />
              <span className="relative w-11 h-11 rounded-full bg-raised border border-line-strong grid place-items-center text-accent text-[18px]">✦</span>
            </div>
            <div className="font-medium mt-5">{STAGES[stage]}…</div>
            <div className="text-[12px] text-muted mt-1">Composio Agent is building your guide from official docs. Usually 1–3 minutes.</div>
            <div className="relative w-full max-w-[320px] h-1 rounded-full bg-raised overflow-hidden mt-5"><span className="sheen" /></div>
          </div>
        )}
        <ol className="flex flex-col gap-1.5 text-[13px] mt-5 max-w-[320px] mx-auto">
          {STAGES.map((st, i) => (
            <li key={st} className={`flex items-center gap-2 ${i < stage ? "text-muted" : i === stage && !error ? "text-fg" : "text-faint"}`}>
              <span className="w-4 text-center">{i < stage ? <span className="text-ok">✓</span> : i === stage && !error ? <span className="pulse">●</span> : "○"}</span>
              {st}
            </li>
          ))}
        </ol>
        <div className="mt-6 pt-4 border-t border-line">
          <button className="text-[12.5px] text-muted hover:text-fg" onClick={() => setShowLog((v) => !v)}>
            {showLog ? "▾ Hide" : "▸ See"} what it&apos;s doing <span className="font-mono text-faint">· {elapsed}s · {searches} searches · {pages} pages</span>
          </button>
          {showLog && <div className="mt-3">{log.length > 0 ? Log : <p className="text-muted text-[13px]">Finding the provider&apos;s developer docs…</p>}</div>}
        </div>
        {running && <p className="text-[11.5px] text-faint mt-3">It reads docs only. It never signs in to consoles or creates accounts.</p>}
      </div>
      {error && (
        <div className="rounded-lg border border-bad/30 bg-bad-bg p-4 mt-4 text-[13px]">
          <div className="text-bad font-medium mb-1">Couldn't finish the guide</div>
          <p>{error.message}</p>
          {log.length > 0 && <p className="text-muted mt-1">The partial research (under “See what it's doing”) is still useful as a starting point.</p>}
          <div className="flex gap-2 mt-3">
            {error.recoverable && <button className="btn btn-primary" onClick={run}>Try again</button>}
            <Link className="btn btn-ghost" href="/apps">Browse the library</Link>
          </div>
        </div>
      )}
    </div>
  );
}
