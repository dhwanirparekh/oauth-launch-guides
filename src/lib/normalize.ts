import type { Guide } from "./types";
import { CONCEPTS } from "./types";

/** Agent evidence labels. Older guides used "unknown", which is now "unverified". */
function evidenceKind(v: unknown): "documented" | "reported" | "inferred" | "unverified" {
  if (v === "unknown") return "unverified";
  return v === "documented" || v === "reported" || v === "inferred" || v === "unverified" ? v : "inferred";
}

type AnyObj = Record<string, unknown>;
const arr = <T = AnyObj>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const str = (v: unknown, d = ""): string => (typeof v === "string" ? v : d);
const audienceGlance = (v: unknown) => {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const effortLines = lines(o.effortLines), waitLines = lines(o.waitLines);
  if (!effortLines || !waitLines) return undefined;
  return {
    difficulty: Math.min(5, Math.max(1, Math.round(Number(o.difficulty) || 2))) as 1 | 2 | 3 | 4 | 5,
    difficultyLabel: str(o.difficultyLabel, "Easier for this audience"), effortLines, waitLines,
  };
};
const audienceGlances = (v: unknown) => {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const testing = audienceGlance(o.testing), team = audienceGlance(o.team);
  return testing || team ? { testing, team } : undefined;
};
const lines = (v: unknown) => {
  if (!Array.isArray(v)) return undefined;
  const out = v
    .filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    .map((x) => ({ label: str(x.label).trim(), value: str(x.value).trim() }))
    .filter((x) => x.label && x.value);
  return out.length ? out : undefined;
};
const oneOf = <T extends string>(v: unknown, opts: readonly T[], d: T): T => (opts.includes(v as T) ? (v as T) : d);

