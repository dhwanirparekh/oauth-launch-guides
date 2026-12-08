"use client";
import { useState } from "react";
import type { Difficulty, EvidenceKind, Owner, Requirement } from "@/lib/types";

export function AppIcon({ domain, name, size = 20 }: { domain?: string; name: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (!domain || failed) {
    return (
      <span className="grid place-items-center rounded bg-raised text-[11px] font-semibold" style={{ width: size, height: size }}>
        {name.slice(0, 1).toUpperCase()}
      </span>
    );
  }
  const host = domain.split("/")[0];
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={(el) => { if (el?.complete) { const probe = new Image(); probe.onerror = () => setFailed(true); probe.src = el.src; } }} src={`https://www.google.com/s2/favicons?domain=${host}&sz=64`} alt="" width={size} height={size} className="rounded-sm" onError={() => setFailed(true)} />;
}

export function AuthBadge({ type }: { type: string }) {
  const style =
    type.includes("OAuth") ? "bg-accent-bg text-accent" : type === "API Key" ? "bg-ok-bg text-ok" : type.includes("DCR") ? "bg-info-bg text-info" : "bg-raised text-muted";
  return <span className={`chip ${style}`}>{type}</span>;
}

const DIFF_COLOR = ["", "#5fd38d", "#9ad35f", "#f0b44c", "#ff9b5c", "#ff7b72"];
export function DifficultyMeter({ value, compact }: { value: Difficulty; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={`Difficulty ${value} of 5`}>
      <span className="inline-flex gap-0.5">
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className="rounded-sm" style={{ width: compact ? 5 : 8, height: compact ? 10 : 14, background: i <= value ? DIFF_COLOR[value] : "var(--track)" }} />
        ))}
      </span>
      {!compact && <span className="text-[12px] text-muted">{value}/5</span>}
    </span>
  );
}

export function OwnerBadge({ owner }: { owner: Owner }) {
  const map = {
    agent: ["Composio Agent does this", "bg-accent-bg text-accent"],
    developer: ["You do this", "bg-warn-bg text-warn"],
    "agent+developer": ["Composio Agent helps, you confirm", "bg-info-bg text-info"],
  } as const;
  const [label, cls] = map[owner];
  return <span className={`chip ${cls}`}>{label}</span>;
}

export function ReqBadge({ req }: { req: Requirement }) {
  const cls = req === "required" ? "border-line-strong text-fg" : req === "conditional" ? "border-line-strong text-muted" : "border-line text-faint";
  return <span className={`chip ${cls}`}>{req}</span>;
}

const KIND_TIP: Record<EvidenceKind, string> = {
  firsthand: "Observed by a person trying it in the console",
  documented: "Stated in official documentation",
  reported: "Reported by third parties, such as forums or tutorials",
  inferred: "A reasonable reading, not directly confirmed",
  unverified: "Not enough evidence to confirm",
};

export function KindBadge({ kind }: { kind: EvidenceKind | "unknown" }) {
  const k: EvidenceKind = kind === "unknown" ? "unverified" : kind; // older saved guides
  const cls = {
    firsthand: "bg-ok-bg text-ok",
    documented: "bg-info-bg text-info",
    reported: "bg-warn-bg text-warn",
    inferred: "bg-warn-bg text-warn",
    unverified: "bg-raised text-muted",
  }[k] ?? "bg-raised text-muted";
  return <span className={`chip ${cls}`} title={KIND_TIP[k]}>{k}</span>;
}

export function SensBadge({ s }: { s: "basic" | "sensitive" | "restricted" }) {
  const cls = { basic: "bg-ok-bg text-ok", sensitive: "bg-warn-bg text-warn", restricted: "bg-bad-bg text-bad" }[s];
  return <span className={`chip ${cls}`}>{s}</span>;
}

export function Section({ id, title, kicker, children, right }: { id?: string; title: string; kicker?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6">
      <div className="flex items-end justify-between mb-3">
        <div>
          {kicker && <div className="label mb-1">{kicker}</div>}
          <h2 className="text-[16px] font-semibold">{title}</h2>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}
