import type { AgentEvent, InvestigateInput } from "./agent";
import { normalizeGuide } from "./normalize";

// Local UI testing only (MOCK_AGENT=1). Produces a clearly labelled placeholder guide with no research.
export async function* mockInvestigation(input: InvestigateInput): AsyncGenerator<AgentEvent> {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  yield { type: "status", text: `Investigating ${input.query} (MOCK MODE: no real research)` };
  await wait(400);
  yield { type: "search", query: `${input.query} OAuth developer documentation` };
  await wait(400);
  yield { type: "sources", items: [{ url: "https://example.com/docs/oauth", title: "Example OAuth docs (mock)" }] };
  yield { type: "note", text: "Mock mode returns a placeholder so the UI can be tested without an API key." };
  await wait(300);
  const res = normalizeGuide(
    {
      provider: input.query,
      product: `${input.query} API (mock)`,
      integrationPath: "MOCK: not researched",
      oauthSupport: "unknown",
      summary: "This is a mock guide generated without research. Configure ANTHROPIC_API_KEY for real investigations.",
      readiness: { difficulty: 3, difficultyLabel: "Unknown (mock)", rationale: "Not researched.", time: { activeEffort: "Unknown", externalWait: "Unknown", confidence: "low" }, cost: "Unknown", prerequisites: [] },
      capabilities: [{ id: "read", action: "Read data", scopes: ["read"], sensitivity: "basic", approvalImpact: "Unknown" }],
      terminology: [{ concept: "scopes", providerTerm: "Scopes (mock)" }],
      steps: [{ id: "m1", stage: "register", title: "Create an OAuth app (mock step)", detail: "Placeholder.", requirement: "required", expected: "Placeholder.", owner: "developer" }],
      approvals: [], rejectionRisks: [], troubleshooting: [],
      handoff: { agent: ["Research"], developer: ["Sign in"] },
      openQuestions: ["Everything: this is a mock."],
      evidence: [{ id: "e1", url: "https://example.com/docs/oauth", publisher: "Mock", title: "Mock source", claim: "None", kind: "unverified" }],
    },
    input.query,
  );
  if (res.ok) yield { type: "guide", guide: res.guide };
  yield { type: "done" };
}
