"use client";
import { useEffect, useState } from "react";
import { COMPOSIO_CALLBACK } from "@/lib/composioShared";

type Saved = { id: string; toolkit: string; createdAt: string };

/**
 * Creates the Composio auth config from the client ID and secret the developer just got from the provider.
 * Secrets are typed here (never in the chat), sent once to this app's server, and cleared right after.
 * Nothing is created until the developer presses Create.
 */
export function ComposioAuthConfig({ setupId, toolkitGuess, scopes, name }: { setupId: string; toolkitGuess: string; scopes: string[]; name: string }) {
  const key = `olg.authConfig.${setupId}`;
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [toolkit, setToolkit] = useState(toolkitGuess);
  const [clientId, setClientId] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/composio/auth-config").then((r) => r.json()).then((j) => setEnabled(!!j.enabled)).catch(() => setEnabled(false));
    try { const s = localStorage.getItem(key); if (s) setSaved(JSON.parse(s)); } catch {}
  }, [key]);

  async function create() {
    setBusy(true); setError("");
    try {
      const res = await fetch("/api/composio/auth-config", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toolkit, clientId, clientSecret: secret, scopes, name, confirm: true }),
      });
      const j = await res.json();
      if (!res.ok || !j.id) throw new Error(j.error || "Composio didn't return an auth config id.");
      const s: Saved = { id: String(j.id), toolkit: String(j.toolkit ?? toolkit), createdAt: new Date().toISOString() };
      localStorage.setItem(key, JSON.stringify(s));
      setSaved(s);
      setSecret("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (saved) {
    return (
      <div className="card p-4 text-[13px] flex flex-col gap-1.5">
        <div className="label">Composio auth config</div>
        <div><span className="text-[#22c55e]">✓</span> Auth config created. <a className="link" href="https://platform.composio.dev" target="_blank" rel="noreferrer">View in Composio ↗</a></div>
      </div>
    );
  }

  return (
    <div className="card p-4 text-[13px] flex flex-col gap-3">
      <div>
        <div className="label mb-1">Composio auth config</div>
        <div className="text-muted">Once you have the client ID and secret, create the auth config here instead of in Composio&apos;s dashboard.</div>
      </div>
      {enabled === false ? (
        <div className="text-muted">To create it from here, add <span className="font-mono text-fg">COMPOSIO_API_KEY</span> to <span className="font-mono">.env.local</span> and restart the server. Or create it in <a className="link" href="https://platform.composio.dev" target="_blank" rel="noreferrer">Composio ↗</a> with redirect URI <span className="font-mono text-fg break-all">{COMPOSIO_CALLBACK}</span>.</div>
      ) : (
        <form className="flex flex-col gap-2" autoComplete="off" onSubmit={(e) => { e.preventDefault(); create(); }}>
          <label className="flex flex-col gap-1"><span className="text-faint text-[12px]">Composio toolkit</span>
            <input className="input font-mono" value={toolkit} onChange={(e) => setToolkit(e.target.value)} required /></label>
          <label className="flex flex-col gap-1"><span className="text-faint text-[12px]">Client ID</span>
            <input className="input font-mono" value={clientId} onChange={(e) => setClientId(e.target.value)} required spellCheck={false} /></label>
          <label className="flex flex-col gap-1"><span className="text-faint text-[12px]">Client secret</span>
            <input className="input font-mono" type="password" autoComplete="new-password" value={secret} onChange={(e) => setSecret(e.target.value)} required spellCheck={false} /></label>
          <div className="text-[12px] text-faint">Sent once to your Composio project and not stored in this app. {scopes.length ? `${scopes.length} selected scope${scopes.length === 1 ? "" : "s"} included.` : "No scopes selected; Composio's defaults apply."}</div>
          <button className="btn btn-primary self-start" disabled={busy || !toolkit || !clientId || !secret || enabled === null}>{busy ? "Creating…" : "Create auth config"}</button>
          {error && <div className="text-bad">{error}</div>}
        </form>
      )}
    </div>
  );
}
