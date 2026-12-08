import { composioEnabled, composioRequest } from "@/lib/composioApi";
import { COMPOSIO_CALLBACK } from "@/lib/composioShared";

export const dynamic = "force-dynamic";

/** Whether this server can create auth configs (COMPOSIO_API_KEY is set). Never returns the key. */
export function GET() {
  return Response.json({ enabled: composioEnabled(), redirectUri: COMPOSIO_CALLBACK });
}

/**
 * Creates a custom OAuth2 auth config in the developer's Composio project.
 * Only runs when the developer pressed Confirm in the UI (confirm: true), and only from this app's own pages.
 * The client secret is passed straight to Composio and never logged, stored or echoed back.
 */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return Response.json({ error: "Requests must come from this app." }, { status: 403 });
  if (!composioEnabled()) return Response.json({ error: "Add COMPOSIO_API_KEY to .env.local and restart the server to create auth configs from here." }, { status: 400 });

  const b = await req.json().catch(() => null) as Record<string, unknown> | null;
  const str = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  const toolkit = str(b?.toolkit, 60).toLowerCase();
  const clientId = str(b?.clientId, 500);
  const clientSecret = str(b?.clientSecret, 500);
  const name = str(b?.name, 80);
  const scopes = Array.isArray(b?.scopes) ? (b!.scopes as unknown[]).filter((x): x is string => typeof x === "string" && x.length < 300).slice(0, 60) : [];
  if (b?.confirm !== true) return Response.json({ error: "Confirm before creating." }, { status: 400 });
  if (!/^[a-z0-9_]+$/.test(toolkit)) return Response.json({ error: "Enter the Composio toolkit slug, e.g. gmail." }, { status: 400 });
  if (!clientId || !clientSecret) return Response.json({ error: "Client ID and client secret are both required." }, { status: 400 });

  const credentials: Record<string, string> = { client_id: clientId, client_secret: clientSecret, oauth_redirect_uri: COMPOSIO_CALLBACK };
  if (scopes.length) credentials.scopes = scopes.join(",");
  try {
    const r = await composioRequest("POST", "/auth_configs", {
      toolkit: { slug: toolkit },
      auth_config: { type: "use_custom_auth", authScheme: "OAUTH2", ...(name ? { name } : {}), credentials },
    });
    const ac = (r.auth_config ?? {}) as Record<string, unknown>;
    return Response.json({ id: ac.id, authScheme: ac.auth_scheme, toolkit: (r.toolkit as { slug?: string } | undefined)?.slug ?? toolkit, redirectUri: COMPOSIO_CALLBACK });
  } catch (e) {
    const msg = (e as Error).message.split(clientSecret).join("[secret]");
    return Response.json({ error: msg }, { status: 502 });
  }
}
