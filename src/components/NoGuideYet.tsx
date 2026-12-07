"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CatalogApp } from "@/lib/types";
import { AppIcon, AuthBadge } from "./ui";

export function NoGuideYet({ app }: { app: CatalogApp }) {
  const router = useRouter();
  const [intent, setIntent] = useState("");
  return (
    <div className="max-w-[720px] mx-auto px-6 py-14">
      <div className="flex items-center gap-3 mb-4">
        <AppIcon domain={app.domain} name={app.name} size={32} />
        <div>
          <h1 className="text-[22px] font-semibold">{app.name}</h1>
          <div className="flex gap-1 mt-1">{app.auth.map((a) => <AuthBadge key={a} type={a} />)}</div>
        </div>
      </div>
      <div className="card p-5">
        <p>There's no pre-researched guide for {app.name} yet. The agent can investigate {app.domain} right now: it reads the official docs and builds a sourced guide in about 1–3 minutes.</p>
        <label className="label block mt-4 mb-1.5">What will your agent do with {app.name}? (optional)</label>
        <textarea className="input min-h-[60px]" value={intent} onChange={(e) => setIntent(e.target.value)} placeholder="e.g. Read and update records" />
        <button className="btn btn-primary mt-3" onClick={() => router.push(`/investigate?${new URLSearchParams({ q: `${app.name} (${app.domain})`, intent })}`)}>
          Investigate {app.name} →
        </button>
      </div>
    </div>
  );
}
