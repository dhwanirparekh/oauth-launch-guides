// Structured guide schema (PRD §04). Shared by seeded guides and agent-generated guides.

/** firsthand: a person on our team tried it in the console (library guides only; the agent never sets it). */
export type EvidenceKind = "firsthand" | "documented" | "reported" | "inferred" | "unverified";
export type Owner = "agent" | "developer" | "agent+developer";
export type Requirement = "required" | "conditional" | "optional";
export type Difficulty = 1 | 2 | 3 | 4 | 5;

export interface Evidence {
  id: string;
  url: string;
  publisher: string;
  title: string;
  retrieved: string; // ISO date
  claim: string;
  kind: EvidenceKind;
}

export interface Step {
  id: string;
  stage: "prepare" | "register" | "configure" | "authorize" | "test" | "launch";
  title: string;
  detail: string;
  url?: string;
  /** Button text for url, named for the page it opens (e.g. "Open Gmail API page"). */
  actionLabel?: string;
  /** Numbered sub-steps in plain language, instead of a "A → B → C" path. */
  substeps?: string[];
  /** Form fields the developer fills in on the provider's page, as a copy-ready table. */
  form?: FormRow[];
  /** CLI commands Composio Agent can run (or hand over) for this step. */
  agentCommands?: string[];
  /** One-time access the agent needs to automate this step (e.g. "Your Google sign-in via gcloud auth login"). */
  agentNeeds?: string;
  /** Why this step stays manual, when the provider has no API for it. */
  manualReason?: string;
  /** How Composio Agent runs this step itself: sign in once, then it does the work and reports the result. */
  automation?: Automation;
  /** Exact console labels the developer will see, where verified. */
  uiLabels?: string[];
  dependsOn?: string[];
  requirement: Requirement;
  condition?: string;
  expected: string;
  owner: Owner;
  agentCan?: string;
  /** Extra explanation shown to developers new to OAuth. */
  beginnerTip?: string;
  irreversible?: string;
  evidence?: string[];
  /** Readiness facts that matter on this step: what to have ready, waits, blockers, rejection risks. */
  notes?: StepNote[];
}

/**
 * An agent-prepared step: Composio Agent fills in the values and builds the exact commands or link,
 * and the user runs them where they're already signed in (e.g. the Google Cloud console, Slack's create-app page).
 * No OAuth client of ours is involved. Text fields are templates: {key} comes from saved values and context.
 */
export interface Automation {
  /** Values the commands need, pre-filled with a sensible default the user can change. */
  fields?: { key: string; label: string; default: string; hint?: string }[];
  /** Where the user runs it, already signed in. */
  open: { label: string; url: string };
  /** Short numbered instructions for the run. */
  howTo: string[];
  /** Confirmed result line after the user says it worked, e.g. "Project {projectId} is ready". */
  result: string;
  /** Saved values that later steps reuse. */
  produces?: string[];
  /** Other steps the same run completes (e.g. enabling the API along with creating the project). */
  alsoCompletes?: string[];
  /** Copy-ready files, e.g. a manifest. */
  files?: { name: string; content: string }[];
}

export interface StepNote {
  kind: "prereq" | "wait" | "blocker" | "watch";
  text: string;
  /** Only relevant when people outside your own team/workspace will connect. */
  externalOnly?: boolean;
}

export interface Prerequisite {
  item: string;
  why: string;
  requirement: Requirement;
  condition?: string;
  evidence?: string[];
  /** When a conditional prerequisite applies; anything not known from the setup is asked in the chat. */
  when?: {
    external?: boolean;
    internal?: boolean;
    scopes?: ("sensitive" | "restricted")[];
    ask?: { key: string; question: string };
  };
}

export interface TimeEstimate {
  activeEffort: string; // hands-on developer time
  externalWait: string; // provider review / verification queues
  unexpectedDelays?: string; // observed or reported delays
  confidence: "high" | "medium" | "low";
  note?: string;
  /** Scannable one-fact-per-line versions of activeEffort / externalWait for the at-a-glance panel. */
  effortLines?: GlanceLine[];
  waitLines?: GlanceLine[];
}

export interface AudienceGlance {
  difficulty: Difficulty;
  difficultyLabel: string;
  effortLines: GlanceLine[];
  waitLines: GlanceLine[];
}

export interface GlanceLine {
  label: string; // e.g. "Test client"
  value: string; // e.g. "45–90 min"
}

export interface ApprovalTrack {
  name: string;
  appliesWhen: string;
  required: boolean;
  artifacts: string[];
  estimate: string;
  cost?: string;
  blockers?: string[];
  evidence?: string[];
}

export interface Troubleshoot {
  stage: Step["stage"];
  symptom: string;
  likelyCause: string;
  causeConfidence: "confirmed" | "likely" | "possible";
  recovery: string;
  escalation?: string;
  evidence?: string[];
}

export interface Alternative {
  name: string;
  summary: string;
  limitations: string;
  when: string;
  url?: string; // official docs for this path
}

