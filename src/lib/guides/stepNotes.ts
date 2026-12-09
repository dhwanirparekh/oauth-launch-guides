import type { StepNote } from "../types";

// Readiness facts for the library guides, attached to the step where the developer needs them
// (instead of one big readiness page). externalOnly notes are hidden when only you or your team connect.
const p = (text: string, externalOnly = false): StepNote => ({ kind: "prereq", text, externalOnly });
const w = (text: string, externalOnly = false): StepNote => ({ kind: "wait", text, externalOnly });
const b = (text: string, externalOnly = false): StepNote => ({ kind: "blocker", text, externalOnly });
const r = (text: string, externalOnly = false): StepNote => ({ kind: "watch", text, externalOnly });

export const STEP_NOTES: Record<string, Record<string, StepNote[]>> = {
  gmail: {
    g11: [
      p("A public homepage and privacy policy on a domain you own.", true),
      r("The homepage can't be a redirect, a short link or behind a login, and the privacy policy link must match the consent screen's.", true),
    ],
    g5: [r("Asking for broader scopes than your feature needs is a top rejection reason.", true)],
    g6: [r("'Use this client for an AI-powered agent' is a self-declaration: it grants no extra scopes and the client still needs consent and verification. Google's Workspace MCP endpoints only accept clients marked this way. If your product also has normal Google sign-in, give that its own client.")],
    g7: [r("Unverified apps are capped at 100 users over the project's lifetime, and the cap can't be reset. Don't use it up on broad beta testing.")],
    g8: [b("Brand verification needs your domain verified in Google Search Console first.", true), w("Brand verification: ~2–3 business days.", true)],
    g9: [
      w("Sensitive scopes ~10 business days; restricted scopes ~6 weeks.", true),
      r("The video must show every scope in use and the OAuth client ID in the URL.", true),
      r("Reply to Trust & Safety emails quickly. Silence stalls the review.", true),
    ],
    g10: [
      p("Budget and time for the assessment (paid to an independent assessor).", true),
      b("Restricted scope verification can't finish until the Letter of Assessment is issued.", true),
    ],
  },
  slack: {
    s3: [
      r("Don't request scopes for features you haven't built yet, or user-token scopes you don't need.", true),
      b("Token rotation needs a redirect URL configured first."),
    ],
    s6: [w("No review: other workspaces can install right away.", true)],
    s7: [
      b("You need 10+ active workspace installs to submit, and must stay above 10 during review.", true),
      p("Landing page, support page and a privacy policy covering retention, deletion and an email contact.", true),
      r("AI apps need LLM disclosures and must not train on Slack data.", true),
      w("Preliminary review up to 10 business days, then functional review up to 10 weeks.", true),
    ],
  },
  notion: {
    n2: [r("Choosing 'select 1 or more workspaces' blocks a Marketplace listing later.", true)],
    n5: [w("Marketplace review: 5–10 business days.", true), r("Say plainly what the connection does with workspace data.", true)],
  },
  canva: {
    c2: [r("App names are limited to 18 characters.")],
    c3: [r("The client secret is shown once. Generate it only when you can store it securely.")],
    c4: [r("Use a production redirect URL. Reviewers reject localhost or missing redirects.", true)],
    c6: [
      p("Test account credentials for the reviewer.", true),
      r("Make sure the reviewer can log in, test auth from a signed-out browser, and don't host on free services.", true),
      b("You can't change the app while it's in review.", true),
      w("Review time isn't published; it depends on feedback rounds.", true),
    ],
  },
  instagram: {
    i1: [p("A Meta developer account, a business portfolio and a public Instagram professional account (Business or Creator).")],
    i3: [r("Facebook Login vs Instagram Login: you can only pick one per app.")],
    i4: [
      w("Business verification: a few days per Meta; forum reports of 20+ business days.", true),
      b("Publishing, and some review steps, stay blocked until the business is verified.", true),
      r("Moving the app to an unverified business blocks permissions already approved."),
    ],
    i6: [b("Advanced Access needs at least one successful API call per permission in the last 30 days.", true)],
    i7: [
      p("Privacy policy URL, 1024×1024 icon (no trademarks), category, business email, and a publicly reachable web app.", true),
      r("Reviewers must reach the app (no localhost or login wall), and each screencast must show its permission in use.", true),
      r("Write a unique usage description per permission, and only request permissions for features you've built.", true),
      w("App Review: within a week to several weeks.", true),
    ],
  },
};
