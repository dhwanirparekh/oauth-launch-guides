"use client";
import type { Guide } from "./types";

const H = "olg.history.v1";
export type HistoryItem = { id: string; provider: string; product: string; difficulty: number; generatedAt: string; query: string };

export function saveLocal(g: Guide, query: string) {
  try {
    localStorage.setItem(`olg.guide.${g.id}`, JSON.stringify(g));
    const list = getHistory().filter((h) => h.id !== g.id);
    list.unshift({ id: g.id, provider: g.provider, product: g.product, difficulty: g.readiness.difficulty, generatedAt: g.generatedAt, query });
    localStorage.setItem(H, JSON.stringify(list.slice(0, 50)));
  } catch {}
}
export function getHistory(): HistoryItem[] {
  try { return JSON.parse(localStorage.getItem(H) || "[]"); } catch { return []; }
}
export function getLocal(id: string): Guide | null {
  try { const s = localStorage.getItem(`olg.guide.${id}`); return s ? JSON.parse(s) : null; } catch { return null; }
}

/** Every guide the user has opened in this browser, library or generated, with where they left off. */
const O = "olg.opened.v1";
export type OpenedItem = {
  id: string; provider: string; product: string; difficulty: number; source: string;
  href: string; intent: string; audience?: string; totalSteps: number; doneSteps?: number; lastActive: string;
};
export function recordOpened(item: Omit<OpenedItem, "lastActive">) {
  try {
    const list = getOpened().filter((o) => o.id !== item.id);
    list.unshift({ ...item, lastActive: new Date().toISOString() });
    localStorage.setItem(O, JSON.stringify(list.slice(0, 50)));
  } catch {}
}
export function getOpened(): OpenedItem[] {
  try { return JSON.parse(localStorage.getItem(O) || "[]"); } catch { return []; }
}
export function getProgress(id: string): string[] {
  try { return JSON.parse(localStorage.getItem(`olg.progress.${id}`) || "[]"); } catch { return []; }
}

/** Removes a guide from My guides, with its saved progress, setup values and choices in this browser.
 *  A generated guide's local copy goes too once no other setup uses it. Nothing outside this browser is touched. */
export function deleteOpened(id: string) {
  try {
    const left = getOpened().filter((o) => o.id !== id);
    localStorage.setItem(O, JSON.stringify(left));
    for (const k of ["olg.progress.", "olg.vars.v2.", "olg.ownApp.", "olg.authConfig."]) localStorage.removeItem(k + id);
    const guideId = id.split("@")[0];
    if (!left.some((o) => o.id.split("@")[0] === guideId)) {
      localStorage.setItem(H, JSON.stringify(getHistory().filter((h) => h.id !== guideId)));
      localStorage.removeItem(`olg.guide.${guideId}`);
      localStorage.removeItem(`olg.progress.${guideId}`);
    }
  } catch {}
}
