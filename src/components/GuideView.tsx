"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { AssistContext, Capability, FormRow, GlanceLine, Guide, Prerequisite, Step, StepNote } from "@/lib/types";

import { CONCEPTS } from "@/lib/types";
import { useProfile } from "@/lib/profile";
import { termFor, appName } from "@/lib/terms";
import { encodeGuide, guideToMarkdown } from "@/lib/share";
import { AppIcon, DifficultyMeter, KindBadge, Section, SensBadge } from "./ui";
import { AgentChat, type AgentAsk, type AgentRequest, type AgentStatus } from "./AgentChat";
import { getLocal, recordOpened, saveLocal } from "@/lib/history";
import { TOOLKITS } from "@/lib/guides/toolkits";
import { preselect } from "@/lib/scopes";
import { AgentRun, buildRun } from "./AgentRun";
import { FormTable } from "./FormTable";
import { ComposioAuthConfig } from "./ComposioAuthConfig";
import { COMPOSIO_CALLBACK } from "@/lib/composioShared";
import { fill, suggestId } from "@/lib/template";
import type { Automation } from "@/lib/types";

const NOTE_STYLE: Record<StepNote["kind"], [string, string]> = {
  prereq: ["Have ready", "!text-info"],
  wait: ["Wait", "!text-muted"],
  blocker: ["Blocked by", "!text-warn"],
  watch: ["Watch out", "!text-bad"],
};
const STAGE_LABEL: Record<Step["stage"], string> = {
  prepare: "Prepare",
  register: "Register the app",
  configure: "Configure",
  authorize: "Authorize a user",
  test: "Test",
  launch: "Launch & approval",
};

// Conditional steps that only matter when people outside your own team/workspace connect.
const EXTERNAL_ONLY = /production|public|beyond your 100|other workspaces|accounts you don't own|marketplace|release|customers/i;
const INTERNAL_AUDIENCE = "My own team / company";
const isInternalAudience = (a: string) => /just me|own team|team \/ company/i.test(a);

/** The step where scopes are actually entered in the provider's console (e.g. Gmail "Add scopes under Data Access"). */
const SCOPE_STEP = (st: Step) => st.stage !== "launch" && (/\bscopes?\b|capabilit|permission/i.test(st.title) || /scope mapper/i.test(st.detail));

/**
 * Keep the provider's own order. The scope selector lives on the step where scopes are added, so nothing
 * gets copied between steps. Guides without such a step get one just before the user authorizes, since
 * that's where the scopes go into the sign-in request.
 */
