import type { Guide } from "../types";
import { gmail } from "./gmail";
import { slack } from "./slack";
import { notion } from "./notion";
import { canva } from "./canva";
import { instagram } from "./instagram";

export const libraryGuides: Record<string, Guide> = { gmail, slack, notion, canva, instagram };

export function getLibraryGuide(slug: string): Guide | undefined {
  return libraryGuides[slug];
}
