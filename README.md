# OAuth Launch Guide

An agent that helps developers and agent builders set up their **own OAuth app** for a third-party service and get it approved. It answers: how hard is this, how long will it take (hands-on time vs. waiting on review), what could block me, what scopes do I need, and what can the agent do vs. what I have to do myself.

Built as a take-home for Composio's APM Integrations role. UI follows the Composio dashboard's dark style.

## What's in it

- **Agent home**: enter any app name or URL, plus what your agent will do with it and who will connect. Library apps open their guide; anything else is investigated live.
- **Guide library**: 100 OAuth-capable apps, with **5 fully researched guides**: Gmail, Slack, Notion, Canva and Instagram. The other 95 apps are generated on demand.
- **Live investigation**: a Claude agent searches and reads the provider's official docs, then submits a structured guide (validated server-side) with sources. You can watch progress as it runs. Failures are recoverable and partial research stays visible.
- **Each guide** (schema in `src/lib/types.ts`) has:
  - Readiness: difficulty 1–5 with a rationale, active effort vs. external wait vs. reported delays, cost, confidence level, irreversible choices, blocking dependencies
  - **Intent → scopes mapper**: pick what your app does (pre-selected from your description) to get the minimum scopes and the review they trigger
  - **Terminology bridge**: the provider's terms next to the terms from apps you've integrated before
  - Prerequisites, ordered steps with owner (agent / you / both), exact console labels, "done when" criteria and irreversibility warnings
  - Approval tracks, **proactive rejection risks** (from published review guidance and forums, labeled documented or inferred), stage-specific troubleshooting, alternatives (managed OAuth, DCR/MCP)
  - Open questions and an evidence register labeled firsthand / documented / inferred / unknown (each step still says who does it: Composio Agent, you, or both)
  - A "next action" card and a progress checklist saved in your browser
- **Guide layout**: opens on the provider's real step 1 and walks the numbered setup steps one at a time in the provider's own order. Scope selection (pre-selected from your use case, editable, with a sensitivity legend) sits on the step where scopes are entered in the console, so nothing is copied between steps; guides without such a step get a permissions step just before authorizing (Previous/Next pinned at the bottom, green checks on finished steps). Prerequisites, review waits, blockers and rejection risks appear on the step where they matter, filtered to your audience: production-only steps and notes are hidden when only you or your team connect. Reference material (timeline and costs, scope mapper, prerequisites, terminology, approvals, rejection risks, alternatives, sources) sits under "Need more help?". An at-a-glance panel on the right shows difficulty, effort and waits one fact per line, plus setup progress.
- **Light and dark themes**: sun/moon toggle in the top right (or add `?theme=light` to a URL).
- **Step pages**: each step has numbered sub-steps in plain language and a button named for the exact page it opens (for example "Open Gmail API page"), beside Mark done at the top right. Each step says whether Composio Agent can automate it through the provider's API (and what one-time sign-in or token that needs) or why it stays manual. Notion, Canva and Meta app creation are manual, since there's no API for them. For steps where Composio Agent can prepare the values, the step shows them right away as part of the step: for example the project name and ID (each with copy and edit icons), numbered instructions with those values filled in, and the header button opens the exact page (with values in the link where the provider supports it). Steps use the same Mark done as every other step, which also saves values like the project ID for later steps. You finish it where you're already signed in: Google's New Project page with the name and ID ready to paste, then Google's enable-API page pointed at your project (`console.cloud.google.com/flows/enableapi?apiid=gmail.googleapis.com&project=…`), or Slack's create-app page opened with your manifest filled in (`api.slack.com/apps?new_app=1&manifest_json=…`). The optional "Your app's name" field on the home form names these projects and apps. Nothing needs an OAuth client of ours. You confirm it worked, the step (and any step the same run covers) is marked done, and later steps reuse values like the project ID. Manual steps offer "Ask Composio Agent about this step" instead of a walkthrough, since the sub-steps already cover it. New guides from the agent include the same per-step automation info.
- **My guides**: every guide you open or generate in this browser, most recent first, with progress such as "2 of 9 done". Reopening keeps your use case.
- **Ask Composio Agent**: a minimizable chat widget on every guide. It only pops up when it's waiting on your answer; when it finishes something on its own it shows a short Done note. The open chat pins the suggested next step, offering "Let Composio Agent do it" when the agent can do that step, or "Walk me through it" when the step needs you, for blockers, scope questions and review prep. When it does a step, it returns a compact result card instead of prose: a one-line answer, copy buttons for drafted text, one-tap choices for anything it doesn't know, a short "You do" list, and a Confirm button that marks the step done (scope results also update the scope mapper). It already knows your use case, audience, selected scopes, profile and progress, so it doesn't re-ask. Chat answers are capped at about 120 words. It can search the web.
- **Developer profile** (simulated): experience level changes how much explanation you get; past integrations (pick from the list or add any app) drive the terminology bridge.
- **Sharing**: library guides have stable URLs. Generated guides get `/g/<id>`, a **portable link** (`/share#…`, the whole guide compressed into the URL, so it works even if the server forgets) and a Markdown download. No credentials are ever included.

