import type Anthropic from "@anthropic-ai/sdk";
import type { Guide } from "./types";
import { catalog } from "./catalog";
import { TOOLKITS } from "./guides/toolkits";
import { getLibraryGuide } from "./guides";
import { listGuides, loadGuide } from "./store";
import { preselect } from "./scopes";

/**
 * Tools Composio Agent can call besides web search and web fetch (which run on Anthropic's side).
 * These run in this app's server: Composio metadata (toolkits, auth configs, connected accounts; read-only, via
 * COMPOSIO_API_KEY with a built-in snapshot as fallback), scope recommendation and saved-guide lookup.
 * None of them changes anything outside the app, and none returns credentials.
 */

// Composio REST API (docs.composio.dev/reference). v3.1 is current; v3 is frozen but supported, so we fall back to it on 404.
const COMPOSIO_API = process.env.COMPOSIO_API_BASE || "https://backend.composio.dev/api/v3.1";
const COMPOSIO_API_V3 = COMPOSIO_API.replace(/\/v3\.1\/?$/, "/v3");
const slugOf = (s: string) => s.toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\.(com|io|so|co|app|dev)(\/.*)?$/, "").replace(/[^a-z0-9]+/g, "");
const appInput = { type: "object", properties: { app: { type: "string", description: "App name, slug or domain, e.g. 'notion' or 'notion.so'." } }, required: ["app"] };

export const TOOLKIT_LOOKUP = {
  name: "composio_toolkit_lookup",
  description:
    "Look up an app in Composio's toolkit catalog BEFORE searching the web. Returns every matching toolkit (e.g. both 'notion' and a Notion MCP toolkit), " +
    "each with its type (api or mcp), auth schemes, which schemes Composio manages, the fields an auth config needs, available scopes, docs links, and its tools with the scopes each tool needs. " +
    "Use this as ground truth for what Composio supports, then use the web for the provider's own setup and approval process.",
  input_schema: appInput,
};

export const AUTH_CONFIG_LOOKUP = {
  name: "composio_auth_configs",
  description:
    "List the developer's existing Composio auth configs for an app (read-only): id, name, auth scheme, whether Composio manages it, status and connection count. " +
    "Use it to tell whether they already set up auth for this app, or still need to create an auth config.",
  input_schema: appInput,
};

export const CONNECTED_ACCOUNTS_LOOKUP = {
  name: "composio_connected_accounts",
  description:
    "List the developer's Composio connected accounts for an app (read-only): status (ACTIVE, INITIATED, FAILED, EXPIRED...), which auth config, user id and dates. " +
    "Use it to check whether a test user actually connected, or why a connection failed.",
  input_schema: appInput,
};

const NO_KEY = "COMPOSIO_API_KEY isn't set on the server, so live Composio data isn't available.";

async function composioGet(path: string): Promise<Record<string, unknown>> {
  const key = process.env.COMPOSIO_API_KEY;
  if (!key) throw new Error(NO_KEY);
  const call = (base: string) => fetch(`${base}${path}`, { headers: { "x-api-key": key }, signal: AbortSignal.timeout(10000) });
  let res = await call(COMPOSIO_API);
  if (res.status === 404 && COMPOSIO_API_V3 !== COMPOSIO_API) res = await call(COMPOSIO_API_V3);
  if (!res.ok) throw new Error(`Composio API returned ${res.status} for ${path.split("?")[0]}`);
  return res.json();
}

type Obj = Record<string, unknown>;
const items = (r: Obj | null) => ((r?.items ?? r?.data ?? []) as Obj[]);
const o = (v: unknown) => (v && typeof v === "object" ? (v as Obj) : {});
const list = (v: unknown, n = 40) => (Array.isArray(v) ? v.slice(0, n) : undefined);

/** Finds every Composio toolkit matching the app (API and MCP variants) and reads each one's auth details and tools. */
async function composioToolkits(app: string, slugGuess: string) {
  const search = await composioGet(`/toolkits?search=${encodeURIComponent(app)}&limit=10`);
  let found = items(search);
  if (!found.some((t) => t.slug === slugGuess)) {
    const exact = await composioGet(`/toolkits/${encodeURIComponent(slugGuess)}`).catch(() => null);
    if (exact?.slug) found = [exact, ...found];
  }
  const q = slugOf(app);
  const ranked = found
    .filter((t) => !t.deprecated)
    .sort((a, b) => Number(slugOf(String(b.slug)).includes(q) || slugOf(String(b.name)).includes(q)) - Number(slugOf(String(a.slug)).includes(q) || slugOf(String(a.name)).includes(q)))
    .slice(0, 4);
  return Promise.all(ranked.map(async (t) => {
    const slug = String(t.slug);
    const [detail, tools] = await Promise.all([
      composioGet(`/toolkits/${encodeURIComponent(slug)}`).catch(() => t),
      composioGet(`/tools?toolkit_slug=${encodeURIComponent(slug)}&limit=300`).catch(() => null),
    ]);
    const meta = o(detail.meta);
    return {
      slug, name: detail.name, toolkitType: detail.toolkit_type ?? t.toolkit_type, noAuth: detail.no_auth ?? t.no_auth,
      description: meta.description, toolsCount: meta.tools_count, triggersCount: meta.triggers_count,
      authSchemes: t.auth_schemes ?? (Array.isArray(detail.auth_config_details) ? (detail.auth_config_details as Obj[]).map((a) => a.mode) : undefined),
      composioManagedSchemes: detail.composio_managed_auth_schemes ?? t.composio_managed_auth_schemes,
      authConfigDetails: Array.isArray(detail.auth_config_details) ? (detail.auth_config_details as Obj[]).map((a) => {
        const f = o(a.fields);
        const names = (x: unknown) => (Array.isArray(x) ? (x as Obj[]).map((y) => y.name ?? y.displayName).filter(Boolean) : undefined);
        return {
          mode: a.mode, name: a.name,
          authConfigFields: { required: names(o(f.auth_config_creation).required), optional: names(o(f.auth_config_creation).optional) },
          connectionFields: { required: names(o(f.connected_account_initiation).required) },
          requiredScopes: list(a.required_scopes), availableScopes: list(a.all_scopes, 60),
        };
      }) : undefined,
      composioManagedAuth: Array.isArray(detail.composio_managed_auth) ? (detail.composio_managed_auth as Obj[]).map((m) => ({ mode: m.mode, isDefault: m.is_default, scopes: list(o(m.scopes).available, 60) })) : undefined,
      authGuideUrl: detail.auth_guide_url ?? t.auth_guide_url, docsUrl: detail.docs_url, appUrl: meta.app_url,
      tools: tools ? items(tools).slice(0, 300).map((x) => ({ slug: x.slug, scopes: list(x.scopes, 8) })) : undefined,
    };
  }));
}

