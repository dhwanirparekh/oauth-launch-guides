import type { AgentEvent } from "./agent";

export function ndjson(gen: AsyncGenerator<AgentEvent>, onEvent?: (e: AgentEvent) => Promise<void> | void) {
  const enc = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      try {
        for await (const ev of gen) {
          if (onEvent) await onEvent(ev);
          controller.enqueue(enc.encode(JSON.stringify(ev) + "\n"));
        }
      } catch (err) {
        controller.enqueue(enc.encode(JSON.stringify({ type: "error", message: (err as Error).message, recoverable: true }) + "\n"));
      } finally {
        controller.close();
      }
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
