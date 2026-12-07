import { investigate } from "@/lib/agent";
import { ndjson } from "@/lib/ndjson";
import { saveGuide } from "@/lib/store";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const query = String(body.query ?? "").trim().slice(0, 200);
  if (!query) return Response.json({ error: "query required" }, { status: 400 });
  return ndjson(
    investigate({
      query,
      intent: body.intent ? String(body.intent).slice(0, 1000) : undefined,
      audience: body.audience ? String(body.audience).slice(0, 100) : undefined,
      profile: body.profile,
    }),
    async (ev) => {
      if (ev.type === "guide") await saveGuide(ev.guide).catch(() => {});
    },
  );
}
