"use client";
import { catalog } from "@/lib/catalog";
import { useProfile, LEVEL_LABEL, DEFAULT_PROFILE } from "@/lib/profile";
import type { ExperienceLevel } from "@/lib/types";
import { AppIcon } from "@/components/ui";

export default function Page() {
  const [p, setP] = useProfile();
  const toggle = (slug: string) =>
    setP({ ...p, simulated: false, pastIntegrations: p.pastIntegrations.includes(slug) ? p.pastIntegrations.filter((s) => s !== slug) : [...p.pastIntegrations, slug] });
  const suggested = ["slack", "github", "gmail", "notion", "hubspot", "google-drive", "salesforce", "stripe", "jira", "linear", "discord", "shopify"];
  return (
    <div className="max-w-[760px] px-6 lg:px-10 py-8">
      <h1 className="text-[20px] font-semibold mb-1">Developer profile</h1>
      <p className="text-muted text-[13px] mb-6">
        The agent uses this to pitch explanations at your level and to translate a new provider's terms into ones you already know.
        {p.simulated && " This is a simulated profile for the demo; in Composio it would come from your account and existing auth configs."}
      </p>
      <div className="card p-5 mb-4">
        <div className="label mb-3">OAuth experience</div>
        <div className="grid sm:grid-cols-3 gap-2">
          {(Object.keys(LEVEL_LABEL) as ExperienceLevel[]).map((l) => (
            <button key={l} onClick={() => setP({ ...p, level: l, simulated: false })} className={`card p-3 text-left ${p.level === l ? "!border-accent bg-accent-bg" : "hover:bg-raised"}`}>
              <div className="font-medium">{LEVEL_LABEL[l]}</div>
              <div className="text-[12px] text-muted mt-1">
                {l === "new" ? "Plain-language explanations and tips on every step." : l === "some" ? "Tips on request, focus on provider differences." : "Terse. Just the deltas and gotchas."}
              </div>
            </button>
          ))}
        </div>
      </div>
      <div className="card p-5">
        <div className="label mb-3">Apps you've integrated before</div>
        <div className="flex flex-wrap gap-2">
          {suggested.map((s) => catalog.find((a) => a.slug === s)).filter(Boolean).map((a) => (
            <button key={a!.slug} onClick={() => toggle(a!.slug)} className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-[13px] ${p.pastIntegrations.includes(a!.slug) ? "border-accent bg-accent-bg" : "border-line-strong hover:bg-raised"}`}>
              <AppIcon domain={a!.domain} name={a!.name} size={16} /> {a!.name}
            </button>
          ))}
        </div>
      </div>
      <button className="link text-[12px] mt-4" onClick={() => setP(DEFAULT_PROFILE)}>Reset to demo profile</button>
    </div>
  );
}
