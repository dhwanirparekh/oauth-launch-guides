import type { Guide } from "../types";
import { gmail } from "./gmail";
import { slack } from "./slack";
import { notion } from "./notion";
import { canva } from "./canva";
import { instagram } from "./instagram";

import { STEP_NOTES } from "./stepNotes";
import { STEP_ACTIONS } from "./stepActions";
import { withToolkit } from "./toolkits";
import { PREREQS } from "./prereqs";

const withNotes = (g: Guide): Guide => ({
  ...g,
  capabilities: withToolkit(g.id, g.capabilities),
  readiness: { ...g.readiness, prerequisites: PREREQS[g.id] ?? g.readiness.prerequisites },
  steps: g.steps.map((st) => ({ ...st, ...STEP_ACTIONS[g.id]?.[st.id], notes: st.notes ?? STEP_NOTES[g.id]?.[st.id] })),
});

export const libraryGuides: Record<string, Guide> = Object.fromEntries(
  [gmail, slack, notion, canva, instagram].map((g) => [g.id, withNotes(g)]),
);

export function getLibraryGuide(slug: string): Guide | undefined {
  return libraryGuides[slug];
}
