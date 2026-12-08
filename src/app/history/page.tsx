"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { getHistory, getOpened, getProgress, type OpenedItem } from "@/lib/history";
import { DifficultyMeter } from "@/components/ui";
import type { Difficulty } from "@/lib/types";

type Row = OpenedItem & { doneCount: number; asked?: string };

export default function Page() {
  const [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    // Every guide you've opened, plus generated guides from before opening was tracked.
    const opened = getOpened();
    const generated = getHistory();
    const all: Row[] = opened.map((o) => ({ ...o, doneCount: o.doneSteps ?? getProgress(o.id).length, asked: generated.find((g) => g.id === o.id)?.query }));
    for (const g of generated) {
      if (all.some((r) => r.id === g.id)) continue;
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
    return q.size ? `${r.href}?${q}` : r.href;
  };
  return (
    <div className="max-w-[860px] px-6 lg:px-10 py-8">
      <h1 className="text-[20px] font-semibold mb-1">My guides</h1>
      <p className="text-muted text-[13px] mb-5">Guides you&apos;ve opened or generated in this browser, most recent first.</p>
      {rows.length === 0 ? (
        <div className="card p-6 text-muted">Nothing yet. <Link className="link" href="/">Open or investigate an app</Link>.</div>
      ) : (
        <div className="card divide-y divide-line">
          {rows.map((r) => {
            const finished = r.totalSteps > 0 && r.doneCount >= r.totalSteps;
            return (
              <Link key={r.id} href={hrefOf(r)} className="flex items-center gap-4 p-3 hover:bg-raised">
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
            );
          })}
        </div>
      )}
    </div>
  );
}
