import type { AgentEvent } from "./agent";

export async function* readEvents(res: Response): AsyncGenerator<AgentEvent> {
  if (!res.ok || !res.body) {
    let msg = `Request failed (${res.status})`;
    try { msg = (await res.json()).error ?? msg; } catch {}
    yield { type: "error", message: msg, recoverable: true };
    return;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line) {
        try { yield JSON.parse(line) as AgentEvent; } catch {}
      }
    }
  }
}
