import { assist } from "@/lib/agent";
import { ndjson } from "@/lib/ndjson";

export const maxDuration = 120;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body?.guide || !Array.isArray(body.messages)) return Response.json({ error: "guide and messages required" }, { status: 400 });
  const messages = body.messages
    .filter((m: { role: string; content: unknown }) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m: { role: "user" | "assistant"; content: string }) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  return ndjson(assist({ guide: body.guide, messages, profile: body.profile, progress: body.progress }));
}
