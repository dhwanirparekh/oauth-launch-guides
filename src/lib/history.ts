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
