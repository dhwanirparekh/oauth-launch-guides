"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { matchApp } from "@/lib/catalog";
import { AppIcon } from "@/components/ui";
import { Select } from "@/components/Select";

const AUDIENCES = ["Just me (testing)", "My own team / company", "External customers (production)"];
const AUDIENCE_HINTS = ["Test users only. Usually no review needed.", "Internal or workspace-only apps. Lighter review.", "Anyone can connect. Full review and verification."];
const EXAMPLES = [
  { app: "Gmail", intent: "Read incoming support emails and send replies" },
  { app: "Instagram", intent: "Publish posts and reply to comments for my clients" },
  { app: "HubSpot", intent: "Create contacts and log notes from sales calls" },
  { app: "Slack", intent: "Post daily summaries and answer questions in channels" },
];

export function AgentHome() {
  const router = useRouter();
  const [app, setApp] = useState("");
  const [intent, setIntent] = useState("");
  // Starts empty every time: the app name belongs to the guide it was typed for, not to the next one.
  const [myApp, setMyApp] = useState("");
  const [audience, setAudience] = useState(AUDIENCES[2]);
  const match = app.trim() ? matchApp(app) : undefined;

  const go = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!app.trim()) return;
    localStorage.setItem("olg.audience", audience);
    const qs = new URLSearchParams({ intent, audience, ...(myApp.trim() ? { myApp: myApp.trim() } : {}) });
    if (match?.guide) router.push(`/apps/${match.slug}?${qs}`);
    else router.push(`/investigate?${new URLSearchParams({ q: app.trim(), intent, audience, ...(myApp.trim() ? { myApp: myApp.trim() } : {}) })}`);
  };

  return (
    <div className="max-w-[860px] mx-auto px-6 py-14">
      <div className="label mb-3">✦ Composio Agent · Custom OAuth app setup</div>
      <h1 className="text-[30px] font-semibold tracking-tight leading-tight">Which app does your agent need to connect to?</h1>
      <p className="text-muted mt-2 text-[15px]">
        Tell me the app and what your agent will do with it. I'll work out the scopes and the setup steps.
      </p>

      <form onSubmit={go} className="card p-5 mt-8 flex flex-col gap-6">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="olg-app" className="label block mb-1.5">App you&apos;re integrating with</label>
            <input id="olg-app" className="input text-[15px]" autoFocus placeholder="Name or website, e.g. Gmail or notion.so" value={app} onChange={(e) => setApp(e.target.value)} />
            <div className="text-[12px] text-faint mt-1.5">The service your users connect, like Gmail or Slack.</div>
          </div>
          <div>
            <label htmlFor="olg-myapp" className="label block mb-1.5">Your app&apos;s name <span className="normal-case tracking-normal text-faint">(optional)</span></label>
            <input id="olg-myapp" className="input text-[15px]" placeholder="Your product's name" value={myApp} onChange={(e) => setMyApp(e.target.value)} />
            <div className="text-[12px] text-faint mt-1.5">Your own product. Used to name the project and app you create.</div>
          </div>
        </div>
        <div>
          <label htmlFor="olg-intent" className="label block mb-1.5">What will your agent do with it?</label>
          <textarea id="olg-intent" className="input min-h-[64px]" placeholder="e.g. Read incoming emails and draft replies. We'll pick the minimum scopes from this." value={intent} onChange={(e) => setIntent(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="label block mb-1.5">Who will connect their accounts?</label>
            <Select ariaLabel="Who will connect their accounts?" value={audience} onChange={setAudience} className="w-[290px]"
              options={AUDIENCES.map((a, i) => ({ value: a, label: a, hint: AUDIENCE_HINTS[i] }))} />
          </div>
          <button className="btn btn-primary ml-auto" disabled={!app.trim()}>{match?.guide ? "Open guide" : "Investigate"} →</button>
        </div>
      </form>

      <div className="mt-3 text-[12px] text-muted">
        <div className="mb-2">Try:</div>
        <div className="flex flex-wrap items-center gap-2">
        {EXAMPLES.map((x) => (
          <button key={x.app} onClick={() => { setApp(x.app); setIntent(x.intent); }}
            className="inline-flex items-center gap-2 h-9 pl-2 pr-3 rounded-lg border border-line bg-raised text-[12.5px] text-muted hover:text-fg hover:border-muted transition-colors">
            <AppIcon domain={matchApp(x.app)?.domain} name={x.app} size={18} />
            <span><span className="text-fg font-medium">{x.app}</span> · {x.intent.toLowerCase()}</span>
          </button>
        ))}
        </div>
      </div>

    </div>
  );
}
