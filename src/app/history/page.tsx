"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { deleteOpened, getHistory, getOpened, getProgress, type OpenedItem } from "@/lib/history";
import { DifficultyMeter } from "@/components/ui";
import type { Difficulty } from "@/lib/types";

type Row = OpenedItem & { doneCount: number; asked?: string };

export default function Page() {
  const [rows, setRows] = useState<Row[]>([]);
  const [confirming, setConfirming] = useState<string | null>(null);
  const remove = (id: string) => { deleteOpened(id); setRows((rs) => rs.filter((r) => r.id !== id)); setConfirming(null); };
  useEffect(() => {
    // Every guide you've opened, plus generated guides from before opening was tracked.
    const opened = getOpened();
    const generated = getHistory();
    const all: Row[] = opened.map((o) => ({ ...o, doneCount: o.doneSteps ?? getProgress(o.id).length, asked: generated.find((g) => g.id === o.id.split(/[@~]/)[0])?.query }));
    for (const g of generated) {
      if (all.some((r) => r.id.split(/[@~]/)[0] === g.id)) continue;
      all.push({ id: g.id, provider: g.provider, product: g.product, difficulty: g.difficulty, source: "agent", href: `/g/${g.id}`,
        intent: "", totalSteps: 0, lastActive: g.generatedAt, doneCount: getProgress(g.id).length, asked: g.query });
    }
    all.sort((a, b) => b.lastActive.localeCompare(a.lastActive));
    setRows(all);
  }, []);
  const hrefOf = (r: Row) => {
    const q = new URLSearchParams();
    if (r.intent) q.set("intent", r.intent);
    if (r.audience) q.set("audience", r.audience);
    // Resume this exact run so its saved answers come back (rows saved before runs existed use the old values).
    q.set("run", r.run ?? "legacy");
    return q.size ? `${r.href}?${q}` : r.href;
  };
  return (
    <div className="max-w-[860px] px-6 lg:px-10 py-8">
      <h1 className="text-[20px] font-semibold mb-1">My guides</h1>
      <p className="text-muted text-[13px] mb-5">Guides you&apos;ve opened or generated in this browser, most recent first. Deleting one clears its progress here; it doesn&apos;t touch anything in Composio or the provider.</p>
      {rows.length === 0 ? (
        <div className="card p-6 text-muted">Nothing yet. <Link className="link" href="/">Open or investigate an app</Link>.</div>
      ) : (
        <div className="card divide-y divide-line">
          {rows.map((r) => {
            const finished = r.totalSteps > 0 && r.doneCount >= r.totalSteps;
            return (
              <div key={r.id} className="group flex items-center gap-2 pr-2 hover:bg-raised">
              <Link href={hrefOf(r)} className="flex-1 min-w-0 flex items-center gap-4 p-3">
                <div className="flex-1 min-w-0">
                  <div className="font-medium">{r.provider} · {r.product}</div>
                  <div className="text-[12px] text-muted truncate">
                    {r.intent || r.asked ? `${r.intent || r.asked} · ` : ""}{r.audience ? `${r.audience} · ` : ""}{new Date(r.lastActive).toLocaleDateString()}
                  </div>
                </div>
                <div className={`text-[12px] whitespace-nowrap ${finished ? "text-[#22c55e]" : r.doneCount ? "text-fg" : "text-muted"}`}>
                  {finished ? "✓ All steps done" : r.totalSteps ? (r.doneCount ? `${Math.min(r.doneCount, r.totalSteps)} of ${r.totalSteps} done` : "Not started") : r.doneCount ? `${r.doneCount} done` : "Not started"}
                </div>
                <DifficultyMeter value={r.difficulty as Difficulty} compact />
              </Link>
              {confirming === r.id ? (
                <div className="flex items-center gap-2 text-[12px] whitespace-nowrap">
                  <span className="text-muted">Delete this guide and its progress?</span>
                  <button className="btn btn-ghost !py-1 !px-2 text-[12px] text-[#ef4444]" onClick={() => remove(r.id)}>Delete</button>
                  <button className="btn btn-ghost !py-1 !px-2 text-[12px]" onClick={() => setConfirming(null)}>Cancel</button>
                </div>
              ) : (
                <button aria-label={`Delete ${r.provider} guide`} title="Delete guide"
                  className="p-1.5 rounded-md text-faint hover:text-[#ef4444] opacity-60 group-hover:opacity-100 focus:opacity-100"
                  onClick={() => setConfirming(r.id)}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></svg>
                </button>
              )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
