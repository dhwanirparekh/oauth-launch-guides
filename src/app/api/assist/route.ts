import { assist } from "@/lib/agent";
import { ndjson } from "@/lib/ndjson";
import { getLibraryGuide } from "@/lib/guides";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  // Library guides can be referenced by id instead of sending the whole guide.
  if (body && !body.guide && typeof body.guideId === "string") body.guide = getLibraryGuide(body.guideId);
  if (!body?.guide || !Array.isArray(body.messages)) return Response.json({ error: "guide and messages required" }, { status: 400 });
  const messages = body.messages
    .filter((m: { role: string; content: unknown }) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m: { role: "user" | "assistant"; content: string }) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  const c = body.context && typeof body.context === "object" ? body.context : {};
  const text = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : undefined);
  const context = {
    intent: text(c.intent, 600),
    audience: text(c.audience, 80),
    selectedScopes: Array.isArray(c.selectedScopes) ? c.selectedScopes.filter((x: unknown) => typeof x === "string").slice(0, 20) : undefined,
    section: text(c.section, 40),
    stepId: text(c.stepId, 40),
  };
  return ndjson(assist({ guide: body.guide, messages, profile: body.profile, progress: body.progress, context, mode: body.mode === "step" ? "step" : "chat" }));
}
