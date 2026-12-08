import { interpretAnswer } from "@/lib/agent";

export const dynamic = "force-dynamic";

/** Reads a chat reply to one form question with Claude, so "same" or "use my support email" work. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const s = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");
  if (!b || !s(b.key, 60) || !s(b.answer, 1)) return Response.json({ error: "key and answer required" }, { status: 400 });
  const known = b.known && typeof b.known === "object"
    ? Object.fromEntries(Object.entries(b.known as Record<string, unknown>).filter(([, v]) => typeof v === "string").slice(0, 30).map(([k, v]) => [k.slice(0, 60), (v as string).slice(0, 200)]))
    : {};
  try {
    return Response.json(await interpretAnswer({ label: s(b.label, 120), question: s(b.question, 400), key: s(b.key, 60), answer: s(b.answer, 500), known }));
  } catch {
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}