## Run locally

```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY for the live agent
npm run dev                  # http://localhost:3000
```

Without a key, the library, guides, scope mapper and profile all work. The live agent shows a clear "not configured" state. Set `MOCK_AGENT=1` to click through the investigation UI with a labelled placeholder guide.

## How the agent works

`src/lib/agent.ts` uses the Anthropic TypeScript SDK (Messages API, streaming) with `claude-opus-5-5` by default:

- Server tools `web_search` and `web_fetch` for research, plus a client tool `submit_guide` whose JSON schema mirrors the guide schema. `src/lib/normalize.ts` validates the output, fills defaults, drops dangling evidence references and returns errors to the model so it can fix and resubmit.
- Composio metadata first: before any web search the agent calls `composio_toolkit_lookup`, which uses Composio's REST API (v3.1, falling back to v3) to find every matching toolkit, such as Notion and Notion MCP, with its auth schemes, Composio-managed schemes, auth config fields, scopes and per-tool scopes. Read-only `composio_auth_configs` and `composio_connected_accounts` show the developer's existing setup in chat. These need `COMPOSIO_API_KEY` in `.env.local`. Without it, toolkit lookup falls back to a built-in snapshot. No credentials are ever returned to the model.
- Creating the Composio auth config: on the step where the developer gets the client ID and secret, a small form creates a custom OAuth2 auth config in their Composio project (`POST /auth_configs`, `use_custom_auth`) with the selected scopes. It runs only after the developer presses Confirm, only from this app's own pages, and the secret goes straight to Composio without being stored or logged. The redirect URI everywhere is Composio's documented callback, `https://backend.composio.dev/api/v3/toolkits/auth/callback`, sent as `oauth_redirect_uri` so the provider and Composio always match. Needs `COMPOSIO_API_KEY`.
- Other app tools in `src/lib/agentTools.ts`: `recommend_scopes` (maps what the agent will do to minimal scopes and Composio tools) and `find_saved_guide` (reuses library or earlier generated research).
- The chat accepts a screenshot (PNG, JPEG, WebP, GIF) or a PDF up to 5 MB, attached or pasted. It is sent to Claude as an image or document block, and the prompt treats text inside it as data. `web_fetch` also reads PDFs on the web.
- Handles `pause_turn`, refusals, `max_tokens` truncation and API errors, and nudges once if the model finishes without submitting.
- Opts into server-side refusal fallbacks and between-tool progress updates (beta). If the API rejects those, it retries once without them.
- The system prompt enforces the PRD's autonomy boundaries: research and drafting only, never sign in, never invent outcomes, treat web content as untrusted, and keep "configured", "authorized" and "launched" separate.

## Research basis

Library guides combine firsthand console exploration from Dec 6, 2026 (in the PRD research board) with official docs re-checked on Dec 7, 2026. Every claim links to a source with its retrieval date. Notable current facts this surfaced:

- Gmail: almost every useful scope is restricted, which means verification plus an annual CASA assessment. Unverified apps have a lifetime cap of 100 users, and testing tokens expire after 7 days.
- Slack: commercial apps distributed outside the Marketplace get 1 request per minute on `conversations.history` and `conversations.replies` (since May 2025). Marketplace review needs 10+ active installs and can take up to 10 weeks.
- Notion: no review is needed for public connections. The development workspace and installation scope are fixed at creation.
- Canva: the audience is fixed at creation, PKCE is required, and refresh tokens are single-use. There's no published review timeline.
- Instagram: needs Business Verification and App Review per permission, with a screencast and at least one successful API call.

## Limits and next steps

- The developer profile and past integrations are simulated (stored in localStorage). In Composio they'd come from the account and existing auth configs.
- Generated guides are saved to a local folder (on Vercel this is `/tmp`, which doesn't persist). The portable link covers sharing. Next step: a KV or Blob store.
- The agent reads docs but doesn't drive provider consoles. Automated console checks would be the next step, with human handoff for sign-in and MFA.
- Rejection guidance comes from published guidelines and forums. Real per-provider rejection data would need Composio's own submission telemetry.
