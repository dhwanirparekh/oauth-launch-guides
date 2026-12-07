"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Capability, Guide, Step } from "@/lib/types";
import { CONCEPTS } from "@/lib/types";
import { useProfile, LEVEL_LABEL } from "@/lib/profile";
import { termFor, appName } from "@/lib/terms";
import { encodeGuide, guideToMarkdown } from "@/lib/share";
import { AppIcon, DifficultyMeter, KindBadge, OwnerBadge, ReqBadge, Section, SensBadge } from "./ui";
import { AgentChat } from "./AgentChat";

const STAGES: Step["stage"][] = ["prepare", "register", "configure", "authorize", "test", "launch"];
const STAGE_LABEL: Record<Step["stage"], string> = {
  prepare: "Prepare",
  register: "Register the app",
  configure: "Configure",
  authorize: "Authorize a user",
  test: "Test",
  launch: "Launch & approval",
};

const STOP = new Set(["with", "from", "your", "user", "users", "the", "and", "only", "their", "into", "behalf", "own", "data"]);
function matchesIntent(c: Capability, intent: string) {
  if (!intent) return false;
  const i = intent.toLowerCase();
  const words = c.action.toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w));
  const stems = words.map((w) => w.replace(/(ing|es|s|e)$/, ""));
  const hits = stems.filter((s) => s.length > 2 && i.includes(s)).length;
  return hits >= Math.min(2, stems.length);
}

function EvRefs({ ids, guide }: { ids?: string[]; guide: Guide }) {
  if (!ids?.length) return null;
  return (
    <span className="inline-flex gap-1 ml-1 align-middle">
      {ids.map((id) => {
        const n = guide.evidence.findIndex((e) => e.id === id);
        if (n < 0) return null;
        return (
          <a key={id} href={`#ev-${id}`} className="text-[10px] font-mono text-accent hover:underline" title={guide.evidence[n].title}>
            [{n + 1}]
          </a>
        );
      })}
    </span>
  );
}

