import { promises as fs } from "fs";
import path from "path";
import type { Guide } from "./types";

// Simple file-backed guide store. On serverless hosts this directory is ephemeral,
// which is why a generated guide's share link also carries the guide after the # (see LocalGuide).
const DIR = process.env.GUIDE_STORE_DIR || (process.env.VERCEL ? "/tmp/guides" : path.join(process.cwd(), ".data", "guides"));

const safe = (id: string) => /^[a-z0-9-]{6,80}$/.test(id);

export async function saveGuide(guide: Guide) {
  if (!safe(guide.id)) throw new Error("bad id");
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(path.join(DIR, `${guide.id}.json`), JSON.stringify(guide));
}

export async function loadGuide(id: string): Promise<Guide | null> {
  if (!safe(id)) return null;
  try {
    return JSON.parse(await fs.readFile(path.join(DIR, `${id}.json`), "utf8")) as Guide;
  } catch {
    return null;
  }
}

/** Saved guides, newest first, as short summaries the agent can search. */
export async function listGuides(): Promise<{ id: string; provider: string; product: string; generatedAt: string; difficulty: number }[]> {
  try {
    const files = (await fs.readdir(DIR)).filter((f) => f.endsWith(".json")).slice(0, 500);
    const out = [];
    for (const f of files) {
      try {
        const g = JSON.parse(await fs.readFile(path.join(DIR, f), "utf8")) as Guide;
        out.push({ id: g.id, provider: g.provider, product: g.product, generatedAt: g.generatedAt, difficulty: g.readiness?.difficulty });
      } catch {}
    }
    return out.sort((a, b) => (b.generatedAt ?? "").localeCompare(a.generatedAt ?? ""));
  } catch {
    return [];
  }
}
