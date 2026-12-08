import type { Capability } from "./types";

// Matches a plain-language use case ("read emails and draft replies") to a guide's capabilities.
// Shared by the scope list in the UI and Composio Agent's scope recommendation tool.
const STOP = new Set(["with", "from", "your", "user", "users", "the", "and", "only", "their", "into", "behalf", "own", "data"]);

export function intentHits(c: Capability, intent: string): { hits: number; need: number } {
  const i = intent.toLowerCase();
  const words = c.action.toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w));
  const stems = words.map((w) => w.replace(/(ing|es|s|e)$/, ""));
  return { hits: stems.filter((s) => s.length > 2 && i.includes(s)).length, need: Math.min(2, stems.length) };
}

/** Capabilities that match the use case: strong matches first; if none, the best partial matches. */
export function preselect(caps: Capability[], intent: string): string[] {
  if (!intent.trim()) return [];
  const scored = caps.map((c) => ({ c, ...intentHits(c, intent) }));
  const strong = scored.filter((x) => x.hits > 0 && x.hits >= x.need);
  if (strong.length) return strong.map((x) => x.c.id);
  const best = Math.max(0, ...scored.map((x) => x.hits));
  return best ? scored.filter((x) => x.hits === best).map((x) => x.c.id) : [];
}
