import { agentMode, MODEL } from "@/lib/agent";

export const dynamic = "force-dynamic";
export function GET() {
  return Response.json({ mode: agentMode(), model: MODEL });
}