export function GuideView({ guide, intent = "" }: { guide: Guide; intent?: string }) {
  const [profile] = useProfile();
  const progressKey = `olg.progress.${guide.id}`;
  const [done, setDone] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [copied, setCopied] = useState<string | null>(null);
  const [showTips, setShowTips] = useState(false);

  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem(progressKey) || "[]"));
    } catch {}
  }, [progressKey]);
  useEffect(() => setShowTips(profile.level === "new"), [profile.level]);
  useEffect(() => {
    const pre = guide.capabilities.filter((c) => matchesIntent(c, intent)).map((c) => c.id);
    setSelected(pre);
  }, [guide, intent]);

  const toggleDone = (id: string) => {
    const next = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
    setDone(next);
    localStorage.setItem(progressKey, JSON.stringify(next));
  };

  const required = guide.steps.filter((s) => s.requirement !== "optional");
  const nextStep = guide.steps.find((s) => s.requirement !== "optional" && !done.includes(s.id));
  const pct = required.length ? Math.round((required.filter((s) => done.includes(s.id)).length / required.length) * 100) : 0;

  const chosen = guide.capabilities.filter((c) => selected.includes(c.id));
  const scopes = Array.from(new Set(chosen.flatMap((c) => c.scopes)));
  const worst = chosen.some((c) => c.sensitivity === "restricted") ? "restricted" : chosen.some((c) => c.sensitivity === "sensitive") ? "sensitive" : chosen.length ? "basic" : null;

  const past = profile.pastIntegrations.filter((s) => s !== guide.id);
  const bridgeApps = past.filter((s) => guide.terminology.some((t) => termFor(s, t.concept)));

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return guide.source === "library" ? `${window.location.origin}/apps/${guide.id}` : `${window.location.origin}/g/${guide.id}`;
  }, [guide]);

  const copy = async (what: "link" | "portable" | "scopes") => {
    let text = shareUrl;
    if (what === "portable") text = `${window.location.origin}/share#${encodeGuide(guide)}`;
    if (what === "scopes") text = scopes.join(" ");
    await navigator.clipboard.writeText(text);
    setCopied(what);
    setTimeout(() => setCopied(null), 1500);
  };
  const download = () => {
    const blob = new Blob([guideToMarkdown(guide)], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${guide.id}-oauth-guide.md`;
    a.click();
  };

  const r = guide.readiness;
  const toc = [
    ["readiness", "Readiness"],
    ["scopes", "Scopes from your use case"],
    ["terms", "Terminology"],
    ["prereqs", "Prerequisites"],
    ["steps", "Steps"],
    ["approvals", "Approvals"],
    ["rejections", "Avoid rejection"],
    ["troubleshooting", "Troubleshooting"],
    ["handoff", "Agent vs you"],
    ["evidence", "Sources"],
  ];

  return (
    <div className="flex">
      <div className="flex-1 min-w-0 px-6 lg:px-10 py-8 max-w-[960px]">
        {/* Identity */}
        <div className="flex items-start gap-4 mb-6">
          <div className="mt-1"><AppIcon domain={guide.website?.replace(/^https?:\/\//, "")} name={guide.provider} size={36} /></div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className={`chip ${guide.source === "library" ? "bg-ok-bg text-ok" : "bg-accent-bg text-accent"}`}>
                {guide.source === "library" ? "Library guide" : "Generated live by agent"}
              </span>
              <span className="chip bg-raised text-muted">researched {guide.lastResearched}</span>
              <span className="chip bg-raised text-muted">OAuth: {guide.oauthSupport}</span>
              <span className="chip bg-raised text-muted">v{guide.version}</span>
            </div>
            <h1 className="text-[24px] font-semibold tracking-tight">{guide.provider} · {guide.product}</h1>
            <p className="text-muted mt-1 text-[13px]">{guide.integrationPath}</p>
          </div>
          <div className="flex flex-col gap-1.5 shrink-0">
            <button className="btn btn-primary" onClick={() => copy("link")}>{copied === "link" ? "Copied" : "Share link"}</button>
            {guide.source === "agent" && (
              <button className="btn btn-ghost" onClick={() => copy("portable")} title="Self-contained link that works even if the server forgets this guide">
                {copied === "portable" ? "Copied" : "Portable link"}
              </button>
            )}
            <button className="btn btn-ghost" onClick={download}>Download .md</button>
          </div>
        </div>

        <p className="text-[15px] leading-relaxed mb-6">{guide.summary}</p>

        {/* Next action */}
        <div className="card p-4 mb-8 border-l-2" style={{ borderLeftColor: "#a5a0ff" }}>
          <div className="flex items-center justify-between mb-2">
            <div className="label">Your next action</div>
            <div className="flex items-center gap-2 text-[12px] text-muted">
              <div className="w-28 h-1.5 bg-raised rounded"><div className="h-1.5 bg-accent rounded" style={{ width: `${pct}%` }} /></div>
              {pct}% of required steps
            </div>
          </div>
          {nextStep ? (
            <div className="flex items-start justify-between gap-4">
              <div>
                <a href={`#step-${nextStep.id}`} className="text-[15px] font-medium hover:underline">{nextStep.title}</a>
                <p className="text-muted text-[13px] mt-1">{nextStep.detail}</p>
                {nextStep.agentCan && <p className="text-[12px] mt-2 text-accent">✦ Agent can help: {nextStep.agentCan}</p>}
              </div>
              <OwnerBadge owner={nextStep.owner} />
            </div>
          ) : (
            <p className="text-ok">All required steps checked off. Remember: checked steps are your own record, not provider confirmation of approval.</p>
          )}
        </div>

        {/* Profile context */}
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted mb-8">
          <span>Tailored for:</span>
          <span className="chip bg-raised text-fg">{LEVEL_LABEL[profile.level]}</span>
          {past.length > 0 && <span>· has integrated {past.map(appName).join(", ")}</span>}
          {profile.simulated && <span className="chip bg-raised text-faint">simulated profile</span>}
          <Link href="/profile" className="link">Edit</Link>
          {profile.level !== "new" && (
            <button className="link" onClick={() => setShowTips((v) => !v)}>{showTips ? "Hide beginner tips" : "Show beginner tips"}</button>
          )}
        </div>

        <div className="flex flex-col gap-10">
          {/* Readiness */}
          <Section id="readiness" kicker="Readiness overview" title="How hard is this, and how long will it take?">
            <div className="grid sm:grid-cols-3 gap-3 mb-3">
              <div className="card p-4">
                <div className="label mb-2">Difficulty</div>
                <DifficultyMeter value={r.difficulty} />
                <div className="mt-2 font-medium">{r.difficultyLabel}</div>
              </div>
              <div className="card p-4">
                <div className="label mb-2">Your active effort</div>
                <div className="text-[13px]">{r.time.activeEffort}</div>
              </div>
              <div className="card p-4">
                <div className="label mb-2">Waiting on the provider</div>
                <div className="text-[13px]">{r.time.externalWait}</div>
              </div>
            </div>
            <div className="card p-4 text-[13px] space-y-2">
              <p><span className="text-muted">Why: </span>{r.rationale}</p>
              {r.time.unexpectedDelays && <p><span className="text-warn">Reported delays: </span>{r.time.unexpectedDelays}</p>}
              <p><span className="text-muted">Cost: </span>{r.cost}</p>
              <p><span className="text-muted">Estimate confidence: </span>{r.time.confidence}{r.time.note ? `. ${r.time.note}` : ""}</p>
              {guide.assumptions.length > 0 && (
                <div><span className="text-muted">Assumptions: </span>{guide.assumptions.join(" ")}</div>
              )}
            </div>
            {(r.irreversibleChoices.length > 0 || r.blockingDependencies.length > 0) && (
              <div className="grid sm:grid-cols-2 gap-3 mt-3">
                {r.irreversibleChoices.length > 0 && (
                  <div className="rounded-lg border border-bad/30 bg-bad-bg p-4">
                    <div className="label mb-2 !text-bad">Can't be undone. Decide before you click</div>
                    <ul className="text-[13px] space-y-1.5 list-disc pl-4">{r.irreversibleChoices.map((x) => <li key={x}>{x}</li>)}</ul>
                  </div>
                )}
                {r.blockingDependencies.length > 0 && (
                  <div className="rounded-lg border border-warn/30 bg-warn-bg p-4">
                    <div className="label mb-2 !text-warn">Blocking dependencies</div>
                    <ul className="text-[13px] space-y-1.5 list-disc pl-4">{r.blockingDependencies.map((x) => <li key={x}>{x}</li>)}</ul>
                  </div>
                )}
              </div>
            )}
          </Section>

          {/* Scope mapper */}
          <Section id="scopes" kicker="Intent → scopes" title="What will your app do with it?">
            <p className="text-muted text-[13px] mb-3">
              Pick what your agent needs to do. We'll work out the minimum scopes and what review they trigger.
              {intent && <> Pre-selected from your description: <em className="text-fg">“{intent}”</em>.</>}
            </p>
            <div className="card divide-y divide-line">
              {guide.capabilities.map((c) => (
                <label key={c.id} className="flex items-start gap-3 p-3 cursor-pointer hover:bg-raised">
                  <input type="checkbox" className="mt-1 accent-[#a5a0ff]" checked={selected.includes(c.id)}
                    onChange={() => setSelected((s) => (s.includes(c.id) ? s.filter((x) => x !== c.id) : [...s, c.id]))} />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{c.action}</span>
                      <SensBadge s={c.sensitivity} />
                    </div>
                    <div className="text-[12px] text-muted mt-0.5">{c.approvalImpact}<EvRefs ids={c.evidence} guide={guide} /></div>
                  </div>
                  <div className="hidden sm:flex flex-col items-end gap-1 max-w-[45%]">
                    {c.scopes.map((s) => <span key={s} className="chip bg-raised text-muted truncate max-w-full">{s}</span>)}
                  </div>
                </label>
              ))}
            </div>
            <div className="card p-4 mt-3">
              {chosen.length ? (
                <>
                  <div className="flex items-center justify-between mb-2">
                    <div className="label">Request exactly these scopes</div>
                    <button className="link text-[12px]" onClick={() => copy("scopes")}>{copied === "scopes" ? "Copied" : "Copy"}</button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mb-3">{scopes.map((s) => <span key={s} className="chip bg-accent-bg text-accent">{s}</span>)}</div>
                  <p className="text-[13px]">
                    Highest sensitivity: <SensBadge s={worst!} />{" "}
                    {worst === "restricted" ? "This triggers the provider's strictest review. Check whether a narrower capability would do." : worst === "sensitive" ? "Expect a review before the public can authorize." : "No extra review from scopes alone."}
                  </p>
                </>
              ) : (
                <p className="text-muted text-[13px]">Select at least one capability.</p>
              )}
              {guide.scopesNote && <p className="text-[12px] text-muted mt-2">{guide.scopesNote}</p>}
            </div>
          </Section>

          {/* Terminology */}
          <Section id="terms" kicker="Terminology bridge" title={`${guide.provider}'s words for things you already know`}>
            <div className="card overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="text-left label border-b border-line">
                    <th className="p-3 font-normal">Concept</th>
                    <th className="p-3 font-normal">In {guide.provider}</th>
                    {bridgeApps.map((s) => <th key={s} className="p-3 font-normal">You know it from {appName(s)} as</th>)}
                  </tr>
                </thead>
                <tbody>
                  {guide.terminology.map((t) => (
                    <tr key={t.concept} className="border-b border-line last:border-0 align-top">
                      <td className="p-3">
                        <div className="font-medium">{CONCEPTS[t.concept].label}</div>
                        {(showTips || profile.level === "new") && <div className="text-[12px] text-muted mt-0.5">{CONCEPTS[t.concept].plain}</div>}
                      </td>
                      <td className="p-3">
                        <div>{t.providerTerm}</div>
                        {t.note && <div className="text-[12px] text-warn mt-0.5">{t.note}</div>}
                      </td>
                      {bridgeApps.map((s) => <td key={s} className="p-3 text-muted">{termFor(s, t.concept) ?? "—"}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {past.length === 0 && <p className="text-[12px] text-muted mt-2">Add past integrations to your <Link className="link" href="/profile">profile</Link> to see side-by-side terms.</p>}
          </Section>

          {/* Prereqs */}
          <Section id="prereqs" kicker="Preflight" title="Have these ready before you start">
            <div className="card divide-y divide-line">
              {r.prerequisites.map((p) => (
                <div key={p.item} className="p-3 flex gap-3">
                  <ReqBadge req={p.requirement} />
                  <div>
                    <div className="font-medium">{p.item}{p.condition && <span className="text-muted font-normal"> · if {p.condition}</span>}</div>
                    <div className="text-[12px] text-muted">{p.why}<EvRefs ids={p.evidence} guide={guide} /></div>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* Steps */}
          <Section id="steps" kicker="Step by step" title="Setup and launch">
            <div className="flex flex-col gap-6">
              {STAGES.filter((st) => guide.steps.some((s) => s.stage === st)).map((st) => (
                <div key={st}>
                  <div className="label mb-2">{STAGE_LABEL[st]}</div>
                  <div className="flex flex-col gap-2">
                    {guide.steps.filter((s) => s.stage === st).map((s) => {
                      const isDone = done.includes(s.id);
                      const n = guide.steps.indexOf(s) + 1;
                      return (
                        <div key={s.id} id={`step-${s.id}`} className={`card p-4 scroll-mt-6 ${nextStep?.id === s.id ? "ring-1 ring-accent/50" : ""} ${isDone ? "opacity-60" : ""}`}>
                          <div className="flex items-start gap-3">
                            <button onClick={() => toggleDone(s.id)} aria-label="Mark step done"
                              className={`mt-0.5 w-5 h-5 shrink-0 rounded border grid place-items-center text-[11px] ${isDone ? "bg-ok text-black border-ok" : "border-line-strong text-faint hover:border-fg"}`}>
                              {isDone ? "✓" : n}
                            </button>
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium text-[14px]">{s.title}</span>
                                <ReqBadge req={s.requirement} />
                                <OwnerBadge owner={s.owner} />
                              </div>
                              {s.condition && <div className="text-[12px] text-muted mt-0.5">Applies if: {s.condition}</div>}
                              <p className="text-[13px] mt-2 leading-relaxed">{s.detail}<EvRefs ids={s.evidence} guide={guide} /></p>
                              {s.uiLabels && s.uiLabels.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1 mt-2">
                                  <span className="text-[11px] text-faint mr-1">Look for:</span>
                                  {s.uiLabels.map((l) => <span key={l} className="chip border-line-strong text-fg">{l}</span>)}
                                </div>
                              )}
                              <div className="text-[12px] mt-2"><span className="text-muted">Done when: </span>{s.expected}</div>
                              {s.irreversible && <div className="text-[12px] mt-2 text-bad">⚠ Irreversible: {s.irreversible}</div>}
                              {s.agentCan && <div className="text-[12px] mt-2 text-accent">✦ Agent can: {s.agentCan}</div>}
                              {showTips && s.beginnerTip && <div className="text-[12px] mt-2 rounded bg-info-bg text-info px-2 py-1.5">New to this? {s.beginnerTip}</div>}
                              <div className="flex flex-wrap gap-3 mt-2 text-[12px]">
                                {s.url && <a className="link" href={s.url} target="_blank" rel="noreferrer">Open console ↗</a>}
                                {s.dependsOn && s.dependsOn.length > 0 && (
                                  <span className="text-faint">After: {s.dependsOn.map((d) => guide.steps.find((x) => x.id === d)?.title ?? d).join(", ")}</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[12px] text-muted mt-3">
              Configured isn't the same as authorized, and authorized isn't launched. Only a successful API call with a real user's token proves the connection works.
            </p>
          </Section>

          {/* Approvals */}
          <Section id="approvals" kicker="Production readiness" title="Reviews and approvals">
            <div className="grid gap-3">
              {guide.approvals.map((a) => (
                <div key={a.name} className="card p-4">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-medium">{a.name}</span>
                    <span className={`chip ${a.required ? "bg-warn-bg text-warn" : "bg-raised text-muted"}`}>{a.required ? "required" : "optional"}</span>
                    <EvRefs ids={a.evidence} guide={guide} />
                  </div>
                  <div className="text-[13px] text-muted">When: {a.appliesWhen}</div>
                  <div className="grid sm:grid-cols-2 gap-2 mt-2 text-[13px]">
                    <div><span className="text-muted">Estimate: </span>{a.estimate}</div>
                    {a.cost && <div><span className="text-muted">Cost: </span>{a.cost}</div>}
                  </div>
                  {a.artifacts.length > 0 && <div className="flex flex-wrap gap-1 mt-2">{a.artifacts.map((x) => <span key={x} className="chip bg-raised text-muted">{x}</span>)}</div>}
                  {a.blockers && a.blockers.length > 0 && <div className="text-[12px] text-warn mt-2">Watch out: {a.blockers.join(" · ")}</div>}
                </div>
              ))}
            </div>
          </Section>

          {/* Rejection risks */}
          {guide.rejectionRisks.length > 0 && (
            <Section id="rejections" kicker="Proactive" title="Why reviews get rejected, and how to avoid it">
              <p className="text-[12px] text-muted mb-3">
                Drawn from the provider's published review guidance and developer forums. Individual rejection histories aren't public, so forum-based items are marked inferred.
              </p>
              <div className="card divide-y divide-line">
                {guide.rejectionRisks.map((x) => (
                  <div key={x.reason} className="p-3 grid sm:grid-cols-[1fr_1fr_auto] gap-3 text-[13px]">
                    <div><span className="text-bad">✕ </span>{x.reason}</div>
                    <div><span className="text-ok">✓ </span>{x.prevention}<EvRefs ids={x.evidence} guide={guide} /></div>
                    <KindBadge kind={x.kind} />
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Troubleshooting */}
          <Section id="troubleshooting" kicker="Blockers" title="If you get stuck">
            <div className="card divide-y divide-line">
              {guide.troubleshooting.map((t) => (
                <div key={t.symptom} className="p-3 text-[13px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="chip bg-raised text-muted">{STAGE_LABEL[t.stage]}</span>
                    <span className="font-medium">{t.symptom}</span>
                  </div>
                  <div className="mt-1.5"><span className="text-muted">Cause ({t.causeConfidence}): </span>{t.likelyCause}</div>
                  <div className="mt-1"><span className="text-muted">Fix: </span>{t.recovery}<EvRefs ids={t.evidence} guide={guide} /></div>
                  {t.escalation && <div className="mt-1 text-muted">Escalate: {t.escalation}</div>}
                </div>
              ))}
            </div>
            <p className="text-[12px] text-muted mt-2">Not listed? Describe it to the agent on the right.</p>
          </Section>

          {guide.alternatives.length > 0 && (
            <Section kicker="Alternatives" title="Faster paths, with trade-offs">
              <div className="grid sm:grid-cols-2 gap-3">
                {guide.alternatives.map((a) => (
                  <div key={a.name} className="card p-4 text-[13px]">
                    <div className="font-medium mb-1">{a.name}</div>
                    <p>{a.summary}</p>
                    <p className="text-muted mt-1">Limits: {a.limitations}</p>
                    <p className="text-muted mt-1">Use when: {a.when}</p>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Handoff */}
          <Section id="handoff" kicker="Human handoff" title="What the agent does, and where you take over">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="card p-4">
                <div className="label mb-2 !text-accent">✦ Agent</div>
                <ul className="text-[13px] space-y-1.5 list-disc pl-4">{guide.handoff.agent.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
              <div className="card p-4">
                <div className="label mb-2 !text-warn">You</div>
                <ul className="text-[13px] space-y-1.5 list-disc pl-4">{guide.handoff.developer.map((x) => <li key={x}>{x}</li>)}</ul>
                <p className="text-[12px] text-muted mt-3">The agent never signs in for you, handles MFA, accepts legal terms, or sees your secrets.</p>
              </div>
            </div>
          </Section>

          {/* Evidence */}
          <Section id="evidence" kicker="Evidence" title="Sources and open questions">
            {guide.openQuestions.length > 0 && (
              <div className="card p-4 mb-3">
                <div className="label mb-2">Not yet verified</div>
                <ul className="text-[13px] space-y-1 list-disc pl-4 text-muted">{guide.openQuestions.map((q) => <li key={q}>{q}</li>)}</ul>
              </div>
            )}
            <ol className="card divide-y divide-line">
              {guide.evidence.map((e, i) => (
                <li key={e.id} id={`ev-${e.id}`} className="p-3 text-[13px] flex gap-3 scroll-mt-6">
                  <span className="font-mono text-faint w-6">[{i + 1}]</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <a className="link font-medium" href={e.url} target="_blank" rel="noreferrer">{e.title}</a>
                      <KindBadge kind={e.kind} />
                    </div>
                    <div className="text-[12px] text-muted">{e.publisher} · retrieved {e.retrieved}</div>
                    <div className="text-[12px] mt-1">{e.claim}</div>
                  </div>
                </li>
              ))}
            </ol>
          </Section>
        </div>
      </div>

      {/* Right rail */}
      <aside className="hidden xl:flex flex-col w-[380px] shrink-0 border-l border-line sticky top-0 h-screen">
        <div className="p-3 border-b border-line">
          <div className="label mb-2">On this page</div>
          <div className="flex flex-wrap gap-1">
            {toc.map(([id, label]) => <a key={id} href={`#${id}`} className="chip bg-raised text-muted hover:text-fg">{label}</a>)}
          </div>
        </div>
        <AgentChat guide={guide} done={done} />
      </aside>
      <div className="xl:hidden fixed bottom-4 right-4 z-20"><MobileChat guide={guide} done={done} /></div>
    </div>
  );
}

function MobileChat({ guide, done }: { guide: Guide; done: string[] }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <div className="fixed inset-0 bg-bg z-30 flex flex-col">
      <button className="btn btn-ghost m-2 self-end" onClick={() => setOpen(false)}>Close</button>
      <AgentChat guide={guide} done={done} />
    </div>
  ) : (
    <button className="btn btn-primary shadow-lg" onClick={() => setOpen(true)}>✦ Ask the agent</button>
  );
}
