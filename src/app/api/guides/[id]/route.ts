import { loadGuide } from "@/lib/store";

export async function GET(_req: Request, ctx: RouteContext<"/api/guides/[id]">) {
  const { id } = await ctx.params;
  const g = await loadGuide(id);
  return g ? Response.json(g) : Response.json({ error: "not found" }, { status: 404 });
}
