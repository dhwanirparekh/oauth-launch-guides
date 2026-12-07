import type { ConceptKey } from "./types";
import { libraryGuides } from "./guides";
import { findApp } from "./catalog";

// Terms for common apps a developer may have integrated before but that don't have a full guide here.
const EXTRA: Record<string, Partial<Record<ConceptKey, string>>> = {
  github: {
    app_registration: "OAuth App or GitHub App",
    credentials: "Client ID / Client secret",
    scopes: "Scopes (OAuth App) / Permissions (GitHub App)",
    redirect_uri: "Authorization callback URL",
    consent_screen: "Authorize application screen",
    authorization: "Authorize / Install (GitHub App)",
    tenant: "User or Organization",
    review: "None (Marketplace listing is optional)",
  },
  hubspot: {
    app_registration: "Public app (developer account)",
    scopes: "Required / optional scopes",
    redirect_uri: "Redirect URL",
    tenant: "HubSpot account (portal)",
    review: "App Marketplace certification (optional)",
  },
};

export function termFor(slug: string, concept: ConceptKey): string | undefined {
  const g = libraryGuides[slug];
  if (g) return g.terminology.find((t) => t.concept === concept)?.providerTerm;
  return EXTRA[slug]?.[concept];
}

export function appName(slug: string) {
  return findApp(slug)?.name ?? slug;
}
