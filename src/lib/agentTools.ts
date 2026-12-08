import type Anthropic from "@anthropic-ai/sdk";
import type { Guide } from "./types";
import { catalog } from "./catalog";
import { TOOLKITS } from "./guides/toolkits";
import { getLibraryGuide } from "./guides";
import { listGuides, loadGuide } from "./store";
import { preselect } from "./scopes";

/**
 * Tools Composio Agent can call besides web search and web fetch (which run on Anthropic's side).
 * These run in this app's server: Composio toolkit lookup, scope recommendation and saved-guide lookup.
 * None of them changes anything outside the app.
 */

const COMPOSIO_API = process.env.COMPOSIO_API_BASE || "https://backend.composio.dev/api/v3";
const slugOf = (s: string) => s.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\.(com|io|so|co|app|dev)(\/.*)?$/, "").replace(/[^a-z0-9]+/g, "");

export const TOOLKIT_LOOKUP = {
  name: "composio_toolkit_lookup",
  description:
    "Look up an app in Composio: whether Composio has a toolkit for it, which auth methods it supports (OAuth2, API key, Composio-managed auth), and which Composio tools (actions) exist. " +
    "Use it before mapping scopes, so permissions match the tools the developer's agent will actually call.",
  input_schema: { type: "object", properties: { app: { type: "string", description: "App name, slug or domain, e.g. 'gmail' or 'notion.so'." } }, required: ["app"] },
};

export const RECOMMEND_SCOPES = {
  name: "recommend_scopes",
  description:
    "Map what the developer's agent will do (plain language) to the guide's permissions: returns the matching capabilities with their exact scopes, sensitivity and review impact. " +
    "Use it for 'which scopes do I need' questions instead of guessing.",
  input_schema: { type: "object", properties: { actions: { type: "string", description: "What the agent will do, e.g. 'read emails and draft replies'." } }, required: ["actions"] },
};

export const FIND_SAVED_GUIDE = {
  name: "find_saved_guide",
  description:
    "Search guides saved earlier in this app (the 5 library guides and every generated one) by app name. Returns a summary of the best match, " +
    "so earlier research can be reused or compared instead of starting from scratch.",
  input_schema: { type: "object", properties: { app: { type: "string", description: "App name, e.g. 'Google Maps'." } }, required: ["app"] },
};

async function composioLive(slug: string): Promise<Record<string, unknown> | null> {
  const key = process.env.COMPOSIO_API_KEY;
  if (!key) return null;
  const get = async (path: string) => {
    const res = await fetch(`${COMPOSIO_API}${path}`, { headers: { "x-api-key": key }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Composio API ${res.status}`);
    return res.json();
  };
  try {
    const [toolkit, tools] = await Promise.all([
      get(`/toolkits/${encodeURIComponent(slug)}`),
      get(`/tools?toolkit_slug=${encodeURIComponent(slug)}&limit=200`).catch(() => null),
    ]);
    const items = (tools?.items ?? tools?.data ?? []) as { slug?: string; name?: string }[];
    return {
      source: "Composio API (live)",
      name: toolkit?.name, slug: toolkit?.slug ?? slug,
      authSchemes: toolkit?.auth_config_details?.map((a: { mode?: string; name?: string }) => a.mode ?? a.name) ?? toolkit?.auth_schemes,
      composioManagedAuth: toolkit?.composio_managed_auth_schemes,
      toolCount: toolkit?.meta?.tools_count ?? items.length,
      tools: items.map((t) => t.slug ?? t.name).filter(Boolean).slice(0, 200),
    };
  } catch (e) {
    return { source: "Composio API", error: (e as Error).message };
  }
}

export async function toolkitLookup(app: string): Promise<string> {
  const q = slugOf(app);
  const entry = catalog.find((a) => a.slug === q || slugOf(a.name) === q || slugOf(a.domain) === q);
  const slug = entry?.slug ?? q;
  const local = TOOLKITS[slug];
  const live = await composioLive(slug);
  const out = {
    app: entry?.name ?? app,
    slug,
    inCatalog: !!entry,
    authMethods: entry?.auth ?? null,
    builtIn: local
      ? { totalTools: local.total, docs: local.source, toolsByCapability: local.tools }
      : null,
    live,
    note: live && !("error" in live)
      ? "Live data from Composio's API."
      : `No live Composio API access${process.env.COMPOSIO_API_KEY ? " (the request failed)" : " (COMPOSIO_API_KEY isn't set)"}. ` +
        (local ? "Built-in toolkit data is shown." : `Read https://docs.composio.dev/toolkits/${slug} with web_fetch to check the toolkit.`),
  };
  return JSON.stringify(out);
}

export function recommendScopes(guide: Guide, actions: string): string {
  const ids = preselect(guide.capabilities, actions);
  const caps = guide.capabilities.filter((c) => ids.includes(c.id));
  if (!caps.length) return JSON.stringify({ matches: [], note: "No capability matched. Ask what the agent will do, or pick from the guide's capability list." });
  const worst = caps.some((c) => c.sensitivity === "restricted") ? "restricted" : caps.some((c) => c.sensitivity === "sensitive") ? "sensitive" : "basic";
  return JSON.stringify({
    matches: caps.map((c) => ({ action: c.action, scopes: c.scopes, sensitivity: c.sensitivity, approvalImpact: c.approvalImpact, composioTools: c.tools?.slice(0, 12) })),
    scopes: Array.from(new Set(caps.flatMap((c) => c.scopes))),
    strictestLevel: worst,
  });
}

export async function findSavedGuide(app: string): Promise<string> {
  const q = slugOf(app);
  const lib = getLibraryGuide(q);
  if (lib) return JSON.stringify(summary(lib, "library"));
  const saved = await listGuides();
  const hit = saved.find((g) => slugOf(g.product).includes(q) || slugOf(g.provider + g.product).includes(q) || q.includes(slugOf(g.product)));
  if (!hit) return JSON.stringify({ found: false, savedCount: saved.length });
  const g = await loadGuide(hit.id);
  return JSON.stringify(g ? summary(g, "saved") : { found: false });
}

function summary(g: Guide, kind: string) {
  return {
    found: true, kind, id: g.id, provider: g.provider, product: g.product, generatedAt: g.generatedAt,
    difficulty: g.readiness?.difficulty, summary: g.summary,
    scopes: g.capabilities.map((c) => ({ action: c.action, scopes: c.scopes, sensitivity: c.sensitivity })),
    steps: g.steps.map((s) => s.title),
    sources: g.evidence.slice(0, 8).map((e) => e.url),
  };
}

export type ToolContext = { guide?: Guide };

/** Runs one of the tools above; returns null for tool names it doesn't own. */
export async function runAppTool(tu: Anthropic.Beta.BetaToolUseBlock, ctx: ToolContext): Promise<string | null> {
  const input = (tu.input ?? {}) as Record<string, unknown>;
  const str = (k: string) => (typeof input[k] === "string" ? (input[k] as string).slice(0, 300) : "");
  if (tu.name === TOOLKIT_LOOKUP.name) return toolkitLookup(str("app"));
  if (tu.name === FIND_SAVED_GUIDE.name) return findSavedGuide(str("app"));
  if (tu.name === RECOMMEND_SCOPES.name) return ctx.guide ? recommendScopes(ctx.guide, str("actions")) : JSON.stringify({ error: "No guide loaded yet." });
  return null;
}