export function slugId(name: string) {
  const base = name.toLowerCase().replace(/^https?:\/\//, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40) || "app";
  return `${base}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Validate and fill defaults on a model-produced guide. Returns an error string the model can act on. */
export function normalizeGuide(input: unknown, query: string): { ok: true; guide: Guide } | { ok: false; error: string } {
  if (!input || typeof input !== "object") return { ok: false, error: "input must be an object" };
  const g = input as AnyObj;
  const r = (g.readiness ?? {}) as AnyObj;
  const t = (r.time ?? {}) as AnyObj;
  const missing = ["provider", "summary", "integrationPath"].filter((k) => !str(g[k]));
  if (!r.rationale) missing.push("readiness.rationale");
  if (!arr(g.steps).length && g.oauthSupport !== "unsupported") missing.push("steps");
  if (!arr(g.evidence).length) missing.push("evidence");
  if (missing.length) return { ok: false, error: `missing or empty: ${missing.join(", ")}` };

  const now = new Date().toISOString();
  const evidence = arr(g.evidence).map((e, i) => ({
    id: str(e.id, `e${i + 1}`),
    url: str(e.url),
    publisher: str(e.publisher, "Unknown"),
    title: str(e.title, str(e.url)),
    retrieved: now.slice(0, 10),
    claim: str(e.claim),
    kind: evidenceKind(e.kind),
  })).filter((e) => /^https?:\/\//.test(e.url));
  const evIds = new Set(evidence.map((e) => e.id));
  const refs = (v: unknown) => arr<string>(v).filter((x) => typeof x === "string" && evIds.has(x));
  const stages = ["prepare", "register", "configure", "authorize", "test", "launch"] as const;
  const reqs = ["required", "conditional", "optional"] as const;

  const guide: Guide = {
    id: slugId(str(g.provider, query)),
    version: 1,
    source: "agent",
    generatedAt: now,
    lastResearched: now.slice(0, 10),
    provider: str(g.provider),
    product: str(g.product, str(g.provider)),
    website: str(g.website) || undefined,
    integrationPath: str(g.integrationPath),
    oauthSupport: oneOf(g.oauthSupport, ["supported", "partial", "unsupported", "unknown"] as const, "unknown"),
    oauthSupportNote: str(g.oauthSupportNote) || undefined,
    assumptions: arr<string>(g.assumptions).filter((x) => typeof x === "string"),
    summary: str(g.summary),
    readiness: {
      difficulty: Math.min(5, Math.max(1, Math.round(Number(r.difficulty) || 3))) as Guide["readiness"]["difficulty"],
      difficultyLabel: str(r.difficultyLabel, "Unrated"),
      byAudience: audienceGlances(r.byAudience),
      rationale: str(r.rationale),
      time: {
        activeEffort: str(t.activeEffort, "Unknown"),
        externalWait: str(t.externalWait, "Unknown"),
        unexpectedDelays: str(t.unexpectedDelays) || undefined,
        confidence: oneOf(t.confidence, ["high", "medium", "low"] as const, "low"),
        note: str(t.note) || undefined,
        effortLines: lines(t.effortLines),
        waitLines: lines(t.waitLines),
      },
      cost: str(r.cost, "Unknown"),
      prerequisites: arr(r.prerequisites).map((p) => ({
        item: str(p.item), why: str(p.why), requirement: oneOf(p.requirement, reqs, "required"),
        condition: str(p.condition) || undefined, evidence: refs(p.evidence),
        when: p.when && typeof p.when === "object" ? (() => {
          const w = p.when as Record<string, unknown>;
          const ask = w.ask as Record<string, unknown> | undefined;
          return {
            external: w.external === true || undefined, internal: w.internal === true || undefined,
            scopes: arr<string>(w.scopes).filter((x): x is "sensitive" | "restricted" => x === "sensitive" || x === "restricted"),
            ask: ask && str(ask.question) ? { key: `q_${str(ask.key).replace(/^q_/, "").replace(/[^a-zA-Z0-9]/g, "") || "x"}`, question: str(ask.question) } : undefined,
          };
        })() : undefined,
      })),
      irreversibleChoices: arr<string>(r.irreversibleChoices).filter((x) => typeof x === "string"),
      blockingDependencies: arr<string>(r.blockingDependencies).filter((x) => typeof x === "string"),
    },
    capabilities: arr(g.capabilities).map((c, i) => ({
      id: str(c.id, `cap${i + 1}`), action: str(c.action), scopes: arr<string>(c.scopes).map(String),
      sensitivity: oneOf(c.sensitivity, ["basic", "sensitive", "restricted"] as const, "basic"),
      approvalImpact: str(c.approvalImpact), evidence: refs(c.evidence),
    })),
    scopesNote: str(g.scopesNote) || undefined,
    terminology: arr(g.terminology)
      .filter((x) => typeof x.concept === "string" && x.concept in CONCEPTS)
      .map((x) => ({ concept: x.concept as keyof typeof CONCEPTS, providerTerm: str(x.providerTerm), note: str(x.note) || undefined })),
    steps: arr(g.steps).map((s, i) => ({
      id: str(s.id, `s${i + 1}`), stage: oneOf(s.stage, stages, "configure"), title: str(s.title), detail: str(s.detail),
      url: /^https?:\/\//.test(str(s.url)) ? str(s.url) : undefined,
      uiLabels: arr<string>(s.uiLabels).map(String), dependsOn: arr<string>(s.dependsOn).map(String),
      requirement: oneOf(s.requirement, reqs, "required"), condition: str(s.condition) || undefined,
      expected: str(s.expected), owner: oneOf(s.owner, ["agent", "developer", "agent+developer"] as const, "developer"),
      agentCan: str(s.agentCan) || undefined, actionLabel: str(s.actionLabel) || undefined,
      substeps: arr<string>(s.substeps).map(String).filter(Boolean).slice(0, 8),
      form: arr<Record<string, unknown>>(s.form).filter((r) => r && str(r.label) && str(r.value)).slice(0, 12)
        .map((r) => ({ label: str(r.label), value: str(r.value), pick: r.pick === true })),
      agentCommands: arr<string>(s.agentCommands).map(String).filter(Boolean).slice(0, 4),
      agentNeeds: str(s.agentNeeds) || undefined, manualReason: str(s.manualReason) || undefined, beginnerTip: str(s.beginnerTip) || undefined,
      irreversible: str(s.irreversible) || undefined, evidence: refs(s.evidence),
      notes: arr<Record<string, unknown>>(s.notes)
        .filter((n) => n && typeof n === "object" && typeof n.text === "string" && n.text.trim())
        .map((n) => ({ kind: oneOf(n.kind, ["prereq", "wait", "blocker", "watch"] as const, "watch"), text: str(n.text).slice(0, 300), externalOnly: n.externalOnly === true }))
        .slice(0, 5),
    })),
    approvals: arr(g.approvals).map((a) => ({
      name: str(a.name), appliesWhen: str(a.appliesWhen), required: Boolean(a.required),
      artifacts: arr<string>(a.artifacts).map(String), estimate: str(a.estimate, "Unknown"),
      cost: str(a.cost) || undefined, blockers: arr<string>(a.blockers).map(String), evidence: refs(a.evidence),
    })),
    rejectionRisks: arr(g.rejectionRisks).map((x) => ({
      reason: str(x.reason), prevention: str(x.prevention), appliesTo: str(x.appliesTo) || undefined,
      kind: evidenceKind(x.kind), evidence: refs(x.evidence),
    })),
    troubleshooting: arr(g.troubleshooting).map((x) => ({
      stage: oneOf(x.stage, stages, "authorize"), symptom: str(x.symptom), likelyCause: str(x.likelyCause),
      causeConfidence: oneOf(x.causeConfidence, ["confirmed", "likely", "possible"] as const, "possible"),
      recovery: str(x.recovery), escalation: str(x.escalation) || undefined, evidence: refs(x.evidence),
    })),
    alternatives: arr(g.alternatives).map((x) => ({ name: str(x.name), summary: str(x.summary), limitations: str(x.limitations), when: str(x.when), url: /^https:\/\//.test(str(x.url)) ? str(x.url) : undefined })),
    handoff: {
      agent: arr<string>((g.handoff as AnyObj | undefined)?.agent).map(String),
      developer: arr<string>((g.handoff as AnyObj | undefined)?.developer).map(String),
    },
    openQuestions: arr<string>(g.openQuestions).map(String),
    evidence,
  };
  return { ok: true, guide };
}
