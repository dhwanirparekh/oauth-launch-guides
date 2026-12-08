import LZString from "lz-string";
import type { Guide } from "./types";

export const encodeGuide = (g: Guide) => LZString.compressToEncodedURIComponent(JSON.stringify(g));
export function decodeGuide(s: string): Guide | null {
  try {
    const json = LZString.decompressFromEncodedURIComponent(s);
    return json ? (JSON.parse(json) as Guide) : null;
  } catch {
    return null;
  }
}

export function guideToMarkdown(g: Guide): string {
  const L: string[] = [];
  L.push(`# ${g.provider}: ${g.product} OAuth setup guide`, "");
  L.push(`Researched ${g.lastResearched} · ${g.source === "library" ? "Library guide" : "Agent-generated"} · Path: ${g.integrationPath}`, "");
  L.push(g.summary, "");
  const r = g.readiness;
  L.push(`## Readiness`, `- Difficulty: ${r.difficulty}/5 (${r.difficultyLabel}). ${r.rationale}`);
  L.push(`- Active effort: ${r.time.activeEffort}`, `- External wait: ${r.time.externalWait}`);
  if (r.time.unexpectedDelays) L.push(`- Reported delays: ${r.time.unexpectedDelays}`);
  L.push(`- Cost: ${r.cost}`, "");
  if (r.prerequisites.length) { L.push(`## Prerequisites`); r.prerequisites.forEach((p) => L.push(`- [${p.requirement}] ${p.item}: ${p.why}${p.condition ? ` (if ${p.condition})` : ""}`)); L.push(""); }
  if (r.irreversibleChoices.length) { L.push(`## Irreversible choices`); r.irreversibleChoices.forEach((x) => L.push(`- ${x}`)); L.push(""); }
  L.push(`## Steps`);
  g.steps.forEach((s, i) => {
    L.push(`${i + 1}. **${s.title}** (${s.requirement}, ${s.owner})${s.url ? ` ${s.url.replace("?project={projectId|}", "")}` : ""}`);
    L.push(`   ${s.detail}`);
    L.push(`   Expected: ${s.expected}`);
    if (s.irreversible) L.push(`   ⚠ ${s.irreversible}`);
  });
  L.push("");
  if (g.capabilities.length) { L.push(`## Scopes by capability`); g.capabilities.forEach((c) => L.push(`- ${c.action}: ${c.scopes.join(", ")} (${c.sensitivity}). ${c.approvalImpact}`)); L.push(""); }
  if (g.approvals.length) { L.push(`## Approvals`); g.approvals.forEach((a) => L.push(`- **${a.name}** (${a.required ? "required" : "optional"}) when ${a.appliesWhen}. Estimate: ${a.estimate}. Needs: ${a.artifacts.join(", ")}`)); L.push(""); }
  if (g.rejectionRisks.length) { L.push(`## Avoiding rejection`); g.rejectionRisks.forEach((x) => L.push(`- ${x.reason}: ${x.prevention} [${x.kind}]`)); L.push(""); }
  if (g.troubleshooting.length) { L.push(`## Troubleshooting`); g.troubleshooting.forEach((t) => L.push(`- [${t.stage}] ${t.symptom}: ${t.likelyCause} (${t.causeConfidence}). Fix: ${t.recovery}`)); L.push(""); }
  L.push(`## What the agent does vs. you`, `Agent: ${g.handoff.agent.join("; ")}`, `You: ${g.handoff.developer.join("; ")}`, "");
  if (g.openQuestions.length) { L.push(`## Open questions`); g.openQuestions.forEach((q) => L.push(`- ${q}`)); L.push(""); }
  L.push(`## Sources`);
  g.evidence.forEach((e) => L.push(`- [${e.kind}] ${e.title} (${e.publisher}, retrieved ${e.retrieved}): ${e.url}. ${e.claim}`));
  return L.join("\n");
}