export async function toolkitLookup(app: string): Promise<string> {
  const q = slugOf(app);
  const entry = catalog.find((a) => a.slug === q || slugOf(a.name) === q || slugOf(a.domain) === q);
  const slug = entry?.slug ?? q;
  const local = TOOLKITS[slug];
  let live: unknown = null, liveError: string | null = null;
  try { live = await composioToolkits(entry?.name ?? app, slug); } catch (e) { liveError = (e as Error).message; }
  const builtIn = {
    inAppCatalog: !!entry,
    authMethods: entry?.auth ?? null,
    tools: local ? { totalTools: local.total, docs: local.source, toolsByCapability: local.tools } : null,
  };
  return JSON.stringify(live
    ? { app: entry?.name ?? app, source: "Composio API (live)", toolkits: live }
    : {
        app: entry?.name ?? app, slug, source: "Built-in snapshot (may be stale)", builtIn,
        note: `${liveError ?? ""} ` + (local ? "Showing the built-in snapshot." : `No built-in data either. Read https://docs.composio.dev/toolkits/${slug} with web_fetch, and check for an MCP variant.`),
      });
}

/** Read-only: the developer's auth configs for an app. Credentials are never returned. */
export async function authConfigLookup(app: string): Promise<string> {
  const slug = catalog.find((a) => a.slug === slugOf(app) || slugOf(a.name) === slugOf(app))?.slug ?? slugOf(app);
  try {
    const r = await composioGet(`/auth_configs?toolkit_slug=${encodeURIComponent(slug)}&limit=50`);
    const configs = items(r).map((c) => ({
      id: c.id, name: c.name, authScheme: c.auth_scheme, composioManaged: c.is_composio_managed, status: c.status,
      connections: c.no_of_connections, toolkit: o(c.toolkit).slug, createdAt: c.created_at,
    }));
    return JSON.stringify({ toolkit: slug, count: configs.length, authConfigs: configs, note: configs.length ? undefined : "No auth config for this app yet." });
  } catch (e) {
    return JSON.stringify({ toolkit: slug, error: (e as Error).message });
  }
}

/** Read-only: the developer's connected accounts for an app. Tokens and connection data are never returned. */
export async function connectedAccountsLookup(app: string): Promise<string> {
  const slug = catalog.find((a) => a.slug === slugOf(app) || slugOf(a.name) === slugOf(app))?.slug ?? slugOf(app);
  try {
    const r = await composioGet(`/connected_accounts?toolkit_slugs=${encodeURIComponent(slug)}&limit=50`);
    const accounts = items(r).map((a) => ({
      id: a.id, status: a.status, statusReason: a.status_reason, userId: a.user_id,
      authConfig: o(a.auth_config).id, authScheme: o(a.auth_config).auth_scheme, composioManaged: o(a.auth_config).is_composio_managed,
      createdAt: a.created_at, updatedAt: a.updated_at,
    }));
    const byStatus = accounts.reduce<Record<string, number>>((m, a) => { const k = String(a.status); m[k] = (m[k] ?? 0) + 1; return m; }, {});
    return JSON.stringify({ toolkit: slug, count: accounts.length, byStatus, accounts: accounts.slice(0, 20) });
  } catch (e) {
    return JSON.stringify({ toolkit: slug, error: (e as Error).message });
  }
}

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
  if (tu.name === AUTH_CONFIG_LOOKUP.name) return authConfigLookup(str("app"));
  if (tu.name === CONNECTED_ACCOUNTS_LOOKUP.name) return connectedAccountsLookup(str("app"));
  if (tu.name === RECOMMEND_SCOPES.name) return ctx.guide ? recommendScopes(ctx.guide, str("actions")) : JSON.stringify({ error: "No guide loaded yet." });
  return null;
}
