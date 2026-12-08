import type { Guide } from "../types";

export const notion: Guide = {
  id: "notion",
  version: 1,
  source: "library",
  generatedAt: "2026-12-07T18:00:00Z",
  lastResearched: "2026-12-07",
  provider: "Notion",
  product: "Notion API (public connection)",
  website: "https://developers.notion.com",
  integrationPath: "Public connection with OAuth, installable in any workspace, created in Notion's developer portal.",
  oauthSupport: "supported",
  assumptions: [
    "Users in other workspaces will connect, so you need a public (OAuth) connection, not an internal token.",
    "You don't need a Marketplace listing to go live.",
  ],
  summary:
    "Notion is one of the easiest providers. No review is needed to use a public OAuth connection, so any workspace can authorize as soon as you've set it up. The traps are upfront: you need the redirect URI before you can create the connection, and the development workspace and installation scope can't be changed later. A Marketplace listing is optional and takes 5–10 business days.",
  readiness: {
    difficulty: 2,
    difficultyLabel: "Easy, with irreversible choices up front",
    byAudience: {
      testing: { difficulty: 1, difficultyLabel: "Easy: no review to connect", effortLines: [{ label: "First API call", value: "20–45 min" }], waitLines: [{ label: "Notion review", value: "None" }] },
      team: { difficulty: 1, difficultyLabel: "Easy: no review to connect", effortLines: [{ label: "First API call", value: "20–45 min" }], waitLines: [{ label: "Notion review", value: "None" }] },
    },
    rationale:
      "Few prerequisites and no mandatory review. The main risks are irreversible creation-time choices and confusing 'public' (installable anywhere) with making content public.",
    time: {
      activeEffort: "20–45 min to first authorized call",
      externalWait: "None to go live. Optional Marketplace listing review: 5–10 business days.",
      effortLines: [{ label: "First API call", value: "20–45 min" }],
      waitLines: [{ label: "Going live", value: "None" }, { label: "Marketplace (optional)", value: "5–10 business days" }],
      confidence: "high",
    },
    cost: "Free.",
    prerequisites: [
      { item: "A Notion workspace you own or admin", why: "Becomes the permanent development workspace.", requirement: "required", evidence: ["n-public"] },
      { item: "Final redirect URI(s)", why: "Required on the creation form, before you get credentials.", requirement: "required", evidence: ["n-public", "fh-notion"] },
      { item: "Marketplace profile", why: "Needed only to list the connection.", requirement: "optional", evidence: ["n-listing"] },
    ],
    irreversibleChoices: [
      "Development workspace can't be changed later.",
      "Installation scope: choosing 'select 1 or more workspaces' blocks a Marketplace listing unless you create a new connection.",
    ],
    blockingDependencies: ["You need a working redirect URI before credentials exist. For Composio, copy its callback URL first."],
  },
  capabilities: [
    { id: "read", action: "Read pages and databases the user shares", scopes: ["Read content"], sensitivity: "basic", approvalImpact: "No review." },
    { id: "update", action: "Edit existing pages", scopes: ["Update content"], sensitivity: "basic", approvalImpact: "No review." },
    { id: "insert", action: "Create new pages or rows", scopes: ["Insert content"], sensitivity: "basic", approvalImpact: "No review." },
    { id: "comments", action: "Read or add comments", scopes: ["Read comments", "Insert comments"], sensitivity: "basic", approvalImpact: "No review." },
    { id: "users", action: "Know who the users are (with email)", scopes: ["Read user information including email addresses"], sensitivity: "sensitive", approvalImpact: "No review, but explain it in your privacy policy." },
  ],
  scopesNote: "Notion calls scopes 'capabilities'. They're a second permission layer: users also choose which pages to share during authorization, so your token only sees those pages.",
  terminology: [
    { concept: "app_registration", providerTerm: "Connection (formerly 'integration')", note: "Created in the developer portal; the 'developer connection' is your registration, not a user's authorization." },
    { concept: "credentials", providerTerm: "OAuth client ID / client secret (Configuration tab)" },
    { concept: "scopes", providerTerm: "Capabilities" },
    { concept: "redirect_uri", providerTerm: "Redirect URIs" },
    { concept: "consent_screen", providerTerm: "Page picker during authorization" },
    { concept: "authorization", providerTerm: "Install / 'Select pages'", note: "In Composio this becomes a 'connected account'." },
    { concept: "tenant", providerTerm: "Workspace" },
    { concept: "test_users", providerTerm: "Anyone (no review needed)" },
    { concept: "review", providerTerm: "Marketplace listing review (optional)" },
    { concept: "token_refresh", providerTerm: "Access token from /v1/oauth/token", note: "Check current docs for refresh-token behavior. Not verified in this research." },
  ],
  steps: [
    { id: "n1", stage: "prepare", title: "Get your redirect URI first", detail: "Notion asks for redirect URIs at creation time. For Composio, copy the callback URL from the Notion auth config.", requirement: "required", expected: "Final HTTPS redirect URI on your clipboard.", owner: "agent+developer", agentCan: "Produce the exact URI for your stack.", evidence: ["fh-notion"] },
    { id: "n2", stage: "register", title: "Create a public connection", detail: "Pick a name, choose OAuth, paste redirect URIs, set Installable in = Any workspace.", url: "https://www.notion.so/profile/integrations", uiLabels: ["OAuth", "Redirect URIs", "Installable in", "Any workspace"], dependsOn: ["n1"], requirement: "required", expected: "Connection created in your current (now permanent) development workspace.", owner: "developer", irreversible: "Development workspace and installation scope are fixed after creation.", evidence: ["n-public"], beginnerTip: "'Public' only means other workspaces can install it. It doesn't publish anyone's content." },
    { id: "n3", stage: "configure", title: "Choose capabilities", detail: "Configuration tab → select only the capabilities selected below. Copy client ID and secret.", uiLabels: ["Configuration", "Capabilities"], dependsOn: ["n2"], requirement: "required", expected: "Client ID and secret stored in your secret manager.", owner: "developer", evidence: ["n-public"] },
    { id: "n4", stage: "authorize", title: "Authorize and share pages", detail: "Run the OAuth flow; in the picker, select at least one page. Then call /v1/search.", dependsOn: ["n3"], requirement: "required", expected: "Search returns the pages you shared. An empty result usually means none were selected.", owner: "agent+developer", agentCan: "Run the test call and explain empty results." },
    { id: "n5", stage: "launch", title: "Optional: list in the Notion Marketplace", detail: "Listings → create a listing (name, description, category, images) linked to the public connection, then submit.", dependsOn: ["n4"], requirement: "optional", expected: "Response by email within 5–10 business days.", owner: "developer", evidence: ["n-listing"] },
  ],
  approvals: [
    { name: "Public connection (no review)", appliesWhen: "Any workspace authorizing via OAuth", required: false, artifacts: ["Redirect URI"], estimate: "Immediate", evidence: ["n-public"] },
    { name: "Marketplace listing review", appliesWhen: "Being discoverable in Notion's Marketplace", required: false, artifacts: ["Listing text", "Images and logo", "Installation scope 'Any workspace'"], estimate: "5–10 business days", evidence: ["n-listing"] },
  ],
  rejectionRisks: [
    { reason: "Connection restricted to selected workspaces", prevention: "Choose 'Any workspace' at creation if you might list later.", kind: "documented", evidence: ["n-listing"] },
    { reason: "Listing doesn't make clear what the connection does with workspace data", prevention: "Describe capabilities and page-level access plainly.", kind: "inferred" },
  ],
  troubleshooting: [
    { stage: "register", symptom: "Can't save the connection", likelyCause: "Redirect URI missing or not HTTPS.", causeConfidence: "likely", recovery: "Add a valid redirect URI first.", evidence: ["fh-notion"] },
    { stage: "test", symptom: "API returns empty results or object_not_found", likelyCause: "User didn't share those pages in the picker.", causeConfidence: "likely", recovery: "Re-run authorization and select the pages, or have the user add the connection to a page." },
    { stage: "authorize", symptom: "Wrong workspace shows as owner", likelyCause: "Connection was created while in a different workspace.", causeConfidence: "confirmed", recovery: "Create a new connection from the right workspace (can't move).", evidence: ["n-public"] },
  ],
  alternatives: [
    { name: "Notion MCP (DCR)", summary: "Dynamic Client Registration: the client registers itself, no manual client ID or secret.", limitations: "Tool surface follows Notion's MCP server; tool execution not yet verified in our research.", when: "Agent frameworks that speak MCP. Observed to take a few clicks.", url: "https://developers.notion.com/docs/mcp" },
    { name: "Internal connection token", summary: "Single-workspace token, no OAuth.", limitations: "Only works in one workspace.", when: "Internal tools.", url: "https://developers.notion.com/guides/get-started/internal-connections" },
  ],
  handoff: {
    agent: ["Produce redirect URI", "Map actions to capabilities", "Run /v1/search and diagnose", "Draft the listing copy"],
    developer: ["Create the connection in the right workspace", "Choose installation scope (irreversible)", "Authorize and pick pages", "Submit listing"],
  },
  openQuestions: ["Current refresh-token behavior for public connection tokens."],
  evidence: [
    { id: "n-public", url: "https://developers.notion.com/guides/connections-and-tokens/public-integrations/overview", publisher: "Notion Developers", title: "Public connections overview", retrieved: "2026-12-07", claim: "OAuth + redirect URIs at creation; development workspace can't change; no review needed; installation scope fixed.", kind: "documented" },
    { id: "n-listing", url: "https://developers.notion.com/guides/connections-and-tokens/public-integrations/marketplace-listing.md", publisher: "Notion Developers", title: "Marketplace listing", retrieved: "2026-12-07", claim: "Review response within 5–10 business days; requires 'Any workspace'.", kind: "documented" },
    { id: "fh-notion", url: "https://developers.notion.com", publisher: "Firsthand research", title: "Console exploration, Dec 6 2026", retrieved: "2026-12-06", claim: "Redirect URI required upfront; API token vs OAuth choice; public installation confused with public content; MCP DCR completed in a few clicks.", kind: "firsthand" },
  ],
};
