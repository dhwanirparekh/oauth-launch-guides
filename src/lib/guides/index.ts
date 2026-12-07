import type { Guide } from "../types";
import { gmail } from "./gmail";
import { slack } from "./slack";
import { notion } from "./notion";
import { canva } from "./canva";
import { instagram } from "./instagram";

import { STEP_NOTES } from "./stepNotes";

const withNotes = (g: Guide): Guide => ({ ...g, steps: g.steps.map((st) => ({ ...st, notes: st.notes ?? STEP_NOTES[g.id]?.[st.id] })) });

export const libraryGuides: Record<string, Guide> = Object.fromEntries(
  [gmail, slack, notion, canva, instagram].map((g) => [g.id, withNotes(g)]),
);

export function getLibraryGuide(slug: string): Guide | undefined {
  return libraryGuides[slug];
}
