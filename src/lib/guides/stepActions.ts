import type { Step } from "../types";

// Per-step presentation for the library guides: a button named for the page it opens, numbered
// sub-steps instead of "A → B → C" paths, and which steps Composio Agent can do itself.
type StepAction = Partial<Pick<Step, "actionLabel" | "substeps" | "detail" | "owner" | "agentCan" | "agentCommands" | "agentNeeds" | "manualReason" | "url" | "automation">>;

export const STEP_ACTIONS: Record<string, Record<string, StepAction>> = {
  gmail: {
    g2: {
      actionLabel: "Create project",
      detail: "Create a Google Cloud project to hold this integration's OAuth settings.",
      substeps: ["Open the New Project page.", "Enter a project name, for example your app's name.", "Pick an organization or location if asked.", "Click Create and wait for it to appear in the project picker."],
      owner: "agent+developer",
      agentCan: "Composio Agent picks the project name and ID from your app's name and opens Google's New Project page. You paste them and click Create, signed in as you, so no extra sign-in or OAuth client is needed.",
      agentNeeds: "Being signed in to Google Cloud console in this browser.",
      automation: {
        fields: [
          { key: "projectName", label: "Project name", default: "{suggestedAppName}" },
          { key: "projectId", label: "Project ID", default: "{suggestedProjectId}", hint: "6–30 lowercase letters, digits or hyphens. Can't be changed later." },
        ],
        open: { label: "Open New Project page", url: "https://console.cloud.google.com/projectcreate" },
        howTo: ["Click Open New Project page above.", "Paste {projectName} as the Project name.", "Under the name, click Edit next to the project ID and paste {projectId}. If Google says it's taken, change it here first.", "Click Create. When the project appears, mark this step done."],
        result: "Project {projectId} is ready",
        produces: ["projectId", "projectName"],
      },
    },
    g3: {
      actionLabel: "Open Gmail API page",
      detail: "Turn on the Gmail API in your new project.",
      substeps: ["Make sure {projectId|your new project} is selected at the top of the console.", "On the Gmail API page, click Enable.", "Wait until the page shows API enabled."],
      owner: "agent+developer",
      agentCan: "Composio Agent opens Google's enable-API page already pointed at your project and the Gmail API. You just confirm and click Enable.",
      agentNeeds: "Being signed in to Google Cloud console in this browser.",
      automation: {
        fields: [{ key: "projectId", label: "Project ID", default: "{suggestedProjectId}" }],
        open: { label: "Enable the Gmail API", url: "https://console.cloud.google.com/flows/enableapi?apiid=gmail.googleapis.com&project={projectId}" },
        howTo: ["Click Enable the Gmail API above. It opens the Gmail API for {projectId}.", "Click Next if asked, then Enable.", "When it says the API is enabled, mark this step done."],
        result: "Gmail API enabled in {projectId}",
      },
    },
    g11: {
      actionLabel: "Open Google Auth Platform",
      manualReason: "Google has no public API for the consent screen, scopes or OAuth clients (outside IAP), so this stays in the console.",
      detail: "Google won't open Branding, Audience or Clients until you run its Get started setup for the project.",
      automation: {
        fields: [{ key: "appName", label: "App name", default: "{suggestedAppName}", hint: "Shown on the consent screen. Don't include Google or other brand names." }],
        open: { label: "Open Google Auth Platform", url: "https://console.cloud.google.com/auth/overview?project={projectId|}" },
        howTo: [
          "Click Open Google Auth Platform above. It says Google Auth Platform not configured yet. Click Get started.",
          "App information: enter {appName} as the App name, and pick your email (or a Google Group you manage) as the User support email. Click Next.",
          "Audience: choose External, then Next. Internal only shows up for Google Workspace accounts and limits sign-in to your organization, so pick External with a personal Gmail account or when anyone outside your org will connect.",
          "Contact information: enter the email where Google should send notices about the project. Click Next.",
          "Finish: agree to the Google API Services User Data Policy, then click Create.",
          "When the overview shows your app, mark this step done.",
        ],
        result: "Google Auth Platform set up for {appName}",
        produces: ["appName"],
      },
    },
    g4: {
      actionLabel: "Open Audience",
      manualReason: "Google has no public API for the consent screen, scopes or OAuth clients (outside IAP), so this stays in the console.",
      detail: "Keep the app in Testing for now and list who may sign in, starting with you.",
      substeps: ["Check that Publishing status says Testing. Leave it that way for now.", "Under Test users, click Add users.", "Enter your own Google account (and anyone else testing), then click Save."],
    },
    g5: {
      actionLabel: "Open Data Access",
      manualReason: "Google has no public API for the consent screen, scopes or OAuth clients (outside IAP), so this stays in the console.",
      detail: "Add only the scopes selected below. Restricted scopes show in their own section.",
      substeps: ["Click Add or remove scopes.", "Search for or paste each scope selected below and tick it.", "Click Update, then Save."],
    },
    g6: {
      actionLabel: "Create OAuth client",
      manualReason: "Google has no public API for the consent screen, scopes or OAuth clients (outside IAP), so this stays in the console.",
      detail: "Create the client ID and secret your app (or Composio) uses for sign-in.",
      substeps: [
        "Click Create client and choose Web application.",
        "Add your redirect URI. For Composio-hosted auth, use the callback URL shown in your Composio auth config.",
        "If the console asks whether this client is used by an AI agent, answer accurately. Our research saw guidance to use separate clients for standard and agent workflows.",
        "Click Create, then copy the client ID and secret into your secret manager.",
      ],
    },
    g7: {
      detail: "Sign in as your test user and make a first API call.",
      substeps: ["Start the auth flow with access_type=offline and prompt=consent.", "Sign in with the test user and approve the scopes.", "Call users.getProfile or messages.list to confirm it works."],
    },
    g8: {
      actionLabel: "Open Search Console",
      substeps: ["Verify your homepage domain in Google Search Console.", "Check the homepage and privacy policy meet Google's requirements.", "Back in Branding, submit the brand info for verification."],
    },
    g9: {
      actionLabel: "Open Verification Center",
      detail: "Record a demo video and submit your scopes for verification.",
      substeps: ["Record an unlisted YouTube video showing the consent screen, with the client ID visible in the URL.", "Show each requested scope being used in your app.", "In Verification Center, click Prepare for verification and submit."],
    },
  },
  slack: {
    s2: {
      actionLabel: "Open Slack apps",
      detail: "Create the Slack app in your development workspace. Composio Agent can create it from a manifest that already has your scopes and redirect URL.",
      owner: "agent+developer",
      agentCan: "Composio Agent builds the app manifest with your selected scopes and redirect URL and opens Slack's create-app page with it filled in. You just pick the workspace and click Create, which also covers step 2.",
      agentNeeds: "Being signed in to Slack in this browser.",
      automation: {
        fields: [
          { key: "appName", label: "App name", default: "{suggestedAppName}" },
          { key: "redirectUrl", label: "Redirect URL", default: "<your Composio callback URL>", hint: "Paste the callback URL from your Composio auth config." },
        ],
        open: { label: "Open Slack with this manifest", url: "https://api.slack.com/apps?new_app=1&manifest_json={manifestEncoded}" },
        howTo: ["Click Open Slack with this manifest above. The create-app dialog has your manifest filled in.", "Pick your development workspace.", "Review the manifest and click Create.", "Come back and mark this step done."],
        result: "{appName} created with {scopeCount} bot scopes and your redirect URL",
        produces: ["appName"],
        alsoCompletes: ["s3"],
        files: [{ name: "manifest.json", content: "{manifestPretty}" }],
      },
      substeps: ["Click Create New App.", "Choose From scratch (or From a manifest).", "Name the app and pick your development workspace."],
    },
    s3: {
      actionLabel: "Open OAuth & Permissions",
      url: "https://api.slack.com/apps",
      detail: "Add your redirect URL and the scopes selected below. If Composio Agent created the app from a manifest, these are already set: just check them.",
      substeps: ["Open your app, then OAuth & Permissions.", "Under Redirect URLs, add your HTTPS callback. For Composio, use the callback URL shown in your auth config.", "Under Bot Token Scopes, add the scopes selected below. Add user scopes only if you need them.", "Save changes."],
    },
    s4: {
      substeps: ["Event Subscriptions: subscribe to bot events (for example message.im) only if your agent reacts to Slack activity.", "Token rotation is opt-in and needs the redirect URL set first."],
    },
    s5: { substeps: ["Click Install to Workspace (or run your own OAuth flow).", "Call auth.test to check the token.", "Call chat.postMessage to send a test message."] },
    s6: { substeps: ["Open Manage Distribution.", "Complete the checklist.", "Click Activate Public Distribution and share the install URL."] },
    s7: { actionLabel: "Open Marketplace review guide" },
  },
  notion: {
    n2: {
      actionLabel: "Open Notion integrations",
      manualReason: "Notion has no API for creating public connections, so this is done on the integrations page.",
      detail: "Create a public connection that uses OAuth.",
      substeps: ["Create a new connection and give it a name.", "Choose OAuth.", "Paste your redirect URIs.", "Set Installable in to Any workspace."],
    },
    n3: {
      detail: "Choose only the capabilities selected below, then copy your credentials.",
      substeps: ["Open the Configuration tab.", "Tick only the capabilities selected below.", "Copy the client ID and secret into your secret manager."],
    },
    n4: { substeps: ["Run the OAuth flow.", "In the page picker, select at least one page.", "Call /v1/search to confirm access."] },
    n5: { substeps: ["Open Listings and create a listing.", "Add the name, description, category and images, linked to the public connection.", "Submit for review."] },
  },
  canva: {
    c1: { substeps: ["Open Account settings, then Login & security.", "Turn on multi-factor authentication."] },
    c2: {
      actionLabel: "Open Developer Portal",
      manualReason: "Canva has no API for creating apps, so this is done in the Developer Portal.",
      detail: "Create the app and choose who can use it.",
      substeps: ["In Your apps, click Create an app.", "For a public app, choose Anyone on Canva.", "Accept the Developer Terms."],
    },
    c3: { substeps: ["Open Outside Canva, then Start integrating.", "Confirm Canva REST APIs is on.", "Under Credentials, click Generate secret and store it right away."] },
    c4: {
      detail: "Tick the scopes selected below, then add your redirect URL.",
      substeps: ["Under Configuration → Scopes, tick the scopes selected below (and match Composio's request).", "Under Outside Canva → Redirect URLs, add your redirect URL.", "Optionally set Return navigation."],
    },
    c5: { substeps: ["Use code_challenge_method=S256 and keep the verifier server-side.", "Call GET /v1/users/me to confirm it works."] },
    c6: { substeps: ["Complete the listing details.", "Add testing instructions with a reviewer login.", "Agree to the terms and submit. Review happens on a Jira Service Desk ticket."] },
  },
  instagram: {
    i2: { actionLabel: "Open Meta for Developers" },
    i3: {
      actionLabel: "Create Meta app",
      manualReason: "Meta has no public API for creating apps, so this is done in the App Dashboard.",
      detail: "Create a Business-type app and add the Instagram product.",
      substeps: ["Click Create app, choose Other, then Business.", "Add the Instagram product and click Set up.", "Check that API setup with Instagram login was added."],
    },
    i4: { substeps: ["Open App settings, then Basic.", "Connect your business portfolio.", "Complete Business Verification."] },
    i5: { substeps: ["Under App roles, add a public professional Instagram account as a tester.", "Open Set up Instagram business login.", "Add your OAuth redirect URI, deauthorize callback URL and data deletion URL."] },
    i6: { substeps: ["Sign in as the tester.", "Exchange the code (valid for 1 hour, single use) for a token.", "Convert it to a long-lived token and call /me."] },
    i7: { actionLabel: "Open App Review docs", substeps: ["For each permission, write a unique usage description.", "Record a 1080p+ screencast of the full flow in English.", "Add test instructions and answer the data handling questions."] },
  },
};
