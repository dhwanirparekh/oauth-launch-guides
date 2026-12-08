/** Fill {key} and {key|fallback} from values. Unknown keys without a fallback become <key>. */
export function fill(text: string, values: Record<string, string | undefined>): string {
  return text.replace(/\{([a-zA-Z]+)(?:\|([^}]*))?\}/g, (_, key: string, fallback?: string) => {
    const v = values[key];
    if (v !== undefined) return v;
    return fallback !== undefined ? fallback : `<${key.replace(/([A-Z])/g, "-$1").toLowerCase()}>`;
  });
}

/** A stable, valid Google Cloud project id suggestion (6–30 chars, lowercase, starts with a letter). */
export function suggestId(base: string, seed: string): string {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const slug = base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/^[^a-z]+/, "") || "agent";
  return `${slug.slice(0, 20)}-${(h % 9000) + 1000}`;
}

/** Replace internal step ids (e.g. "g3", "g3–g6") with the numbers the user sees ("step 2", "steps 2–5"). */
export function humanizeStepIds(text: string, steps?: { id: string; n: number }[]): string {
  if (!text || !steps?.length) return text;
  // Only ids shaped like "g3" or "s12"; never plain words such as "scopes".
  const ids = steps.filter((s) => /^[a-z]{1,3}\d{1,3}$/.test(s.id));
  const num = new Map(ids.map((s) => [s.id, s.n]));
  const idRe = ids.map((s) => s.id).sort((a, b) => b.length - a.length).join("|");
  if (!idRe) return text;
  const range = new RegExp(`\\b(?:[Ss]teps?\\s+)?(${idRe})\\s*(?:–|-|to)\\s*(${idRe})\\b`, "g");
  const single = new RegExp(`\\b(?:[Ss]tep\\s+)?(${idRe})\\b`, "g");
  return text
    .replace(range, (m, a: string, b: string) => {
      const x = num.get(a), y = num.get(b);
      return x && y ? `${m[0] === "S" ? "Steps" : "steps"} ${x}–${y}` : m;
    })
    .replace(single, (m, a: string) => {
      const x = num.get(a);
      return x ? `${m[0] === "S" ? "Step" : "step"} ${x}` : m;
    });
}
