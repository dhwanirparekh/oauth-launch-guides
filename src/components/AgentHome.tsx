"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { catalog, matchApp } from "@/lib/catalog";
import { useProfile, LEVEL_LABEL } from "@/lib/profile";
import { appName } from "@/lib/terms";
import { AppIcon, DifficultyMeter } from "./ui";

const AUDIENCES = ["Just me (testing)", "My own team / company", "External customers (production)"];
const EXAMPLES = [
  { app: "Gmail", intent: "Read incoming support emails and send replies" },
  { app: "Instagram", intent: "Publish posts and reply to comments for my clients" },
  { app: "HubSpot", intent: "Create contacts and log notes from sales calls" },
];

export function AgentHome() {
  const router = useRouter();
  const [profile] = useProfile();
  const [app, setApp] = useState("");
  const [intent, setIntent] = useState("");
  const [audience, setAudience] = useState(AUDIENCES[2]);
  const ready = catalog.filter((a) => a.guide);
  const match = app.trim() ? matchApp(app) : undefined;

  const go = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!app.trim()) return;
    const qs = new URLSearchParams({ intent, audience });
    if (match?.guide) router.push(`/apps/${match.slug}?${qs}`);
    else router.push(`/investigate?${new URLSearchParams({ q: app.trim(), intent, audience })}`);
  };

  return (
    <div className="max-w-[860px] mx-auto px-6 py-14">
      <div className="label mb-3">OAuth setup agent</div>
      <h1 className="text-[30px] font-semibold tracking-tight leading-tight">Which app does your agent need to connect to?</h1>
      <p className="text-muted mt-2 text-[15px]">
        Tell me the app and what your agent will do with it. I'll work out the scopes, the setup steps, how long approval takes and where you'll need to step in.
      </p>

      <form onSubmit={go} className="card p-4 mt-8 flex flex-col gap-3">
        <div>
          <label className="label block mb-1.5">App name or website</label>
          <input className="input text-[15px]" autoFocus placeholder="e.g. Gmail, notion.so, or any app" value={app} onChange={(e) => setApp(e.target.value)} />
          {app.trim() && (
            <div className="text-[12px] mt-1.5 text-muted">
              {match?.guide ? <>✓ <span className="text-ok">{match.name}</span> has a researched guide in the library.</>
                : match ? <>{match.name} is in the library without a full guide yet. The agent will research it live.</>
                : <>Not in the library. The agent will investigate it live (about 1–3 minutes).</>}
            </div>
          )}
        </div>
        <div>
          <label className="label block mb-1.5">What will your agent do with it?</label>
          <textarea className="input min-h-[64px]" placeholder="e.g. Read incoming emails and draft replies" value={intent} onChange={(e) => setIntent(e.target.value)} />
          <div className="text-[12px] text-muted mt-1">Used to pick the minimum scopes, which decide what review you'll face.</div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label block mb-1.5">Who will connect their accounts?</label>
            <select className="input !w-auto" value={audience} onChange={(e) => setAudience(e.target.value)}>
              {AUDIENCES.map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          <button className="btn btn-primary ml-auto" disabled={!app.trim()}>{match?.guide ? "Open guide" : "Investigate"} →</button>
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-2 mt-3 text-[12px] text-muted">
        <span>Try:</span>
        {EXAMPLES.map((x) => (
          <button key={x.app} className="chip bg-raised text-muted hover:text-fg" onClick={() => { setApp(x.app); setIntent(x.intent); }}>{x.app}: {x.intent.toLowerCase()}</button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-6 text-[12px] text-muted">
        <span>Guidance tailored to:</span>
        <span className="chip bg-raised text-fg">{LEVEL_LABEL[profile.level]}</span>
        {profile.pastIntegrations.length > 0 && <span>· past integrations: {profile.pastIntegrations.map(appName).join(", ")}</span>}
        <Link href="/profile" className="link">Edit profile</Link>
      </div>

      <div className="mt-12">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Researched guides</h2>
          <Link href="/apps" className="link text-[13px]">All 100 apps →</Link>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {ready.map((a) => (
            <Link key={a.slug} href={`/apps/${a.slug}`} className="card p-3 flex items-center gap-3 hover:bg-raised">
              <AppIcon domain={a.domain} name={a.name} size={22} />
              <div className="flex-1">
                <div className="font-medium">{a.name}</div>
                <div className="text-[11px] text-muted">{a.category}</div>
              </div>
              {a.difficulty && <DifficultyMeter value={a.difficulty} compact />}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
