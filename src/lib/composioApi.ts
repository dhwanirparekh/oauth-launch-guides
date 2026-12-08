// Server-only: reads COMPOSIO_API_KEY. Never import from client components.
// Composio REST API (docs.composio.dev/reference). v3.1 is current; v3 is frozen but supported, so we fall back to it on 404.
export const COMPOSIO_API = process.env.COMPOSIO_API_BASE || "https://backend.composio.dev/api/v3.1";
const COMPOSIO_API_V3 = COMPOSIO_API.replace(/\/v3\.1\/?$/, "/v3");
export const NO_KEY = "COMPOSIO_API_KEY isn't set on the server, so live Composio data isn't available.";
export const composioEnabled = () => !!process.env.COMPOSIO_API_KEY;

export async function composioRequest(method: "GET" | "POST", path: string, body?: unknown): Promise<Record<string, unknown>> {
  const key = process.env.COMPOSIO_API_KEY;
  if (!key) throw new Error(NO_KEY);
  const call = (base: string) => fetch(`${base}${path}`, {
    method,
    headers: { "x-api-key": key, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  let res = await call(COMPOSIO_API);
  if (res.status === 404 && COMPOSIO_API_V3 !== COMPOSIO_API) res = await call(COMPOSIO_API_V3);
  if (!res.ok) {
    let detail = "";
    try { const j = await res.json(); detail = String(j?.error?.message ?? j?.message ?? ""); } catch {}
    throw new Error(`Composio API returned ${res.status} for ${path.split("?")[0]}${detail ? `: ${detail.slice(0, 200)}` : ""}`);
  }
  return res.json();
}
