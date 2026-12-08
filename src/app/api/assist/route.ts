import { assist } from "@/lib/agent";
import { ndjson } from "@/lib/ndjson";
import { getLibraryGuide } from "@/lib/guides";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

const MEDIA = /^(image\/(png|jpeg|webp|gif)|application\/pdf)$/;
const MAX_B64 = 7_000_000; // about 5 MB of file

/** Accepts one screenshot or PDF on a user message; anything else is dropped. */
function cleanAttachment(role: string, a: unknown): { mediaType: string; data: string } | undefined {
  if (role !== "user" || !a || typeof a !== "object") return undefined;
  const { mediaType, data } = a as { mediaType?: unknown; data?: unknown };
  if (typeof mediaType !== "string" || !MEDIA.test(mediaType)) return undefined;
  if (typeof data !== "string" || !data || data.length > MAX_B64 || !/^[A-Za-z0-9+/=]+$/.test(data)) return undefined;
  return { mediaType, data };
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  // Library guides can be referenced by id instead of sending the whole guide.
  if (body && !body.guide && typeof body.guideId === "string") body.guide = getLibraryGuide(body.guideId);
  if (!body?.guide || !Array.isArray(body.messages)) return Response.json({ error: "guide and messages required" }, { status: 400 });
  const messages = body.messages
    .filter((m: { role: string; content: unknown }) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m: { role: "user" | "assistant"; content: string; attachment?: unknown }) => ({ role: m.role, content: m.content.slice(0, 4000), attachment: cleanAttachment(m.role, m.attachment) }));
  const c = body.context && typeof body.context === "object" ? body.context : {};
  const text = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : undefined);
  const context = {
    intent: text(c.intent, 600),
    audience: text(c.audience, 80),
    selectedScopes: Array.isArray(c.selectedScopes) ? c.selectedScopes.filter((x: unknown) => typeof x === "string").slice(0, 20) : undefined,
    section: text(c.section, 40),
    stepId: text(c.stepId, 40),
    steps: Array.isArray(c.steps)
      ? c.steps.slice(0, 40).filter((x: { id?: unknown; n?: unknown; title?: unknown }) => typeof x?.id === "string" && typeof x?.n === "number" && typeof x?.title === "string")
          .map((x: { id: string; n: number; title: string }) => ({ id: x.id.slice(0, 20), n: x.n, title: x.title.slice(0, 120) }))
      : undefined,
    facts: c.facts && typeof c.facts === "object"
      ? Object.fromEntries(Object.entries(c.facts as Record<string, unknown>).slice(0, 10).filter(([, v]) => typeof v === "string").map(([k, v]) => [k.slice(0, 40), (v as string).slice(0, 120)]))
      : undefined,
  };
  return ndjson(assist({ guide: body.guide, messages, profile: body.profile, progress: body.progress, context, mode: body.mode === "step" ? "step" : "chat" }));
}
