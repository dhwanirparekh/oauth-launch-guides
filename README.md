# OAuth Launch Guide

Step-by-step guides that take a developer from "I need my own OAuth app for X" to a working, approved app connected to Composio. It covers 100 apps, with 5 fully researched guides (Gmail, Slack, Notion, Canva and Instagram). **Composio Agent**, a Claude agent, researches any other app on demand and answers questions in a chat on every guide.

## Setup

Requires Node 20.9+.

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3000
```

Then set these in `.env.local`:

| Variable                                                                  | Needed for                                                                                                                                                             |
| ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ANTHROPIC_API_KEY`                                                       | Live research of new apps and the Composio Agent chat.                                                                                                                 |
| `COMPOSIO_API_KEY`                                                        | Recommended. It gives live Composio toolkit and scope data, a read-only view of your existing auth configs and connected accounts, and one-click auth config creation. |
| `ANTHROPIC_MODEL`, `AGENT_EFFORT`, `COMPOSIO_API_BASE`, `GUIDE_STORE_DIR` | Optional overrides. The defaults are `claude-opus-5-5`, `medium`, Composio API v3.1 and `.data/guides`.                                                                |
| `MOCK_AGENT=1`                                                            | Lets you click through the research flow without a key. It returns a labelled placeholder guide.                                                                       |

Without any keys, the library guides, scope picker and progress tracking still work.

## Key decisions

- **Faster paths come first.** Before any setup, each guide asks "Do you need your own OAuth app?" It shows Composio managed auth, internal-only options and MCP as cards, each with what it's best for, its trade-off and a docs link. Many developers don't need a custom app at all.
- **Composio metadata before the web.** The agent calls Composio's API before any web search, to get toolkits, auth schemes, auth config fields and scopes per tool. That data is treated as ground truth, so the agent only researches what Composio doesn't already know.
- **Tables instead of form steps.** Each console step shows a Field and Enter-or-choose table that mirrors the provider's screen, with copy buttons and a button that opens the exact page. The developer fills it in where they're already signed in.
- **The chat asks for missing values.** If a step needs something the app doesn't have yet, such as a contact email or redirect URL, Composio Agent asks for it in one short question, and the step updates. The chat minimizes itself once nothing else is needed.
- **Explain this, in context.** Select any text in a guide and click **✦ Explain this** (or right-click the selection). Composio Agent explains it for this app and your setup, because it already has the full guide, your use case, who will connect, your scopes and the step the text is on.
- **No Cloud Shell or pasted tokens.** We don't run provider scripts for the developer or ask them to paste admin tokens. Sign-in, MFA, accepting terms and submitting reviews stay with the developer, who is never asked to hand over credentials.
- **The app creates the Composio auth config.** On the step where the developer gets a client ID and secret, one click creates a custom OAuth2 auth config in their Composio project with the selected scopes. The redirect URI everywhere is Composio's callback, so the provider and Composio always match. The secret goes straight to Composio and is never stored, logged or sent through the chat.
- **Every claim carries an evidence label.** The labels are _firsthand_ (seen in the console), _documented_ (official docs), _reported_ (forums and issue threads), _inferred_ and _unverified_. Each source links with its retrieval date.
- **Notes sit on the step where they matter.** Prerequisites, review waits and rejection risks appear on the step where they come up, filtered by who will connect: just you, your team, or external customers.

## How it works

- `src/lib/agent.ts` holds the research and chat prompts. It uses the Anthropic SDK with streaming, server-side `web_search` and `web_fetch`, and a `submit_guide` tool. `src/lib/normalize.ts` validates the guide output.
- `src/lib/agentTools.ts` and `src/lib/composioApi.ts` hold the Composio tools: toolkit lookup, scope recommendation, auth configs, connected accounts and saved guides.
- `src/app/api/composio/auth-config` creates auth configs. It only accepts requests from this app's own pages.
- `src/lib/guides/` holds the five library guides, with their step tables and notes.
- The chat accepts a screenshot or PDF up to 5 MB, to help debug a console error.

## Limitations

- The Composio integration was built against Composio's API docs and has been checked with one real auth config. Other toolkits' auth schemes may need small fixes.
- Provider consoles change. Meta's Instagram setup moved from "Other" to an Instagram use case, for example. Library guides were last researched on Dec 7–8, 2026, and generated guides are only as current as the docs the agent finds.
- The agent researches and drafts, but it doesn't drive provider consoles, so every console step is manual.
- The developer profile, progress and setup values live in browser localStorage. Generated guides are saved to a local folder, which doesn't persist on Vercel. The share link for a generated guide carries the guide itself, so it still opens when the server has lost it.
- Review timelines and rejection risks come from published guidance and forums, not from real submission data.