export interface Guide {
  id: string; // stable guide id
  version: number;
  source: "library" | "agent";
  generatedAt: string; // ISO
  lastResearched: string; // ISO date
  provider: string;
  product: string;
  website?: string;
  integrationPath: string;
  oauthSupport: "supported" | "partial" | "unsupported" | "unknown";
  oauthSupportNote?: string;
  assumptions: string[];
  summary: string;
  readiness: {
    difficulty: Difficulty;
    difficultyLabel: string;
    /** At-a-glance numbers when only you ("testing") or your own team/workspace ("team") connect. */
    byAudience?: { testing?: AudienceGlance; team?: AudienceGlance };
    rationale: string;
    time: TimeEstimate;
    cost: string;
    prerequisites: Prerequisite[];
    irreversibleChoices: string[];
    blockingDependencies: string[];
  };
  steps: Step[];
  approvals: ApprovalTrack[];
  troubleshooting: Troubleshoot[];
  alternatives: Alternative[];
  handoff: { agent: string[]; developer: string[] };
  scopesNote?: string;
  /** Intent → scope mapping: developer picks what their app will do, we derive minimum scopes. */
  capabilities: Capability[];
  /** Provider terms mapped to shared OAuth concepts, so prior integrations transfer. */
  terminology: Term[];
  /** Known reasons reviews get rejected, and how to avoid them. */
  rejectionRisks: RejectionRisk[];
  openQuestions: string[];
  evidence: Evidence[];
}

export interface CatalogApp {
  slug: string;
  name: string;
  domain: string;
  category: string;
  auth: string[]; // e.g. OAuth2, API Key
  guide?: boolean;
  difficulty?: Difficulty;
}

export type ConceptKey =
  | "app_registration"
  | "credentials"
  | "scopes"
  | "redirect_uri"
  | "consent_screen"
  | "authorization"
  | "tenant"
  | "test_users"
  | "review"
  | "token_refresh";

export const CONCEPTS: Record<ConceptKey, { label: string; plain: string }> = {
  app_registration: { label: "App registration", plain: "The record you create in the provider's console that represents your product." },
  credentials: { label: "Client credentials", plain: "The client ID (public) and client secret (private) your backend uses to exchange codes for tokens." },
  scopes: { label: "Permissions / scopes", plain: "The specific data and actions your app asks the user to grant." },
  redirect_uri: { label: "Redirect URI", plain: "Where the provider sends the user back with an authorization code after consent." },
  consent_screen: { label: "Consent screen", plain: "The provider page that shows users who you are and what you're asking for." },
  authorization: { label: "User authorization", plain: "A user granting access to their account, which produces tokens. Saving credentials is not this." },
  tenant: { label: "Account container", plain: "The workspace, project, team or business that owns the registration or the user's data." },
  test_users: { label: "Pre-approval testers", plain: "Who can authorize before the provider approves you for the public." },
  review: { label: "Provider review", plain: "The provider's check before you can serve the public or request sensitive access." },
  token_refresh: { label: "Token lifetime & refresh", plain: "How long access lasts and how you keep it alive without asking the user again." },
};

export interface Term {
  concept: ConceptKey;
  providerTerm: string;
  note?: string;
}

export interface Capability {
  id: string;
  action: string; // plain-language: "Read emails"
  scopes: string[];
  sensitivity: "basic" | "sensitive" | "restricted";
  approvalImpact: string;
  evidence?: string[];
  /** Composio tools this capability unlocks (slugs without the app prefix). */
  tools?: string[];
}

export interface RejectionRisk {
  reason: string;
  prevention: string;
  appliesTo?: string;
  kind: EvidenceKind;
  evidence?: string[];
}

export type ExperienceLevel = "new" | "some" | "expert";

export interface DeveloperProfile {
  name: string;
  level: ExperienceLevel;
  pastIntegrations: string[]; // catalog slugs
  simulated: boolean;
}

/** Structured answer from Composio Agent when it does (or helps with) one guide step. */
export interface StepResult {
  stepId?: string;
  headline: string; // the answer in one line, e.g. "Use gmail.readonly + gmail.send"
  scopes?: string[]; // final scope list when the step is about scopes; applied to the scope mapper
  outputs: { label: string; value: string }[]; // copy-ready artifacts (justification text, manifest, config)
  choices: { question: string; options: { label: string; effect: string }[] }[]; // only for facts the app doesn't know
  youDo: string[]; // 1–3 actions only the developer can take
  details?: string; // optional markdown, shown collapsed
}

/** What the page already knows, sent with every agent request so it never re-asks. */
export interface AssistContext {
  intent?: string;
  audience?: string;
  selectedScopes?: string[];
  section?: string;
  stepId?: string;
  /** The steps as numbered on screen, so the agent says "step 3" instead of an internal id. */
  steps?: { id: string; n: number; title: string }[];
  /** Values already set up, e.g. { "Project ID": "gmail-agent-1234" }. */
  facts?: Record<string, string>;
}

/** One field of a provider form: its label there, what to enter (templated), and whether it's a choice to pick. */
export interface FormRow {
  label: string;
  value: string;
  /** Saved value this row edits (e.g. "projectId"), so later steps reuse it. */
  key?: string;
  /** A choice to select (radio, dropdown, checkbox) rather than text to paste. */
  pick?: boolean;
  /** For a value only the developer knows: what Composio Agent asks for in the chat to fill this row. */
  ask?: string;
}
