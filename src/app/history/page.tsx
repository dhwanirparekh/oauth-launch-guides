"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { getHistory, type HistoryItem } from "@/lib/history";
import { DifficultyMeter } from "@/components/ui";
import type { Difficulty } from "@/lib/types";

export default function Page() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  useEffect(() => setItems(getHistory()), []);
  return (
    <div className="max-w-[860px] px-6 lg:px-10 py-8">
      <h1 className="text-[20px] font-semibold mb-1">My guides</h1>
      <p className="text-muted text-[13px] mb-5">Guides Composio Agent generated for you in this browser.</p>
      {items.length === 0 ? (
        <div className="card p-6 text-muted">Nothing yet. <Link className="link" href="/">Investigate an app</Link>.</div>
      ) : (
        <div className="card divide-y divide-line">
          {items.map((h) => (
            <Link key={h.id} href={`/g/${h.id}`} className="flex items-center gap-4 p-3 hover:bg-raised">
              <div className="flex-1">
                <div className="font-medium">{h.provider} · {h.product}</div>
                <div className="text-[12px] text-muted">Asked: {h.query} · {new Date(h.generatedAt).toLocaleString()}</div>
              </div>
              <DifficultyMeter value={h.difficulty as Difficulty} compact />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
