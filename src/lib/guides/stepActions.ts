import type { Step } from "../types";

// Per-step presentation for the library guides: a button named for the page it opens, numbered
// sub-steps instead of "A → B → C" paths, and which steps Composio Agent can do itself.
type StepAction = Partial<Pick<Step, "actionLabel" | "form" | "substeps" | "detail" | "owner" | "agentCan" | "agentCommands" | "agentNeeds" | "manualReason" | "url" | "automation">>;

export const STEP_ACTIONS: Record<string, Record<string, StepAction>> = {
  gmail: {
    g2: {
      actionLabel: "Create project",
      form: [
        { label: "Project name", value: "{projectName}", key: "projectName" },
        { label: "Project ID", value: "{projectId}", key: "projectId" },
        { label: "Location", value: "No organization (or your organization)", pick: true },
      ],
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
        howTo: ["Click Open New Project page above and fill in the fields from the table. To set the project ID, click Edit under the project name. If Google says it's taken, change it here first.", "Click Create. When the project appears, mark this step done."],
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
      form: [
        { label: "App name", value: "{appName}", key: "appName" },
        { label: "User support email", value: "{supportEmail|<your email>}", key: "supportEmail", ask: "Which email should users see as the support contact on the consent screen? It has to be your Google account's email or a Google Group you manage." },
        { label: "Audience", value: "External", pick: true },
        { label: "Contact information: Email addresses", value: "{contactEmail|<email for Google's notices>}", key: "contactEmail", ask: "Which email should Google send notices about this project to?" },
        { label: "Google API Services: User Data Policy", value: "Tick I agree", pick: true },
      ],
      manualReason: "Google has no public API for the consent screen, scopes or OAuth clients (outside IAP), so this stays in the console.",
      detail: "Google won't open Branding, Audience or Clients until you run its Get started setup for the project.",
      automation: {
        fields: [{ key: "appName", label: "App name", default: "{suggestedAppName}", hint: "Shown on the consent screen. Don't include Google or other brand names." }],
        open: { label: "Open Google Auth Platform", url: "https://console.cloud.google.com/auth/overview?project={projectId|}" },
        howTo: [
          "Click Open Google Auth Platform above, then Get started.",
          "Fill in each section from the table, clicking Next between them. Internal only appears for Google Workspace accounts, so use External with a personal Gmail account.",
          "Click Create. When the overview shows your app, mark this step done.",
        ],
        result: "Google Auth Platform set up for {appName}",
        produces: ["appName"],
      },
    },
    g4: {
      actionLabel: "Open Audience",
      manualReason: "Google has no public API for the consent screen, scopes or OAuth clients (outside IAP), so this stays in the console.",
      detail: "Keep the app in Testing for now and list who may sign in, starting with you.",
      form: [
        { label: "Publishing status", value: "Testing (leave as is)", pick: true },
        { label: "Test users: Add users", value: "{testUserEmail|<Google account you'll test with>}", key: "testUserEmail", ask: "Which Google account will you sign in with to test? I'll add it to the table." },
      ],
      substeps: ["Under Test users, click Add users, paste the email from the table, then click Save."],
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
      form: [
        { label: "Application type", value: "Web application", pick: true },
        { label: "Name", value: "{displayAppName} web client" },
        { label: "Authorized redirect URIs", value: "{redirectUrl}", key: "redirectUrl", ask: "What's the callback (redirect) URL from your Composio auth config for this app? Paste it here and I'll add it to the table." },
      ],
      substeps: [
        "Click Create client and fill in the fields from the table.",
        "If the console asks whether this client is used by an AI agent, answer accurately.",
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
      form: [
        { label: "App name", value: "{appName}", key: "appName" },
        { label: "Redirect URL", value: "{redirectUrl}", key: "redirectUrl", ask: "What's the callback (redirect) URL from your Composio auth config for this app? Paste it here and I'll add it to the table." },
        { label: "Pick a workspace", value: "Your development workspace", pick: true },
      ],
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
        howTo: ["Click Open Slack with this manifest above. The manifest already has the values from the table and your scopes.", "Pick your development workspace, review, and click Create. Then mark this step done."],
        result: "{appName} created with {scopeCount} bot scopes and your redirect URL",
        produces: ["appName", "redirectUrl"],
        files: [{ name: "manifest.json", content: "{manifestPretty}" }],
      },
      substeps: ["Click Create New App.", "Choose From scratch (or From a manifest).", "Name the app and pick your development workspace."],
    },
    s3: {
      actionLabel: "Open OAuth & Permissions",
      url: "https://api.slack.com/apps",
      detail: "Add your redirect URL and the scopes selected below. If Composio Agent created the app from a manifest, these are already set: just check them.",
      form: [
        { label: "Redirect URLs", value: "{redirectUrl}", key: "redirectUrl", ask: "What's the callback (redirect) URL from your Composio auth config for this app? Paste it here and I'll add it to the table." },
        { label: "Bot Token Scopes", value: "The scopes selected below", pick: true },
      ],
      substeps: ["Open your app, then OAuth & Permissions.", "Add the values from the table, then save. Add user scopes only if you need them."],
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
      form: [
        { label: "Name", value: "{displayAppName}" },
        { label: "Type", value: "Public (OAuth)", pick: true },
        { label: "Redirect URIs", value: "{redirectUrl}", key: "redirectUrl", ask: "What's the callback (redirect) URL from your Composio auth config for this app? Paste it here and I'll add it to the table." },
        { label: "Installable in", value: "Any workspace", pick: true },
        { label: "Website", value: "{homepageUrl|<your website>}", key: "homepageUrl", ask: "What's your company or product website? Notion shows it on the install screen." },
        { label: "Privacy policy URL", value: "{privacyUrl|<your privacy policy URL>}", key: "privacyUrl", ask: "What's the URL of your privacy policy?" },
        { label: "Terms of use URL", value: "{termsUrl|<your terms of use URL>}", key: "termsUrl", ask: "What's the URL of your terms of use?" },
        { label: "Support email", value: "{supportEmail|<your support email>}", key: "supportEmail", ask: "Which email should users contact for support?" },
      ],
      substeps: ["Create a new connection and fill in the fields from the table.", "Save, then copy the client ID and secret."],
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
      form: [
        { label: "App name", value: "{displayAppName}" },
        { label: "Who can use your app", value: "Anyone on Canva (public app)", pick: true },
        { label: "Developer Terms", value: "Accept", pick: true },
      ],
      substeps: ["In Your apps, click Create an app and fill in the fields from the table."],
    },
    c3: { substeps: ["Open Outside Canva, then Start integrating.", "Confirm Canva REST APIs is on.", "Under Credentials, click Generate secret and store it right away."] },
    c4: {
      detail: "Tick the scopes selected below, then add your redirect URL.",
      form: [
        { label: "Scopes", value: "The scopes selected below", pick: true },
        { label: "Redirect URLs", value: "{redirectUrl}", key: "redirectUrl", ask: "What's the callback (redirect) URL from your Composio auth config for this app? Paste it here and I'll add it to the table." },
      ],
      substeps: ["Under Configuration, open Scopes and tick the scopes from the table.", "Under Outside Canva, open Redirect URLs and add the URL from the table."],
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
      form: [
        { label: "Use case", value: "Other", pick: true },
        { label: "App type", value: "Business", pick: true },
        { label: "App name", value: "{displayAppName}" },
        { label: "App contact email", value: "{contactEmail|<your email>}", key: "contactEmail", ask: "Which email should Meta use to contact you about this app?" },
      ],
      substeps: ["Click Create app and fill in each screen from the table.", "Add the Instagram product and click Set up."],
    },
    i4: { substeps: ["Open App settings, then Basic.", "Connect your business portfolio.", "Complete Business Verification."] },
    i5: {
      form: [
        { label: "OAuth redirect URIs", value: "{redirectUrl}", key: "redirectUrl", ask: "What's the callback (redirect) URL from your Composio auth config for this app? Paste it here and I'll add it to the table." },
        { label: "Deauthorize callback URL", value: "{deauthUrl|<your deauthorize callback URL>}", key: "deauthUrl", ask: "Which URL should Meta call when someone removes your app? (Your deauthorize callback.)" },
        { label: "Data deletion request URL", value: "{dataDeletionUrl|<your data deletion URL>}", key: "dataDeletionUrl", ask: "Which URL handles data deletion requests from Meta?" },
      ],
      substeps: ["Under App roles, add a public professional Instagram account as a tester.", "Open Set up Instagram business login and paste the values from the table."],
    },
    i6: { substeps: ["Sign in as the tester.", "Exchange the code (valid for 1 hour, single use) for a token.", "Convert it to a long-lived token and call /me."] },
    i7: { actionLabel: "Open App Review docs", substeps: ["For each permission, write a unique usage description.", "Record a 1080p+ screencast of the full flow in English.", "Add test instructions and answer the data handling questions."] },
  },
};
