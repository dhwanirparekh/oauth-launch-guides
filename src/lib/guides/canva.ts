import type { Guide } from "../types";

export const canva: Guide = {
  id: "canva",
  version: 1,
  source: "library",
  generatedAt: "2026-12-07T18:00:00Z",
  lastResearched: "2026-12-07",
  provider: "Canva",
  product: "Canva Connect REST APIs",
  website: "https://www.canva.dev/docs/connect/",
  integrationPath: "Canva Developer Portal app with 'Outside Canva → Canva REST APIs' enabled, user sign-in via OAuth 2.0 authorization code + PKCE.",
  oauthSupport: "supported",
  assumptions: [
    "Users sign in with their own Canva accounts (not a service app).",
    "Users outside your Canva team will connect, so the audience is 'Anyone on Canva' and needs Canva review.",
  ],
  summary:
    "Canva's console is quick once you're in, but it front-loads irreversible decisions: who can use the app and whether users sign in are fixed at creation. We observed that MFA had to be on before the REST API option worked. Public apps need Canva's review, which has no published timeline. Private (team-only) apps need an Enterprise plan.",
  readiness: {
    difficulty: 3,
    difficultyLabel: "Moderate, with irreversible choices and a review",
    rationale:
      "Credential setup is straightforward, but audience and access model are locked at creation, PKCE is mandatory, secrets are shown only once, and public release waits on a review with no stated timeline.",
    time: {
      activeEffort: "30–60 min to credentials and a test authorization; a few hours to prepare a review submission",
      externalWait: "Unknown. Canva says review duration depends on complexity and feedback rounds.",
      confidence: "low",
      note: "No published SLA. Treat as days to weeks.",
    },
    cost: "Free for public apps. Private (team-only) apps need Canva Enterprise; service apps need Business, Teams or Nonprofit.",
    prerequisites: [
      { item: "Canva account with MFA enabled", why: "Observed as required before enabling the REST API integration.", requirement: "required", evidence: ["fh-canva"] },
      { item: "Canva Enterprise plan", why: "Only for apps restricted to your team.", requirement: "conditional", condition: "Private app", evidence: ["c-create"] },
      { item: "Production redirect URL (not localhost)", why: "Review requires at least one valid, non-local auth redirect URL.", requirement: "conditional", condition: "Submitting for review", evidence: ["c-checklist"] },
      { item: "Reviewer test account credentials", why: "Reviewers must be able to log in to your product.", requirement: "conditional", condition: "Submitting for review", evidence: ["c-submit", "c-checklist"] },
    ],
    irreversibleChoices: [
      "Audience (Anyone on Canva / your team / no Canva sign-in) can't be changed after creation.",
      "App name is limited to 18 characters.",
      "Client secret is shown once. Generate it only when you can store it securely.",
    ],
    blockingDependencies: ["MFA before REST API setup (observed).", "While a submission is in review, the app can't be modified."],
  },
  capabilities: [
    { id: "list", action: "List and search the user's designs", scopes: ["design:meta:read"], sensitivity: "basic", approvalImpact: "Reviewed with the app." },
    { id: "export", action: "Export designs (PDF/PNG)", scopes: ["design:content:read"], sensitivity: "basic", approvalImpact: "Reviewed with the app." },
    { id: "create", action: "Create designs", scopes: ["design:content:write"], sensitivity: "basic", approvalImpact: "Reviewed with the app." },
    { id: "assets", action: "Upload or read images and assets", scopes: ["asset:read", "asset:write"], sensitivity: "basic", approvalImpact: "Reviewed with the app.", evidence: ["c-auth"] },
    { id: "templates", action: "Autofill brand templates", scopes: ["brandtemplate:meta:read", "brandtemplate:content:read"], sensitivity: "sensitive", approvalImpact: "Autofill also needs the user to be on a plan with brand templates (inferred)." },
    { id: "comments", action: "Read or post comments", scopes: ["comment:read", "comment:write"], sensitivity: "basic", approvalImpact: "Reviewed with the app.", evidence: ["c-auth"] },
    { id: "profile", action: "Identify the user", scopes: ["profile:read"], sensitivity: "basic", approvalImpact: "None extra." },
  ],
  scopesNote: "The scopes in your OAuth request must match those enabled in the Developer Portal, and the ones Composio requests (observed). A mismatch fails authorization.",
  terminology: [
    { concept: "app_registration", providerTerm: "App (Developer Portal → Your apps)" },
    { concept: "credentials", providerTerm: "Client ID + generated secret (Credentials)", note: "Secret must be generated explicitly." },
    { concept: "scopes", providerTerm: "Scopes (Configuration → Scopes)" },
    { concept: "redirect_uri", providerTerm: "Redirect URLs (Outside Canva)" },
    { concept: "consent_screen", providerTerm: "Canva authorization page" },
    { concept: "tenant", providerTerm: "Canva team" },
    { concept: "test_users", providerTerm: "Unverified: see open questions" },
    { concept: "review", providerTerm: "App review (public) / team admin approval (private)" },
    { concept: "token_refresh", providerTerm: "Single-use rotating refresh tokens" },
  ],
  steps: [
    { id: "c1", stage: "prepare", title: "Turn on MFA for your Canva account", detail: "Account settings → Login & security → multi-factor authentication.", requirement: "required", expected: "MFA enabled.", owner: "developer", evidence: ["fh-canva"] },
    { id: "c2", stage: "register", title: "Create the app and choose its audience", detail: "Developer Portal → Your apps → Create an app. Choose 'Anyone on Canva' for public, accept Developer Terms.", url: "https://www.canva.com/developers/apps", uiLabels: ["Create an app", "Anyone on Canva", "Restricted to your Canva team", "No Canva sign-in required"], dependsOn: ["c1"], requirement: "required", expected: "App created.", owner: "developer", irreversible: "Audience and access type are permanent.", evidence: ["c-create"], beginnerTip: "If unsure, pick 'Anyone on Canva'. It still works for you before review." },
    { id: "c3", stage: "configure", title: "Enable Canva REST APIs and generate the secret", detail: "Outside Canva → Start integrating → confirm Canva REST APIs is on. Credentials → Generate secret and store it immediately.", uiLabels: ["Outside Canva", "Start integrating", "Canva REST APIs", "Generate secret"], dependsOn: ["c2"], requirement: "required", expected: "Client ID and secret in your secret manager.", owner: "developer", evidence: ["c-create"] },
    { id: "c4", stage: "configure", title: "Set scopes, redirect URL and return navigation", detail: "Configuration → Scopes (match your mapper and Composio's request). Outside Canva → Redirect URLs. Optionally Return navigation.", uiLabels: ["Scopes", "Redirect URLs", "Return navigation"], dependsOn: ["c3"], requirement: "required", expected: "Saved configuration.", owner: "developer", agentCan: "Diff your enabled scopes against what your OAuth request asks for.", evidence: ["c-create", "fh-canva"] },
    { id: "c5", stage: "authorize", title: "Authorize with PKCE and call the API", detail: "Use code_challenge_method=S256; keep the verifier server-side. Call GET /v1/users/me.", dependsOn: ["c4"], requirement: "required", expected: "User profile returned.", owner: "agent+developer", agentCan: "Generate the PKCE pair and test request; explain invalid_scope errors.", evidence: ["c-auth"] },
    { id: "c6", stage: "launch", title: "Submit for review", detail: "Complete listing details, testing instructions with a reviewer login, agree to terms and submit. Communication happens on a Jira Service Desk ticket.", dependsOn: ["c5"], requirement: "conditional", condition: "Public release", expected: "Submission in queue; app locked until review ends or you cancel.", owner: "developer", evidence: ["c-submit", "c-checklist"] },
  ],
  approvals: [
    { name: "Canva app review", appliesWhen: "Public ('Anyone on Canva') release", required: true, artifacts: ["Listing text and media", "Testing instructions", "Reviewer login", "Non-local redirect URL"], estimate: "Unknown; depends on complexity and feedback rounds", blockers: ["App can't be modified while submitted", "Max 5 submissions per day"], evidence: ["c-submit", "c-checklist"] },
    { name: "Team admin approval", appliesWhen: "Private app on Enterprise", required: true, artifacts: ["Notify your team owner/admin"], estimate: "Depends on your admin", evidence: ["c-create"] },
  ],
  rejectionRisks: [
    { reason: "Reviewer can't log in", prevention: "Provide working test credentials and steps.", kind: "documented", evidence: ["c-submit"] },
    { reason: "Local or missing redirect URL", prevention: "Configure at least one production redirect URL.", kind: "documented", evidence: ["c-checklist"] },
    { reason: "Auth only tested with an existing session", prevention: "Test with and without an active session and with a new sign-up.", kind: "documented", evidence: ["c-checklist"] },
    { reason: "Hosting on free services", prevention: "Don't use free hosting such as Glitch for production.", kind: "documented", evidence: ["c-checklist"] },
  ],
  troubleshooting: [
    { stage: "register", symptom: "Can't enable REST APIs", likelyCause: "MFA not enabled on the account.", causeConfidence: "likely", recovery: "Enable MFA and reload.", evidence: ["fh-canva"] },
    { stage: "authorize", symptom: "invalid_scope or scope mismatch", likelyCause: "Requested scopes aren't enabled in the portal.", causeConfidence: "likely", recovery: "Enable the same scopes in Configuration → Scopes.", evidence: ["fh-canva"] },
    { stage: "authorize", symptom: "invalid_grant on refresh", likelyCause: "Refresh token reused; they're single-use.", causeConfidence: "confirmed", recovery: "Store the new refresh token from every refresh response.", evidence: ["c-auth"] },
    { stage: "configure", symptom: "Lost the client secret", likelyCause: "Secrets display once.", causeConfidence: "confirmed", recovery: "Generate a new secret and update your auth config.", evidence: ["c-create"] },
  ],
  alternatives: [
    { name: "Canva MCP via DCR", summary: "Dynamic client registration observed as an alternative to manual credentials.", limitations: "Different tool surface; successful connection not yet verified.", when: "MCP-native agents." },
    { name: "Composio managed auth", summary: "Use Composio's reviewed Canva app if available.", limitations: "Not your branding.", when: "Before your review completes." },
  ],
  handoff: {
    agent: ["Map actions to scopes and check scope alignment", "Generate PKCE test requests", "Pre-check submission checklist", "Draft listing and testing instructions"],
    developer: ["Enable MFA", "Choose audience (irreversible)", "Generate and store the secret", "Authorize", "Submit and answer the review ticket"],
  },
  openQuestions: [
    "Who can authorize a public app before review completes. Not stated in the pages we checked.",
    "Typical review duration for Connect integrations.",
  ],
  evidence: [
    { id: "c-create", url: "https://www.canva.dev/docs/connect/creating-integrations/", publisher: "Canva Developers", title: "Creating integrations", retrieved: "2026-12-07", claim: "Audience can't change; private needs Enterprise; secret shown once; 18-char name.", kind: "documented" },
    { id: "c-auth", url: "https://www.canva.dev/docs/connect/authentication", publisher: "Canva Developers", title: "Authentication", retrieved: "2026-12-07", claim: "PKCE with S256; single-use refresh tokens; scope examples.", kind: "documented" },
    { id: "c-submit", url: "https://www.canva.dev/docs/connect/submitting-integrations/", publisher: "Canva Developers", title: "Submitting apps", retrieved: "2026-12-07", claim: "Testing instructions with login; Jira ticket; can't modify while submitted.", kind: "documented" },
    { id: "c-checklist", url: "https://www.canva.dev/docs/connect/submission-checklist/", publisher: "Canva Developers", title: "Submission checklist", retrieved: "2026-12-07", claim: "5 submissions/day; no fixed timeline; non-local redirect; no free hosting.", kind: "documented" },
    { id: "fh-canva", url: "https://www.canva.com/developers/apps", publisher: "Firsthand research", title: "Console exploration, Dec 6 2026", retrieved: "2026-12-06", claim: "MFA required before REST API; secret generated separately; scopes must align with Composio's; successful connection not established.", kind: "firsthand" },
  ],
};