function withScopeStep(guide: Guide): { steps: Step[]; scopeStepId: string } {
  const own = guide.steps.find(SCOPE_STEP);
  if (own) return { steps: guide.steps, scopeStepId: own.id };
  const virtual: Step = {
    id: "scopes", stage: "configure", title: `Choose the ${appName(guide.id) || guide.product} permissions to request`,
    detail: "We pre-selected permissions from what you said your agent will do. Untick anything you don't need; fewer permissions mean a faster review. These are the scopes your app asks for when a user signs in.",
    requirement: "required", expected: "A minimal permission list in your auth request.", owner: "agent+developer",
    agentCan: "Map your use case to the narrowest permissions and say what review each one triggers.",
  };
  let at = guide.steps.findIndex((st) => st.stage === "authorize" || st.stage === "test" || st.stage === "launch");
  if (at < 0) at = guide.steps.length;
  return { steps: [...guide.steps.slice(0, at), virtual, ...guide.steps.slice(at)], scopeStepId: virtual.id };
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
  const [done, setDone] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [useCase, setUseCase] = useState(intent);
  const [editingUseCase, setEditingUseCase] = useState(false);
  const [draftUseCase, setDraftUseCase] = useState(intent);
  const [copied, setCopied] = useState<string | null>(null);
  const [showTips, setShowTips] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const { steps: allSteps, scopeStepId } = useMemo(() => withScopeStep(guide), [guide]);
  const [focus, setFocus] = useState("prereqs");
  const [lastFlow, setLastFlow] = useState(`step:${allSteps[0].id}`);
  const [visitedStep, setVisitedStep] = useState(false);
  // Whether the developer confirmed they want their own OAuth app (after seeing the faster paths), per setup.
  const [ownApp, setOwnApp] = useState(false);
  const [chatRequest, setChatRequest] = useState<{ n: number; step: Step; kind: "do" | "ask" | "stuck" } | undefined>();
  const [audience, setAudience] = useState<string | null>(null);
  // Which run of this guide this is. Opening a guide fresh (home, library, a new investigation) starts a new run with
  // empty answers; My guides links carry the run, so resuming keeps its values. "legacy" = saved before runs existed.
  const [run, setRun] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    let r = params.get("run") || "";
    if (!r) {
      r = Math.random().toString(36).slice(2, 8);
      const url = new URL(window.location.href);
      url.searchParams.set("run", r);
      window.history.replaceState(null, "", url);
    }
    setRun(r);
    setAudience(params.get("audience") || localStorage.getItem("olg.audience") || "");
  }, []);
  // Each setup (app + who connects + run) keeps its own progress and values, so a new guide starts fresh.
  const setupIdFor = (a: string) => (a ? `${guide.id}@${a.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}` : guide.id) + (run && run !== "legacy" ? `~${run}` : "");
  const setupId = setupIdFor(audience ?? "");
  const progressKey = audience === null || !run ? "" : `olg.progress.${setupId}`;
  useEffect(() => { if (audience !== null && run) setOwnApp(localStorage.getItem(`olg.ownApp.${setupId}`) === "1" || !!localStorage.getItem(`olg.progress.${setupId}`)?.includes('"')); }, [audience, run, setupId]);
  const chooseOwnApp = (yes: boolean) => { setOwnApp(yes); if (yes) localStorage.setItem(`olg.ownApp.${setupId}`, "1"); else localStorage.removeItem(`olg.ownApp.${setupId}`); };

  useEffect(() => {
    if (!progressKey) return;
    try {
      setDone(JSON.parse(localStorage.getItem(progressKey) || "[]"));
    } catch {}
  }, [progressKey]);
  useEffect(() => setShowTips(profile.level === "new"), [profile.level]);
  useEffect(() => {
    setUseCase(intent);
    setDraftUseCase(intent);
    const pre = preselect(guide.capabilities, intent);
    setSelected(pre);
  }, [guide, intent]);

  const toggleDone = (id: string) => {
    const next = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
    setDone(next);
    if (progressKey) localStorage.setItem(progressKey, JSON.stringify(next));
  };

  const markDone = (id: string) => { if (!done.includes(id)) toggleDone(id); };
  // The step that embeds the scope mapper: where scopes are added in the provider's console.
  const scopeStep = allSteps.find((st) => st.id === scopeStepId)!;
  // Hide steps that don't apply to this audience (e.g. production review when only your team connects).
  const internal = isInternalAudience(audience ?? "");
  // Only show steps they actually have to do: optional steps, and production-only steps for internal apps, are hidden.
  const hiddenSteps = allSteps.filter((st) => st.requirement === "optional" || (internal && st.requirement !== "required" && !!st.condition && EXTERNAL_ONLY.test(st.condition)));
  // Steps that don't apply to this audience stay hidden; change "Who will connect" to see them.
  const steps = allSteps.filter((st) => !hiddenSteps.includes(st));
  // Keep a copy of a generated guide in this browser, so My guides can reopen it even if the server no longer has it.
  useEffect(() => { if (guide.source === "agent" && !getLocal(guide.id)) saveLocal(guide, ""); }, [guide]);
  // Remember this guide in "My guides" when it's opened, and bump it whenever progress changes.
  useEffect(() => {
    if (audience === null || !run) return;
    recordOpened({
      id: setupId, run, audience, provider: guide.provider, product: guide.product, difficulty: guide.readiness.difficulty,
      source: guide.source ?? "agent", href: window.location.pathname, intent: useCase, totalSteps: allSteps.length - hiddenSteps.length,
      doneSteps: allSteps.filter((st) => !hiddenSteps.includes(st) && done.includes(st.id)).length,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setupId, audience, done.length, useCase, allSteps.length, hiddenSteps.length]);
  // Generated guides without per-step notes: surface rejection risks on the launch steps.
  const anyNotes = allSteps.some((st) => st.notes?.length);
  const notesFor = (st: Step) => {
    const base = st.notes ?? (!anyNotes && st.stage === "launch" ? guide.rejectionRisks.map((x) => ({ kind: "watch" as const, text: `${x.reason}: ${x.prevention}`, externalOnly: true })) : []);
    return base.filter((n) => !(internal && n.externalOnly));
  };
  // Select every capability whose scopes are all in the agent's list, then bring the scope mapper on screen.
  const applyScopes = (list: string[]) => {
    const want = new Set(list);
    setSelected(guide.capabilities.filter((c) => c.scopes.length && c.scopes.every((sc) => want.has(sc))).map((c) => c.id));
    jump(scopeStep ? `step:${scopeStep.id}` : "scopes");
  };
  const showStep = (st: Step) => jump(`step:${st.id}`);
  // Editing the use case re-maps the pre-selected scopes and keeps it in the URL for sharing/reload.
  const saveUseCase = () => {
    const v = draftUseCase.trim();
    setUseCase(v);
    setEditingUseCase(false);
    setSelected(preselect(guide.capabilities, v));
    const url = new URL(window.location.href);
    if (v) url.searchParams.set("intent", v); else url.searchParams.delete("intent");
    window.history.replaceState(null, "", url);
  };

  const required = steps.filter((s) => s.requirement !== "optional");
  const nextStep = steps.find((s) => s.requirement !== "optional" && !done.includes(s.id));
  const pct = required.length ? Math.round((required.filter((s) => done.includes(s.id)).length / required.length) * 100) : 0;

  const chosen = guide.capabilities.filter((c) => selected.includes(c.id));
  // Filter for the (long) scope list: matches the action, a scope name or an action the permission allows (e.g. "send email").
  const [scopeQuery, setScopeQuery] = useState("");
  const matchesQuery = (c: Capability) => {
    const q = scopeQuery.trim().toLowerCase();
    if (!q) return true;
    return [c.action, ...c.scopes, ...(c.tools ?? []).map((t) => t.replace(/_/g, " "))].some((x) => x.toLowerCase().includes(q));
  };
  const scopes = Array.from(new Set(chosen.flatMap((c) => c.scopes)));
  // Values the agent produced on earlier steps (e.g. the project id), reused by later steps.
  // v2: values saved before the agent run was real (simulated project ids) are dropped.
  const varsKey = audience === null || !run ? "" : `olg.vars.v2.${setupId}`;
  const [vars, setVars] = useState<Record<string, string>>({});
  // The developer's own app name from the home form, used to name projects and apps.
  // It arrives once in the URL from the home form and is kept with this run only, so the next guide asks again.
  const [myApp, setMyApp] = useState("");
  useEffect(() => {
    if (!varsKey) return;
    localStorage.removeItem("olg.myApp"); // used to be one global value that pre-filled every guide
    const key = `olg.myApp.${setupId}`;
    const url = new URL(window.location.href);
    const fromUrl = url.searchParams.get("myApp");
    if (fromUrl !== null) {
      if (fromUrl.trim()) localStorage.setItem(key, fromUrl.trim());
      url.searchParams.delete("myApp");
      window.history.replaceState(null, "", url);
    }
    setMyApp(localStorage.getItem(key) ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [varsKey]);
  useEffect(() => {
    if (!varsKey) return;
    const legacy = `olg.vars.${guide.id}`;
    if (localStorage.getItem(legacy) !== null) {
      // The old simulated run saved project ids that were never created and marked its steps done. Undo both once.
      localStorage.removeItem(legacy);
      const runSteps = new Set(guide.steps.filter((st) => st.automation).map((st) => st.id));
      try {
        const prev: string[] = JSON.parse(localStorage.getItem(progressKey) || "[]");
        const kept = prev.filter((id) => !runSteps.has(id));
        localStorage.setItem(progressKey, JSON.stringify(kept));
        setDone(kept);
      } catch {}
    }
    try {
      localStorage.removeItem("olg.facts.v1"); // answers used to be shared across guides; that store is retired
      // Every answer belongs to this run: a new guide asks again instead of reusing another guide's values.
      setVars(JSON.parse(localStorage.getItem(varsKey) || "{}"));
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [varsKey]);
  const saveVars = (v: Record<string, string>) => {
    const next = { ...vars, ...v };
    setVars(next);
    if (varsKey) localStorage.setItem(varsKey, JSON.stringify(next));
  };
  // A form value Composio Agent is asking for in the chat.
  const [chatAsk, setChatAsk] = useState<AgentAsk | undefined>();
  const tmplValues: Record<string, string> = {
    ...vars,
    suggestedProjectId: myApp ? suggestId(myApp, `${myApp}:${guide.id}`) : suggestId(`${guide.id}-agent`, useCase || guide.id),
    suggestedAppName: myApp || `${guide.product.split(/[ ·]/)[0] || "My"} agent`.replace(/^(\w)/, (c) => c.toUpperCase()),
    // App name as chosen on an earlier step (or suggested), and the redirect URL once the developer enters it.
    displayAppName: vars.appName || vars.projectName || myApp || `${guide.product.split(/[ ·]/)[0] || "My"} agent`.replace(/^(\w)/, (c) => c.toUpperCase()),
    // Composio's documented callback; the auth config we create sends the same value, so they match.
    redirectUrl: vars.redirectUrl || COMPOSIO_CALLBACK,
    scopeCount: String(scopes.length),
    scopesJson: JSON.stringify(scopes),
  };
  // Steps the agent can run itself: their own automation, or a generic one built from their commands.
  // Edits to a step's prepared values (e.g. a different project ID), kept per step.
  const [runEdits, setRunEdits] = useState<Record<string, Record<string, string>>>({});
  const automationFor = (st: Step): Automation | undefined =>
    st.automation ?? (st.agentCommands?.length && st.owner !== "developer"
      ? { open: { label: st.url ? (st.actionLabel ?? "Open console") : `Open ${guide.provider}`, url: st.url ?? guide.website ?? "#" },
          howTo: ["Copy the commands.", "Run them where you're signed in to " + guide.provider + ".", "Come back and confirm below."],
          result: `${st.title}: done` }
      : undefined);
  // The step where the developer gets the client ID and secret (it's where the redirect URI is entered):
  // the Composio auth config is created there. Falls back to the first authorize step.
  const usesRedirect = (st: Step) => /redirectUrl/.test(JSON.stringify([st.form ?? [], st.automation ?? {}]));
  const authConfigStepId = (steps.find(usesRedirect) ?? steps.find((st) => st.stage === "authorize"))?.id;
  // "Your setup" shows only what identifies the setup: the project (or, for apps without projects, the app name).
  const setupIds = (["projectName", "projectId"].some((k) => vars[k]) ? ["projectName", "projectId"] : ["appName"])
    .filter((k) => vars[k]).map((k) => [k, vars[k]] as const);
  const VAR_LABEL: Record<string, string> = { redirectUrl: "Redirect URL", projectName: "Project name", projectId: "Project ID", appName: "App name", googleAccount: "Google account", slackWorkspace: "Slack workspace", supportEmail: "User support email", contactEmail: "Developer contact email", testUserEmail: "Test user email", homepageUrl: "Website", privacyUrl: "Privacy policy URL", termsUrl: "Terms URL" };
  const worst = chosen.some((c) => c.sensitivity === "restricted") ? "restricted" : chosen.some((c) => c.sensitivity === "sensitive") ? "sensitive" : chosen.length ? "basic" : null;

  const past = profile.pastIntegrations.filter((s) => s !== guide.id);
  const bridgeApps = past.filter((s) => guide.terminology.some((t) => termFor(s, t.concept)));

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return guide.source === "library" ? `${window.location.origin}/apps/${guide.id}` : `${window.location.origin}/g/${guide.id}`;
  }, [guide]);

  const copy = async (what: "link" | "scopes") => {
    // A generated guide's link also carries the guide itself after the #, so it opens anywhere, even after the
    // server forgets it. The # part never reaches the server.
    let text = guide.source === "agent" ? `${shareUrl}#${encodeGuide(guide)}` : shareUrl;
    if (what === "scopes") text = scopes.join("\n");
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
  // Faster paths than your own OAuth app, as a scannable list: what it is, when it fits, what you give up.
  // Only the faster paths that still apply: an "internal" option is moot once the guide is set for your own team.
  const alts = guide.alternatives.filter((a) => !(/internal/i.test(a.name) && isInternalAudience(audience ?? "")));
  const altList = (withActions = false) => (
    <div className="grid gap-3 text-[13px] max-w-[720px] sm:grid-cols-2">
      {alts.map((a) => {
        const managed = /composio/i.test(a.name);
        const internalAlt = /internal/i.test(a.name);
        // Every card gets a docs link; Composio-managed falls back to Composio's own explainer.
        const learn = a.url || (managed ? "https://docs.composio.dev/docs/authentication/custom-app-vs-managed-app" : undefined);
        return (
          <div key={a.name} className="card p-3 flex flex-col gap-2">
            <div>
              <div className="font-medium">{a.name}</div>
              <div className="text-muted text-[12.5px] mt-0.5">{a.summary}</div>
            </div>
            <dl className="flex flex-col gap-2 text-[12.5px] leading-snug">
              <div><dt className="label !text-[10.5px] mb-0.5">Best for</dt><dd className="text-fg">{a.when}</dd></div>
              <div><dt className="label !text-[10.5px] mb-0.5">Trade-off</dt><dd className="text-fg">{a.limitations}</dd></div>
            </dl>
            {withActions && internalAlt && <div className="text-[12px] text-faint">You chose {audience || "external customers"} on the first screen. Switching updates the steps and prerequisites.</div>}
            {(learn || (withActions && (managed || internalAlt))) && (
              <div className="flex flex-wrap items-center gap-3 mt-auto pt-1">
                {withActions && managed && <a className="btn btn-ghost !py-1 text-[12.5px]" href="https://platform.composio.dev" target="_blank" rel="noreferrer">Use Composio managed auth ↗</a>}
                {withActions && internalAlt && <button className="btn btn-ghost !py-1 text-[12.5px]" onClick={() => switchAudience(INTERNAL_AUDIENCE)}>Switch this guide to my own team</button>}
                {learn && <a className="link text-[12.5px] text-muted" href={learn} target="_blank" rel="noreferrer">Learn more ↗</a>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
  // Change who connects (e.g. from external customers to your own team): reloads this guide as that setup.
  const switchAudience = (a: string) => {
    localStorage.setItem("olg.audience", a);
    const url = new URL(window.location.href);
    url.searchParams.set("audience", a);
    window.history.replaceState(null, "", url);
    // Switching to your own team still means your own OAuth app, so skip the "do you need one?" question there.
    localStorage.setItem(`olg.ownApp.${setupIdFor(a)}`, "1");
    setAudience(a);
    jump("prereqs");
  };
  // Which prerequisites this developer needs: decided from the audience and selected scopes, or asked in the chat.
  const prereqView = (() => {
    const external = !!audience && !internal;
    const out = { need: [] as { p: Prerequisite }[], ask: [] as { p: Prerequisite }[], skip: [] as { p: Prerequisite; reason: string; answerKey?: string }[] };
    for (const p of r.prerequisites) {
      const w = p.when;
      if (p.requirement === "required" || !w) { if (p.requirement === "optional") out.skip.push({ p, reason: "Optional." }); else out.need.push({ p }); continue; }
      if (w.external && audience && !external) { out.skip.push({ p, reason: `Only when people outside your team connect. You chose ${audience}.` }); continue; }
      if (w.internal && audience && external) { out.skip.push({ p, reason: "Only for apps used by your own team." }); continue; }
      if (w.scopes?.length && !(worst && (w.scopes as string[]).includes(worst))) { out.skip.push({ p, reason: `Only with ${w.scopes.join(" or ")} scopes, and your selection ${worst ? `is ${worst}` : "has none yet"}.` }); continue; }
      const ans = w.ask ? vars[w.ask.key] : undefined;
      if (w.ask && !ans) { out.ask.push({ p }); continue; }
      if (ans === "no") { out.skip.push({ p, reason: `You answered no to: ${w.ask!.question.replace(/\s*Answer yes or no\.?$/i, "")}`, answerKey: w.ask!.key }); continue; }
      out.need.push({ p });
    }
    return out;
  })();
  const help = ([
    ["terms", "Terminology"],
    ["approvals", "Reviews and approvals"],
    ["rejections", "Avoid rejection"],
    ["evidence", "Sources"],
  ] as const).filter(([id]) => (id === "rejections" ? guide.rejectionRisks.length > 0 : true));
  // The numbered flow: an overview, then each setup step on its own page.
  const flow = steps.map((st) => `step:${st.id}`);
  const fi = flow.indexOf(focus);
  const inFlow = fi >= 0;
  // Has the developer opened a step or marked one done in this setup?
  const started = done.length > 0 || visitedStep;
  const resumeAt = visitedStep && flow.includes(lastFlow) ? lastFlow : nextStep && flow.includes(`step:${nextStep.id}`) ? `step:${nextStep.id}` : flow[0];
  const focusStep = focus.startsWith("step:") ? allSteps.find((st) => `step:${st.id}` === focus) : undefined;
  // Values this page still needs from the developer. Composio Agent asks for them in the chat, one at a time,
  // and each answer fills the page; nothing is made up.
  const deciding = alts.length > 0 && !ownApp;
  const missing: FormRow[] = focus === "prereqs"
    ? deciding ? [] : prereqView.ask.map(({ p }) => ({ label: p.item, value: "", key: p.when!.ask!.key, ask: p.when!.ask!.question }))
    : (focusStep?.form ?? []).filter((row) => row.key && row.ask && !vars[row.key] && /^<[^>]+>$/.test(fill(row.value, tmplValues).trim()));
  const nextMissing = missing.find((row, i) => missing.findIndex((x) => x.key === row.key) === i);
  const [chatOpenSignal, setChatOpenSignal] = useState(0);
  // Select any text in the guide, then "Explain this": Composio Agent explains it in this guide's context.
  const contentRef = useRef<HTMLDivElement>(null);
  const [explainReq, setExplainReq] = useState<{ n: number; text: string; where?: string } | undefined>();
  useEffect(() => {
    if (!nextMissing || chatAsk?.key === nextMissing.key) return;
    setChatAsk((p) => ({ id: (p?.id ?? 0) + 1, key: nextMissing.key!, label: nextMissing.label, question: nextMissing.ask!,
      // What the developer already told us, so replies like "same" can be resolved.
      known: Object.fromEntries(Object.entries(vars).filter(([k, v]) => !k.startsWith("q_") && v).map(([k, v]) => [VAR_LABEL[k] ?? k, v])) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, nextMissing?.key]);
  const asking = nextMissing && chatAsk?.key === nextMissing.key ? nextMissing.key : undefined;
  const showChat = () => setChatOpenSignal((n) => n + 1);
  const flowLabel = (id: string) => `Step ${flow.indexOf(id) + 1}`;
  const show = (id: string) => focus === id;
  const jump = (id: string) => {
    setFocus(id);
    if (flow.includes(id)) { setLastFlow(id); setVisitedStep(true); }
    scroller.current?.scrollTo({ top: 0 });
  };
  const askAgent = (step: Step, kind: "do" | "ask" | "stuck") => {
    if (kind === "do" && automationFor(step)) { jump(`step:${step.id}`); return; }
    setChatRequest((p) => ({ n: (p?.n ?? 0) + 1, step, kind }));
  };

  return (
    <div className="flex">
      {/* Left: section navigation */}
      <nav className="hidden lg:flex flex-col w-[230px] shrink-0 sticky top-0 h-screen overflow-y-auto border-r border-line px-3 py-6 gap-5">
        <div>
          <button onClick={() => jump("prereqs")}
            className={`w-full flex items-center justify-between text-left text-[13px] px-2.5 py-1.5 rounded-md border-l-2 ${focus === "prereqs" ? "border-accent bg-raised text-fg" : "border-transparent text-muted hover:text-fg"}`}>
            <span>Before you start</span>
            {prereqView.ask.length > 0 && <span className="chip bg-warn-bg text-warn">{prereqView.ask.length} to answer</span>}
          </button>
        </div>
        <div>
          <div className="label px-2.5 mb-1.5">Setup steps</div>
          <div className="flex flex-col gap-0.5">
            {steps.map((st, i) => {
              const active = focus === `step:${st.id}`;
              const isDone = done.includes(st.id);
              return (
                <button key={st.id} onClick={() => jump(`step:${st.id}`)}
                  className={`flex items-start gap-2 text-left text-[13px] px-2.5 py-1.5 rounded-md border-l-2 ${active ? "border-accent bg-raised text-fg" : "border-transparent text-muted hover:text-fg"}`}>
                  <span className={`mt-[1px] w-[18px] h-[18px] shrink-0 rounded-full grid place-items-center text-[10px] font-mono ${isDone ? "bg-[#22c55e] text-white" : "border border-line-strong"}`} aria-label={isDone ? "Done" : undefined}>
                    {isDone ? <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3L13 4.5" /></svg> : i + 1}
                  </span>
                  <span className={`leading-snug ${isDone && !active ? "text-faint line-through decoration-faint/60" : ""} ${st.requirement === "optional" ? "italic" : ""}`}>{st.title}</span>
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <div className="label px-2.5 mb-1.5">Need more help?</div>
          <div className="flex flex-col">
            {help.map(([id, label]) => (
              <button key={id} onClick={() => jump(id)}
                className={`text-left text-[12.5px] px-2.5 py-1 rounded-md ${focus === id ? "bg-raised text-fg" : "text-muted hover:text-fg"}`}>
                {label}
              </button>
            ))}
          </div>
          <button onClick={() => focusStep && askAgent(focusStep, "stuck")}
            className="mt-2 mx-2.5 text-left text-[12.5px] text-accent hover:underline">✦ Stuck? Ask Composio Agent</button>
        </div>
      </nav>

      <div ref={contentRef} className="flex-1 min-w-0 px-6 lg:px-10 max-w-[880px] h-screen flex flex-col pt-6 pb-4">
        {/* Identity */}
        <div className="shrink-0 mb-4">
          <div className="flex items-center gap-3 mb-2">
            <AppIcon domain={guide.website?.replace(/^https?:\/\//, "")} name={guide.provider} size={28} />
            <h1 className="text-[24px] font-semibold tracking-tight flex-1 min-w-0">{guide.provider} · {guide.product}</h1>
            {guideActions()}
          </div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="chip bg-raised text-muted">OAuth: {guide.oauthSupport}</span>
          </div>
        </div>

        <div ref={scroller} className="flex-1 min-h-0 overflow-y-auto -mx-2 px-2 pb-6">

        {/* Compact at-a-glance for smaller screens */}
        {focusStep && focusStep.id === allSteps[0].id && <div className="xl:hidden mb-8">{glance()}</div>}

        <div className="flex flex-col gap-10">
          {/* Readiness */}
          {show("readiness") && (<Section id="readiness" kicker="Timeline and costs" title="Why it takes this long">
            <p className="text-[14px] leading-relaxed mb-3">{guide.summary}</p>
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
          {show("scopes") && (<Section id="scopes" kicker="Intent → scopes" title="What will your app do with it?">{scopeMapper()}</Section>)}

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
          {show("prereqs") && alts.length > 0 && (
            ownApp ? (
              <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted -mb-4">
                <span className="text-ok">✓</span> Setting up your own OAuth app.
                <button className="link" onClick={() => chooseOwnApp(false)}>See faster paths</button>
              </div>
            ) : (
              <Section id="paths" kicker="Before you start" title="Do you need your own OAuth app?">
                <p className="text-[13px] text-muted mb-3">
                  Your own app shows your brand on the consent screen{r.difficulty >= 3 ? `, but it means ${guide.provider} review and more setup` : ""}. These get you connected sooner.
                </p>
                {altList(true)}
                <div className="flex flex-wrap items-center gap-3 mt-4">
                  <button className="btn btn-primary" onClick={() => chooseOwnApp(true)}>Yes, set up my own app</button>
                </div>
              </Section>
            )
          )}
          {show("prereqs") && (ownApp || alts.length === 0) && (<Section id="prereqs" kicker="Before you start" title="What you need for your setup">
            <p className="text-[13px] text-muted mb-3">
              Worked out from who will connect ({audience || "not chosen yet"}){chosen.length ? ` and the ${chosen.length} permission${chosen.length === 1 ? "" : "s"} selected` : ""}. Things the guide creates with you, like the app itself, aren&apos;t listed.
            </p>
            <div className="flex flex-col gap-4">
              {prereqView.need.length > 0 && (
                <div>
                  <div className="label mb-1.5">You need ({prereqView.need.length})</div>
                  <div className="card divide-y divide-line">
                    {prereqView.need.map(({ p }) => (
                      <div key={p.item} className="p-3">
                        <div className="font-medium">{p.item}</div>
                        <div className="text-[12.5px] text-muted mt-0.5">{p.why}<EvRefs ids={p.evidence} guide={guide} /></div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {prereqView.ask.length > 0 && (
                <div>
                  <div className="label mb-1.5">Depends on your answer ({prereqView.ask.length})</div>
                  <div className="card divide-y divide-line">
                    {prereqView.ask.map(({ p }) => (
                      <div key={p.item} className="p-3 flex flex-wrap items-start gap-3">
                        <div className="flex-1 min-w-[240px]">
                          <div className="font-medium">{p.item}</div>
                          <div className="text-[12.5px] text-muted mt-0.5">{p.why}<EvRefs ids={p.evidence} guide={guide} /></div>
                        </div>
                        {asking === p.when!.ask!.key && <button className="text-[12.5px] text-accent hover:underline shrink-0" onClick={showChat}>Composio Agent is asking you in the chat</button>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {prereqView.skip.length > 0 && (
                <details>
                  <summary className="label cursor-pointer hover:text-fg">Not needed for your setup ({prereqView.skip.length})</summary>
                  <div className="card divide-y divide-line mt-1.5">
                    {prereqView.skip.map(({ p, reason, answerKey }) => (
                      <div key={p.item} className="p-3 text-muted">
                        <div>{p.item}</div>
                        <div className="text-[12px] text-faint mt-0.5">
                          {reason}
                          {answerKey && <> <button className="link ml-1" onClick={() => saveVars({ [answerKey]: "" })}>Change answer</button></>}
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
            
          </Section>)}

          {/* Steps */}
          {focusStep && stepPage(focusStep)}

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
                Drawn from the provider's published review guidance and developer forums. Individual rejection histories aren't public, so forum-based items are marked reported or inferred.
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

          {/* Handoff */}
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
        <div className="shrink-0 flex items-center gap-3 pt-3 border-t border-line">
          {inFlow ? (
            <>
              {fi > 0 ? (
                <button className="btn btn-ghost h-10 min-w-[150px] !px-5" onClick={() => jump(flow[fi - 1])}>← {flowLabel(flow[fi - 1])}</button>
              ) : (
                <button className="btn btn-ghost h-10 min-w-[150px] !px-5" onClick={() => jump("prereqs")}>← Before you start</button>
              )}
              <span className="flex-1 text-center font-mono text-[12px] text-muted">
                Step {fi + 1} of {steps.length}
              </span>
              <button className="btn btn-primary h-10 min-w-[150px] !px-5" disabled={fi >= flow.length - 1} onClick={() => jump(flow[fi + 1])}>
                {fi < flow.length - 1 ? flowLabel(flow[fi + 1]) : "Last step"} →
              </button>
            </>
          ) : focus === "prereqs" && deciding ? null : focus === "prereqs" ? (
            // Nothing to go back to yet: the only way on is into the steps (or back to where they left off).
            <button className="btn btn-primary h-10 !px-5 ml-auto" onClick={() => jump(resumeAt)}>
              {started ? `Continue ${flowLabel(resumeAt)}` : `Start step 1: ${steps[0].title}`} →
            </button>
          ) : (
            <button className="btn btn-ghost h-10 min-w-[150px] !px-5" onClick={() => jump(lastFlow)}>← Back to {flow.includes(lastFlow) ? flowLabel(lastFlow) : "steps"}</button>
          )}
        </div>
      </div>

      {/* Right: at a glance */}
      <aside className="hidden xl:block w-[300px] shrink-0 sticky top-0 h-screen overflow-y-auto border-l border-line px-5 pb-5 pt-14">
        {glance()}
      </aside>

      <SelectionAsk containerRef={contentRef}
        onAsk={(text) => setExplainReq((p) => ({ n: (p?.n ?? 0) + 1, text, where: focusStep ? `step ${steps.findIndex((x) => x.id === focusStep.id) + 1}, "${focusStep.title}"` : undefined }))} />

      <FloatingChat guide={guide} done={done} onDone={markDone} explain={explainReq}
        context={{
          intent: useCase, audience: audience ?? "", selectedScopes: scopes, section: focus, stepId: focusStep?.id,
          steps: steps.map((st, i) => ({ id: st.id, n: i + 1, title: st.title })),
          facts: Object.fromEntries(Object.entries(vars).map(([k, v]) => [VAR_LABEL[k] ?? k, v])),
        }}
        request={chatRequest} onShowStep={showStep} onApplyScopes={applyScopes}
        formAsk={chatAsk} needsInput={!!nextMissing} openSignal={chatOpenSignal} onAnswer={(k, v) => saveVars({ [k]: v })}
        onRun={(st) => { if (!automationFor(st)) return false; askAgent(st, "do"); return true; }} />
    </div>
  );

  function capRow(c: Capability, on: boolean) {
    return (
      <label key={c.id} className="flex items-start gap-3 p-3 cursor-pointer hover:bg-raised">
        <input type="checkbox" className="mt-1 accent-[var(--accent)]" checked={on}
          onChange={() => setSelected((s) => (s.includes(c.id) ? s.filter((x) => x !== c.id) : [...s, c.id]))} />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{c.action}</span>
            <SensBadge s={c.sensitivity} />
          </div>
          <div className="text-[12px] text-muted mt-0.5">{c.approvalImpact}<EvRefs ids={c.evidence} guide={guide} /></div>
          {c.tools && c.tools.length > 0 && (
            <details className="mt-1 text-[12px]" onClick={(e) => e.stopPropagation()}>
              <summary className="cursor-pointer text-faint hover:text-fg" onClick={(e) => e.stopPropagation()}>What this lets your agent do</summary>
              <div className="flex flex-wrap gap-1 mt-1.5">
                {c.tools.map((t) => <span key={t} className="chip bg-raised text-muted">{actionName(t)}</span>)}
              </div>
            </details>
          )}
        </div>
        <div className="hidden sm:flex flex-col items-end gap-1 max-w-[45%]">
          {c.scopes.map((sc) => <span key={sc} className="chip bg-raised text-muted truncate max-w-full">{sc.replace(/^https:\/\/www\.googleapis\.com\/auth\//, "")}</span>)}
        </div>
      </label>
    );
  }

  // The provider's sensitivity levels, with the one your selection lands in highlighted.
  function sensitivityLegend() {
    const levels = (["basic", "sensitive", "restricted"] as const).filter((l) => guide.capabilities.some((c) => c.sensitivity === l));
    if (levels.length < 2) return null;
    const meaning = (l: (typeof levels)[number]) =>
      guide.capabilities.find((c) => c.sensitivity === l)?.approvalImpact;
    return (
      <div className={`grid gap-2 ${levels.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {levels.map((l) => {
          const mine = worst === l;
          return (
            <div key={l} className={`rounded-lg border p-2.5 text-[12px] ${mine ? "border-accent bg-accent-bg/40" : "border-line opacity-70"}`}>
              <div className="flex items-center justify-between mb-1">
                <SensBadge s={l} />
                {mine && <span className="label !text-accent text-[10px]">Your selection</span>}
              </div>
              <div className="text-muted leading-snug">{meaning(l)}</div>
            </div>
          );
        })}
      </div>
    );
  }

  function scopeMapper() {
    return (
      <>
            {editingUseCase ? (
              <form className="flex gap-2 mb-3" onSubmit={(e) => { e.preventDefault(); saveUseCase(); }}>
                <input autoFocus className="input" value={draftUseCase} onChange={(e) => setDraftUseCase(e.target.value)}
                  placeholder="e.g. Read incoming support emails and send replies" onKeyDown={(e) => e.key === "Escape" && setEditingUseCase(false)} />
                <button className="btn btn-primary">Update</button>
                <button type="button" className="btn btn-ghost" onClick={() => setEditingUseCase(false)}>Cancel</button>
              </form>
            ) : useCase ? (
              <p className="text-muted text-[13px] mb-3">
                Pre-selected from your description: <em className="text-fg">“{useCase}”</em>{" "}
                <button className="link text-[12px] ml-1" onClick={() => { setDraftUseCase(useCase); setEditingUseCase(true); }}>Edit</button>
              </p>
            ) : (
              <p className="text-muted text-[13px] mb-3">
                <button className="link" onClick={() => { setDraftUseCase(""); setEditingUseCase(true); }}>Describe what your agent will do</button> to pre-select scopes, or tick them below.
              </p>
            )}
            {sensitivityLegend()}
            <div className="flex items-center justify-between mt-4 mb-1.5">
              <div className="label">Selected ({chosen.length})</div>
              {chosen.length > 0 && (
                <button className="link text-[12px]" onClick={() => copy("scopes")}>{copied === "scopes" ? "Copied" : "Copy scope list"}</button>
              )}
            </div>
            <div className="relative mb-3">
              <input className="input !pl-8" placeholder={`Search ${guide.capabilities.length} permissions`}
                value={scopeQuery} onChange={(e) => setScopeQuery(e.target.value)} />
              <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            </div>
            {chosen.length ? (
              <div className="card divide-y divide-line">{chosen.filter(matchesQuery).map((c) => capRow(c, true))}</div>
            ) : (
              <div className="card p-3 text-[13px] text-muted">Nothing selected yet. Tick what your agent needs below.</div>
            )}
            {guide.capabilities.length > chosen.length && (
              <div className="mt-4">
                <div className="label mb-1.5">Not needed ({guide.capabilities.length - chosen.length}) · tick any you want to add</div>
                <div className="card divide-y divide-line">
                  {guide.capabilities.filter((c) => !selected.includes(c.id) && matchesQuery(c)).map((c) => capRow(c, false))}
                  {!guide.capabilities.some((c) => !selected.includes(c.id) && matchesQuery(c)) && <div className="p-3 text-[13px] text-muted">No matches for “{scopeQuery}”.</div>}
                </div>
              </div>
            )}
            {guide.scopesNote && <p className="text-[12px] text-muted mt-2">{guide.scopesNote}</p>}
      </>
    );
  }

  function stepPage(s: Step) {
    const isDone = done.includes(s.id);
    const n = steps.indexOf(s) + 1;
    const isScope = scopeStep?.id === s.id;
    // A step whose values are already on the page (its table, or the scope picker) needs no "prepare this" offer.
    const agentDoable = s.owner !== "developer" && !!s.agentCan && !s.form?.length && !isScope;
    const auto = automationFor(s);
    const edits = runEdits[s.id] ?? {};
    const run = auto ? buildRun(auto, tmplValues, edits) : undefined;
    return (
      <section id={`step-${s.id}`} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="flex-1 min-w-[240px]">
            <div className="label mb-1">Step {n} of {steps.length} · {STAGE_LABEL[s.stage]}{s.requirement === "optional" ? " · Optional" : ""}</div>
            <h2 className="text-[20px] font-semibold tracking-tight">{s.title}</h2>
          </div>
          {/* The step's own actions sit beside the title: open the exact page, then mark it done. */}
          <div className="flex items-center gap-2 shrink-0">
            {run ? (
              <a className="btn btn-ghost" href={run.t(auto!.open.url)} target="_blank" rel="noreferrer">{auto!.open.label} ↗</a>
            ) : s.url && <a className="btn btn-ghost" href={fill(s.url, tmplValues)} target="_blank" rel="noreferrer">{s.actionLabel ?? "Open page"} ↗</a>}
            <button onClick={() => {
              toggleDone(s.id);
              // Marking a step done moves on to the next one after a beat, so the checkmark is visible first.
              const next = steps[n];
              if (!isDone && next) setTimeout(() => jump(`step:${next.id}`), 350);
            }} className={`btn ${isDone ? "!bg-[#22c55e]/15 !border-[#22c55e]/50 !text-[#22c55e] border" : "btn-ghost"}`}>{isDone ? "✓ Done" : "Mark done"}</button>
          </div>
        </div>
        <p className="text-[14px] leading-relaxed">{fill(s.detail, tmplValues)}<EvRefs ids={s.evidence} guide={guide} /></p>
        {!automationFor(s) && s.form && s.form.length > 0 && (
          <FormTable rows={s.form} values={tmplValues} onEdit={(k, v) => saveVars({ [k]: v })} asking={asking} onShowChat={showChat} />
        )}
        {/* Steps with a prepared card show its filled-in instructions instead of the generic sub-steps. */}
        {!automationFor(s) && s.substeps && s.substeps.length > 0 && (
          <ol className="flex flex-col gap-3 text-[14px]">
            {s.substeps.map((x, i) => (
              <li key={i} className="flex gap-3">
                <span className="w-5 h-5 shrink-0 mt-0.5 rounded-full bg-raised border border-line text-[11px] text-muted grid place-items-center">{i + 1}</span>
                <span className="leading-relaxed">{fill(x, tmplValues)}</span>
              </li>
            ))}
          </ol>
        )}
        {!automationFor(s) && !s.substeps?.length && s.uiLabels && s.uiLabels.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[12px] text-faint mr-1">Look for:</span>
            {s.uiLabels.map((l) => <span key={l} className="chip border-line-strong text-fg">{l}</span>)}
          </div>
        )}
        {s.irreversible && <div className="rounded-lg border border-bad/30 bg-bad-bg p-3 text-[13px] text-bad">Can't be undone: {s.irreversible}</div>}
        {/* On wide screens these live in the right panel under "This step". */}
        <div className="xl:hidden">{stepTips(s)}</div>
        {isScope && <div className="mt-1">{scopeMapper()}</div>}
        {s.id === authConfigStepId && ownApp && (
          <ComposioAuthConfig setupId={setupId} scopes={scopes} name={`${tmplValues.displayAppName} (${guide.product})`}
            toolkitGuess={TOOLKITS[guide.id] ? guide.id : guide.id.replace(/-[a-z0-9]{6}$/, "").replace(/-/g, "_")} />
        )}
        {automationFor(s) && (
          <AgentRun key={s.id} step={s} automation={automationFor(s)!} values={tmplValues} isDone={isDone}
            edits={edits} onEdit={(e) => setRunEdits((p) => ({ ...p, [s.id]: e }))} asking={asking} onShowChat={showChat} onSave={saveVars} />
        )}
        <div className="flex flex-wrap items-center gap-2">
          {automationFor(s) ? null : agentDoable && s.agentCan ? (
            <span className="text-[12.5px] text-muted flex-1 min-w-[200px] max-w-[560px]">
              <span className="text-fg">Composio Agent can prepare this.</span> {s.agentCan}{s.agentNeeds && <> <span className="text-faint">Needs:</span> {s.agentNeeds}</>}
            </span>
          ) : null /* Most steps are manual, so we don't label them. */}
          {agentDoable && !automationFor(s) && (
            <button className="btn btn-primary ml-auto" onClick={() => askAgent(s, "do")}>✦ Let Composio Agent do it</button>
          )}
        </div>
      </section>
    );
  }

  function hasTips(s: Step) {
    return notesFor(s).length > 0 || (showTips && !!s.beginnerTip);
  }
  function stepTips(s: Step) {
    const notes = notesFor(s);
    if (!hasTips(s)) return null;
    return (
      <div className="flex flex-col gap-2.5">
        {notes.map((nt) => (
          <div key={nt.text} className="leading-snug">
            <div className={`label text-[10.5px] mb-0.5 ${NOTE_STYLE[nt.kind][1]}`}>{NOTE_STYLE[nt.kind][0]}</div>
            <div className="text-[13px]">{nt.text}</div>
          </div>
        ))}
        {showTips && s.beginnerTip && (
          <div className="leading-snug">
            <div className="label text-[10.5px] mb-0.5 !text-info">New to this?</div>
            <div className="text-[13px]">{s.beginnerTip}</div>
          </div>
        )}
      </div>
    );
  }

  function guideActions() {
    return (
      <div className="flex gap-1 shrink-0" aria-label="Share or download this guide">
            <IconBtn label={copied === "link" ? "Link copied" : "Copy share link"} onClick={() => copy("link")} done={copied === "link"}>
              <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
            </IconBtn>
            <IconBtn label="Download as Markdown" onClick={download}>
              <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
            </IconBtn>
          </div>
    );
  }

  function glance() {
    // The numbers depend on who connects: testing alone or your own team skips most reviews.
    const ag = /just me/i.test(audience ?? "") ? r.byAudience?.testing : isInternalAudience(audience ?? "") ? r.byAudience?.team ?? r.byAudience?.testing : undefined;
    return (
      <div className="flex flex-col gap-4">
        <div className="label">At a glance</div>
        <div className="card p-4 flex flex-col gap-3 text-[13px]">
          <div className="flex items-center justify-between">
            <span className="flex items-baseline gap-2"><span className="label">Difficulty</span>
              <button className="text-[11.5px] text-faint hover:text-fg underline decoration-dotted underline-offset-2" onClick={() => jump("readiness")}>Why?</button>
            </span>
            <DifficultyMeter value={ag?.difficulty ?? r.difficulty} />
          </div>
          <div className="font-medium -mt-1">{ag?.difficultyLabel ?? r.difficultyLabel}</div>
          <GlanceList title="Your effort" lines={ag?.effortLines ?? r.time.effortLines} fallback={r.time.activeEffort} />
          <GlanceList title={`Waiting on ${guide.provider}`} lines={ag?.waitLines ?? r.time.waitLines} fallback={r.time.externalWait} />
          {audience && <div className="text-[11.5px] text-faint -mt-1">For: {audience}</div>}
        </div>
        <div className="card p-4 text-[13px]">
          <div className="flex items-center justify-between mb-2">
            <span className="label">Your setup</span>
            <span className="font-mono text-[12px]">{required.filter((s) => done.includes(s.id)).length}/{required.length} steps</span>
          </div>
          <div className="h-1.5 bg-raised rounded mb-3"><div className="h-1.5 bg-accent rounded" style={{ width: `${pct}%` }} /></div>
          {setupIds.length > 0 && (
            <div className="flex flex-col gap-1 mb-3">
              {setupIds.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 text-[13px]"><span className="text-muted whitespace-nowrap">{VAR_LABEL[k] ?? k}</span><span className="font-mono text-[12px] truncate min-w-0">{v}</span></div>
              ))}
            </div>
          )}
          {!nextStep && <div className="text-ok">All required steps checked. That's your record, not the provider's approval.</div>}
          {focusStep && hasTips(focusStep) && (
            <div className="mt-1 pt-3 border-t border-line">
              <div className="label mb-2">This step</div>
              {stepTips(focusStep)}
            </div>
          )}
        </div>
      </div>
    );
  }
}

function FloatingChat({ guide, done, onDone, context, request, onShowStep, onApplyScopes, onRun, formAsk, needsInput, openSignal, onAnswer, explain }: {
  explain?: { n: number; text: string; where?: string };
  formAsk?: AgentAsk; needsInput?: boolean; openSignal?: number; onAnswer: (key: string, value: string) => void;
  guide: Guide; done: string[]; onDone: (id: string) => void; context: AssistContext;
  request?: { n: number; step: Step; kind: "do" | "ask" | "stuck" };
  onShowStep: (s: Step) => void; onApplyScopes: (scopes: string[]) => void;
  /** Runs an agent-doable step on its page; returns false when the step has no automation. */
  onRun?: (s: Step) => boolean;
}) {
  const [open, setOpen] = useState(false);
  // No pop-up by default. It appears only when Composio Agent is waiting on the user's answer;
  // when the agent finished something on its own, a quiet "done" note shows instead.
  const [status, setStatus] = useState<AgentStatus | null>(null);
  const [seen, setSeen] = useState(0);
  const [autoSend, setAutoSend] = useState<AgentRequest | undefined>();
  const [askTitle, setAskTitle] = useState<string | null>(null);
  useEffect(() => { if (formAsk) setOpen(true); }, [formAsk]);
  useEffect(() => { if (openSignal) setOpen(true); }, [openSignal]);
  // After a fill-in answer, minimize once nothing else is needed from the user (a beat after "Added ✓").
  const needsRef = useRef(needsInput);
  useEffect(() => { needsRef.current = needsInput; }, [needsInput]);
  const answer = (key: string, value: string) => {
    onAnswer(key, value);
    setTimeout(() => { if (!needsRef.current) setOpen(false); }, 1200);
  };
  const unseen = status && status.n !== seen && !open ? status : null;
  useEffect(() => {
    if (unseen?.kind !== "done") return;
    const t = setTimeout(() => setSeen(unseen.n), 6000);
    return () => clearTimeout(t);
  }, [unseen]);
  const onStatus = (s: AgentStatus | null) => { setStatus(s); if (open && s) setSeen(s.n); };

  const ask = (step: Step, kind: "do" | "ask" | "stuck") => {
    if (kind === "do" && onRun?.(step)) { setOpen(false); return; }
    onShowStep(step);
    // "Ask" just opens the chat about this step; the user types their own question.
    if (kind === "ask") { setAskTitle(step.title); setOpen(true); return; }
    const req: Omit<AgentRequest, "id"> = kind === "do"
      ? { mode: "step", stepId: step.id, display: `Do it: ${step.title}`, text: `Do the step "${step.title}" for me: ${step.agentCan ?? step.detail}` + (step.agentCommands?.length
        ? ` You can't sign in to the user's account from here, so hand over the exact commands as copy-ready outputs, with placeholders filled from what you know (for example a project id or app name based on the app, and the selected scopes): ${step.agentCommands.join(" ; ")}. If a manifest or config file is needed, include it as an output too. In "You do", say what to grant first: ${step.agentNeeds ?? "the one-time sign-in"}.`
        : "") }
      : kind === "stuck"
      ? { display: `I'm stuck on: ${step.title}`, text: `I'm stuck on the step "${step.title}". Ask me for the exact error or symptom if you need it, otherwise give the most likely cause and the fix, using the guide's troubleshooting entries.` }
      : { display: step.title, text: step.title };
    setAutoSend((prev) => ({ id: (prev?.id ?? 0) + 1, ...req }));
    setOpen(true);
  };
  // "Explain this" on selected guide text: same conversation, answered in the context of this guide.
  const lastExplain = useRef(0);
  useEffect(() => {
    if (!explain || explain.n === lastExplain.current) return;
    lastExplain.current = explain.n;
    const short = explain.text.length > 80 ? `${explain.text.slice(0, 77)}…` : explain.text;
    setAutoSend((prev) => ({
      id: (prev?.id ?? 0) + 1,
      display: `Explain: "${short}"`,
      text: `Explain this text from the ${guide.provider} guide${explain.where ? ` (it's on ${explain.where})` : ""}: "${explain.text}". Say what it means here, for this app and my setup, in plain words, and whether I need to do anything about it. Use the guide's own content; don't re-research unless the guide doesn't cover it.`,
    }));
    setOpen(true);
  }, [explain, guide.provider]);
  // Buttons on the step page ask through here too, so everything lands in one conversation.
  const lastReq = useRef(0);
  useEffect(() => {
    if (request && request.n !== lastReq.current) { lastReq.current = request.n; ask(request.step, request.kind); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);
  return (
    <>
      {/* Keep the chat mounted so the conversation survives minimizing. */}
      <div className={`${open ? "flex" : "hidden"} fixed z-30 inset-0 sm:inset-auto sm:bottom-20 sm:right-5 sm:w-[400px] sm:h-[600px] sm:max-h-[calc(100vh-110px)] bg-panel sm:rounded-xl border border-line-strong shadow-2xl flex-col overflow-hidden`}>
        <button className="absolute top-2.5 right-3 text-muted hover:text-fg text-[18px] leading-none" onClick={() => setOpen(false)} aria-label="Minimize">–</button>
        <AgentChat guide={guide} done={done} autoSend={autoSend} ask={formAsk} onAnswer={answer} context={context} onDone={onDone} onApplyScopes={onApplyScopes} onStatus={onStatus} placeholder={askTitle ? `Ask about "${askTitle}"…` : undefined} />
      </div>

      {unseen?.kind === "waiting" && (
        <div className="fixed z-30 bottom-20 right-5 w-[340px] bg-panel border border-line-strong rounded-xl shadow-2xl p-4 text-[13px]">
          <button className="absolute top-2 right-3 text-muted hover:text-fg" aria-label="Dismiss" onClick={() => setSeen(unseen.n)}>×</button>
          <div className="label mb-1.5">✦ Composio Agent needs your input</div>
          <div className="font-medium text-[14px] pr-4 line-clamp-3">{unseen.question}</div>
          <button className="btn btn-primary mt-3" onClick={() => { setOpen(true); setSeen(unseen.n); }}>Answer</button>
        </div>
      )}
      {unseen?.kind === "done" && (
        <button onClick={() => { setOpen(true); setSeen(unseen.n); }}
          className="fixed z-30 bottom-[72px] right-5 max-w-[340px] text-left bg-panel border border-line rounded-lg shadow-md px-3 py-2 text-[12.5px] text-muted hover:text-fg">
          <span className="text-[#22c55e]">✓</span> Done: <span className="text-fg">{unseen.headline}</span>
        </button>
      )}

      <button onClick={() => { setOpen((v) => !v); if (status) setSeen(status.n); }} className="fixed z-30 bottom-5 right-5 btn btn-primary shadow-lg !rounded-full !px-4 !py-2.5">
        {open ? "Minimize" : "✦ Ask Composio Agent"}
        {unseen?.kind === "waiting" && <span className="w-2 h-2 rounded-full bg-accent" />}
      </button>
    </>
  );
}

/** One fact per line: muted label on the left, value on the right. Falls back to splitting free text on ";". */
function GlanceList({ title, lines, fallback }: { title: string; lines?: GlanceLine[]; fallback: string }) {
  const rows = lines?.length ? lines : fallback.split(/;\s*/).filter(Boolean).map((v) => ({ label: "", value: v.trim() }));
  return (
    <div className="pt-3 border-t border-line">
      <div className="label mb-1.5">{title}</div>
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

/** "SEND_EMAIL" -> "Send email": tool ids read as plain actions. */
function actionName(tool: string) {
  const t = tool.replace(/_/g, " ").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** A small "Explain this" button that appears over text selected inside the guide (mouse, keyboard or right-click). */
function SelectionAsk({ containerRef, onAsk }: { containerRef: React.RefObject<HTMLDivElement | null>; onAsk: (text: string) => void }) {
  const [sel, setSel] = useState<{ text: string; x: number; y: number } | null>(null);
  useEffect(() => {
    const read = () => {
      const s = window.getSelection();
      const text = s?.toString().replace(/\s+/g, " ").trim() ?? "";
      const root = containerRef.current;
      if (!s || s.rangeCount === 0 || text.length < 2 || !root || !root.contains(s.anchorNode) || !root.contains(s.focusNode)) { setSel(null); return; }
      // Text typed into inputs isn't guide content.
      const el = s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement;
      if (el?.closest("input,textarea,[contenteditable]")) { setSel(null); return; }
      const r = s.getRangeAt(0).getBoundingClientRect();
      if (!r.width && !r.height) { setSel(null); return; }
      setSel({ text: text.slice(0, 600), x: Math.min(Math.max(r.left + r.width / 2, 90), window.innerWidth - 90), y: r.bottom + 8 });
    };
    const later = () => setTimeout(read, 0);
    const hide = () => setSel(null);
    document.addEventListener("mouseup", later);
    document.addEventListener("keyup", later);
    document.addEventListener("contextmenu", later);
    const scroller = containerRef.current;
    scroller?.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      document.removeEventListener("mouseup", later);
      document.removeEventListener("keyup", later);
      document.removeEventListener("contextmenu", later);
      scroller?.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [containerRef]);
  if (!sel) return null;
  return (
    <button
      // Keep the selection when the button is pressed.
      onMouseDown={(e) => e.preventDefault()}
      onMouseUp={(e) => e.stopPropagation()}
      onClick={() => { onAsk(sel.text); window.getSelection()?.removeAllRanges(); setSel(null); }}
      style={{ left: sel.x, top: sel.y }}
      className="fixed z-40 -translate-x-1/2 btn btn-primary shadow-lg !py-1 !px-2.5 text-[12.5px] whitespace-nowrap">
      ✦ Explain this
    </button>
  );
}
