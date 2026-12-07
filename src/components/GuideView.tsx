"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Capability, GlanceLine, Guide, Step } from "@/lib/types";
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
  const [mode] = useState<"all" | "focus">("focus"); // one section at a time
  const scroller = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState("readiness");
  const [visible, setVisible] = useState("readiness");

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
    ["alternatives", "Alternatives"],
    ["handoff", "Composio Agent vs you"],
    ["evidence", "Sources"],
  ];

  useEffect(() => {
    if (mode !== "all") return;
    const obs = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setVisible(top.target.id);
      },
      { rootMargin: "0px 0px -70% 0px" },
    );
    toc.forEach(([id]) => { const el = document.getElementById(id); if (el) obs.observe(el); });
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, guide.id]);

  const sectionIds = toc.map(([id]) => id).filter((id) =>
    id === "rejections" ? guide.rejectionRisks.length > 0 : id === "alternatives" ? guide.alternatives.length > 0 : true);
  const show = (id: string) => mode === "all" || focus === id;
  const fi = sectionIds.indexOf(focus);
  const jump = (id: string) => {
    if (mode === "focus") { setFocus(id); scroller.current?.scrollTo({ top: 0 }); }
    else document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="flex">
      {/* Left: section navigation */}
      <nav className="hidden lg:flex flex-col w-[210px] shrink-0 sticky top-0 h-screen border-r border-line px-3 py-6 gap-4">
        <div className="flex flex-col gap-0.5">
          {toc.filter(([id]) => sectionIds.includes(id)).map(([id, label], i) => {
            const active = (mode === "focus" ? focus : visible) === id;
            return (
              <button key={id} onClick={() => jump(id)}
                className={`text-left text-[13px] px-2.5 py-1.5 rounded-md border-l-2 ${active ? "border-accent bg-raised text-fg" : "border-transparent text-muted hover:text-fg"}`}>
                <span className="text-faint font-mono text-[11px] mr-2">{String(i + 1).padStart(2, "0")}</span>{label}
              </button>
            );
          })}
        </div>
      </nav>

      <div className={`flex-1 min-w-0 px-6 lg:px-10 max-w-[880px] ${mode === "focus" ? "h-screen flex flex-col pt-6 pb-4" : "py-8"}`}>
        {/* Identity */}
        <div className={mode === "focus" ? "shrink-0 mb-4" : "mb-8"}>
          <div className="flex items-center gap-3 mb-2">
            <AppIcon domain={guide.website?.replace(/^https?:\/\//, "")} name={guide.provider} size={28} />
            <h1 className="text-[24px] font-semibold tracking-tight flex-1 min-w-0">{guide.provider} · {guide.product}</h1>
            {guideActions()}
          </div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className={`chip ${guide.source === "library" ? "bg-ok-bg text-ok" : "bg-accent-bg text-accent"}`}>
              {guide.source === "library" ? "Library guide" : "Generated live by agent"}
            </span>
            <span className="chip bg-raised text-muted">researched {guide.lastResearched}</span>
            <span className="chip bg-raised text-muted">OAuth: {guide.oauthSupport}</span>
          </div>
          {mode === "all" && <p className="text-[15px] leading-relaxed text-fg/90">{guide.summary}</p>}
        </div>

        <div ref={scroller} className={mode === "focus" ? "flex-1 min-h-0 overflow-y-auto -mx-2 px-2 pb-6" : ""}>
        {mode === "focus" && focus === "readiness" && <p className="text-[15px] leading-relaxed text-fg/90 mb-8">{guide.summary}</p>}

        {/* Compact at-a-glance for smaller screens */}
        {(mode === "all" || focus === "readiness") && <div className="xl:hidden mb-8">{glance()}</div>}

        <div className="flex flex-col gap-10">
          {/* Readiness */}
          {show("readiness") && (<Section id="readiness" kicker="Readiness overview" title="Why it takes this long">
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
          </Section>)}

          {/* Scope mapper */}
          {show("scopes") && (<Section id="scopes" kicker="Intent → scopes" title="What will your app do with it?">
            <p className="text-muted text-[13px] mb-3">
              Pick what your agent needs to do. We'll work out the minimum scopes and what review they trigger.
              {intent && <> Pre-selected from your description: <em className="text-fg">“{intent}”</em>.</>}
            </p>
            <div className="card divide-y divide-line">
              {guide.capabilities.map((c) => (
                <label key={c.id} className="flex items-start gap-3 p-3 cursor-pointer hover:bg-raised">
                  <input type="checkbox" className="mt-1 accent-[var(--accent)]" checked={selected.includes(c.id)}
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
          </Section>)}

          {/* Terminology */}
          {show("terms") && (<Section id="terms" kicker="Terminology bridge" title={`${guide.provider}'s words for things you already know`}>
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
          </Section>)}

          {/* Prereqs */}
          {show("prereqs") && (<Section id="prereqs" kicker="Preflight" title="Have these ready before you start">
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
          </Section>)}

          {/* Steps */}
          {show("steps") && (<Section id="steps" kicker="Step by step" title="Setup and launch">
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
                              className={`mt-0.5 w-5 h-5 shrink-0 rounded border grid place-items-center text-[11px] ${isDone ? "bg-ok text-bg border-ok" : "border-line-strong text-faint hover:border-fg"}`}>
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
          </Section>)}

          {/* Approvals */}
          {show("approvals") && (<Section id="approvals" kicker="Production readiness" title="Reviews and approvals">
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
          </Section>)}

          {/* Rejection risks */}
          {show("rejections") && guide.rejectionRisks.length > 0 && (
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
          {show("troubleshooting") && (<Section id="troubleshooting" kicker="Blockers" title="If you get stuck">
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
            <p className="text-[12px] text-muted mt-2">Not listed? Describe it to Composio Agent.</p>
          </Section>)}

          {show("alternatives") && guide.alternatives.length > 0 && (
            <Section id="alternatives" kicker="Alternatives" title="Faster paths, with trade-offs">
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
          {show("handoff") && (<Section id="handoff" kicker="Human handoff" title="What Composio Agent does, and where you take over">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="card p-4">
                <div className="label mb-2 !text-accent">✦ Composio Agent</div>
                <ul className="text-[13px] space-y-1.5 list-disc pl-4">{guide.handoff.agent.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
              <div className="card p-4">
                <div className="label mb-2 !text-warn">You</div>
                <ul className="text-[13px] space-y-1.5 list-disc pl-4">{guide.handoff.developer.map((x) => <li key={x}>{x}</li>)}</ul>
                <p className="text-[12px] text-muted mt-3">Composio Agent never signs in for you, handles MFA, accepts legal terms, or sees your secrets.</p>
              </div>
            </div>
          </Section>)}

          {/* Evidence */}
          {show("evidence") && (<Section id="evidence" kicker="Evidence" title="Sources and open questions">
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
          </Section>)}
        </div>
        </div>
        {mode === "focus" && (
          <div className="shrink-0 flex items-center gap-3 pt-3 border-t border-line">
            <button className="btn btn-ghost w-[220px] justify-start truncate" disabled={fi <= 0} onClick={() => jump(sectionIds[fi - 1])}>
              ← {fi > 0 ? toc.find(([id]) => id === sectionIds[fi - 1])?.[1] : "Previous"}
            </button>
            <span className="flex-1 text-center font-mono text-[12px] text-muted">{fi + 1} / {sectionIds.length}</span>
            <button className="btn btn-primary w-[220px] justify-end truncate" disabled={fi >= sectionIds.length - 1} onClick={() => jump(sectionIds[fi + 1])}>
              {fi < sectionIds.length - 1 ? toc.find(([id]) => id === sectionIds[fi + 1])?.[1] : "Last section"} →
            </button>
          </div>
        )}
      </div>

      {/* Right: at a glance */}
      <aside className="hidden xl:block w-[300px] shrink-0 sticky top-0 h-screen overflow-y-auto border-l border-line px-5 pb-5 pt-14">
        {glance()}
      </aside>

      <FloatingChat guide={guide} done={done} nextStep={nextStep} intent={intent} onDone={toggleDone} />
    </div>
  );

  function guideActions() {
    return (
      <div className="flex gap-1 shrink-0" aria-label="Share or download this guide">
            <IconBtn label={copied === "link" ? "Link copied" : "Copy share link"} onClick={() => copy("link")} done={copied === "link"}>
              <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
            </IconBtn>
            {guide.source === "agent" && (
              <IconBtn label={copied === "portable" ? "Portable link copied" : "Copy portable link (works even if the server forgets this guide)"} onClick={() => copy("portable")} done={copied === "portable"}>
                <path d="M21 8 12 3 3 8v8l9 5 9-5V8ZM3 8l9 5 9-5M12 13v8" />
              </IconBtn>
            )}
            <IconBtn label="Download as Markdown" onClick={download}>
              <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </IconBtn>
          </div>
    );
  }

  function glance() {
    return (
      <div className="flex flex-col gap-4">
        <div className="label">At a glance</div>
        <div className="card p-4 flex flex-col gap-3 text-[13px]">
          <div className="flex items-center justify-between"><span className="text-muted">Difficulty</span><DifficultyMeter value={r.difficulty} /></div>
          <div className="font-medium -mt-1">{r.difficultyLabel}</div>
          <GlanceList title="Your effort" lines={r.time.effortLines} fallback={r.time.activeEffort} />
          <GlanceList title={`Waiting on ${guide.provider}`} lines={r.time.waitLines} fallback={r.time.externalWait} />
        </div>
        <div className="card p-4 text-[13px]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-muted">Your setup</span>
            <span className="font-mono text-[12px]">{required.filter((s) => done.includes(s.id)).length}/{required.length} steps</span>
          </div>
          <div className="h-1.5 bg-raised rounded mb-3"><div className="h-1.5 bg-accent rounded" style={{ width: `${pct}%` }} /></div>
          {nextStep ? (
            <>
              <div className="text-muted text-[12px] mb-0.5">Next action</div>
              <button className="text-left font-medium hover:underline" onClick={() => { jump("steps"); setTimeout(() => document.getElementById(`step-${nextStep.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50); }}>
                {nextStep.title}
              </button>
              <div className="mt-1.5"><OwnerBadge owner={nextStep.owner} /></div>
            </>
          ) : (
            <div className="text-ok">All required steps checked. That's your record, not the provider's approval.</div>
          )}
        </div>
        <div className="text-[12px] text-muted flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>{LEVEL_LABEL[profile.level]}</span>
          <Link href="/profile" className="link">Edit</Link>
          {profile.level !== "new" && <button className="link" onClick={() => setShowTips((v) => !v)}>{showTips ? "Hide tips" : "Beginner tips"}</button>}
        </div>
      </div>
    );
  }
}

function FloatingChat({ guide, done, nextStep, intent, onDone }: { guide: Guide; done: string[]; nextStep?: Step; intent: string; onDone: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [nudge, setNudge] = useState(false);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [autoSend, setAutoSend] = useState<{ id: number; text: string } | undefined>();

  // Pop up with the next step shortly after the guide opens, and again whenever the next step changes.
  useEffect(() => {
    if (!nextStep || dismissed === nextStep.id) return;
    const t = setTimeout(() => setNudge(true), 1200);
    return () => clearTimeout(t);
  }, [nextStep, dismissed]);

  const ask = (text: string) => {
    setAutoSend({ id: Date.now(), text });
    setNudge(false);
    setOpen(true);
  };
  const useCase = intent ? ` My use case: ${intent}.` : "";
  const agentDoable = nextStep && nextStep.owner !== "developer" && nextStep.agentCan;

  // The suggested next step: shown as the pop-up nudge, and pinned at the top of the open chat.
  function nextCard(compact: boolean) {
    if (!nextStep) return null;
    return (
      <>
        <div className="label mb-1.5">✦ Suggested next step</div>
        <div className="flex items-start gap-2">
          <div className="font-medium text-[14px] pr-4 flex-1">{nextStep.title}</div>
          {compact && <OwnerBadge owner={nextStep.owner} />}
        </div>
        {!compact && <p className="text-muted mt-1 line-clamp-3">{nextStep.detail}</p>}
        {!compact && <div className="mt-2"><OwnerBadge owner={nextStep.owner} /></div>}
        {agentDoable && !compact && <p className="text-accent text-[12px] mt-2">I can: {nextStep.agentCan}</p>}
        <div className={`flex flex-wrap gap-2 ${compact ? "mt-2" : "mt-3"}`}>
          {agentDoable ? (
            <button className={`btn btn-primary ${compact ? "!py-1 !text-[12px]" : ""}`} onClick={() => ask(`Do this step for me now: "${nextStep.title}". ${nextStep.agentCan}.${useCase} Give me the finished output, then tell me exactly what I need to confirm or do myself.`)}>
              Let Composio Agent do it
            </button>
          ) : (
            <button className={`btn btn-primary ${compact ? "!py-1 !text-[12px]" : ""}`} onClick={() => ask(`Walk me through this step: "${nextStep.title}". What exactly do I click, and what should I watch out for?${useCase}`)}>
              Walk me through it
            </button>
          )}
          <button className={`btn btn-ghost ${compact ? "!py-1 !text-[12px]" : ""}`} onClick={() => { onDone(nextStep.id); setNudge(false); }}>Mark done</button>
        </div>
        {!agentDoable && !compact && <p className="text-[11px] text-faint mt-2">This step needs you (sign-in, verification or a submission). Composio Agent can guide you.</p>}
      </>
    );
  }

  return (
    <>
      {/* Keep the chat mounted so the conversation survives minimizing. */}
      <div className={`${open ? "flex" : "hidden"} fixed z-30 inset-0 sm:inset-auto sm:bottom-20 sm:right-5 sm:w-[400px] sm:h-[600px] sm:max-h-[calc(100vh-110px)] bg-panel sm:rounded-xl border border-line-strong shadow-2xl flex-col overflow-hidden`}>
        <button className="absolute top-2.5 right-3 text-muted hover:text-fg text-[18px] leading-none" onClick={() => setOpen(false)} aria-label="Minimize">–</button>
        <AgentChat guide={guide} done={done} autoSend={autoSend} pinned={nextStep ? <div className="px-4 py-3 border-b border-line bg-raised/40 text-[13px]">{nextCard(true)}</div> : null} />
      </div>

      {!open && nudge && nextStep && (
        <div className="fixed z-30 bottom-20 right-5 w-[340px] bg-panel border border-line-strong rounded-xl shadow-2xl p-4 text-[13px]">
          <button className="absolute top-2 right-3 text-muted hover:text-fg" aria-label="Dismiss" onClick={() => { setNudge(false); setDismissed(nextStep.id); }}>×</button>
          {nextCard(false)}
        </div>
      )}

      <button onClick={() => { setOpen((v) => !v); setNudge(false); }} className="fixed z-30 bottom-5 right-5 btn btn-primary shadow-lg !rounded-full !px-4 !py-2.5">
        {open ? "Minimize" : "✦ Ask Composio Agent"}
        {!open && !nudge && nextStep && <span className="w-2 h-2 rounded-full bg-accent" />}
      </button>
    </>
  );
}

/** One fact per line: muted label on the left, value on the right. Falls back to splitting free text on ";". */
function GlanceList({ title, lines, fallback }: { title: string; lines?: GlanceLine[]; fallback: string }) {
  const rows = lines?.length ? lines : fallback.split(/;\s*/).filter(Boolean).map((v) => ({ label: "", value: v.trim() }));
  return (
    <div className="pt-3 border-t border-line">
      <div className="text-muted text-[12px] mb-1.5">{title}</div>
      <div className="flex flex-col gap-1">
        {rows.map((l, i) => (
          <div key={i} className="flex items-baseline justify-between gap-3">
            {l.label && <span className="text-muted text-[12.5px] truncate">{l.label}</span>}
            <span className={`font-medium text-[13px] ${l.label ? "text-right shrink-0" : ""}`}>{l.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, done, children }: { label: string; onClick: () => void; done?: boolean; children: React.ReactNode }) {
  return (
    <button onClick={onClick} title={label} aria-label={label}
      className={`w-8 h-8 grid place-items-center rounded-md border ${done ? "border-ok text-ok" : "border-line-strong text-muted hover:text-fg hover:bg-raised"}`}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {done ? <path d="M5 12l5 5 9-11" /> : children}
      </svg>
    </button>
  );
}
