import type { Prerequisite } from "../types";

// Prerequisites for the library guides, with when each one applies, so the page can work out
// which ones this developer needs (from their audience and selected scopes) and ask about the rest.
// Things the guide helps create (like the Google Cloud project) aren't prerequisites.
export const PREREQS: Record<string, Prerequisite[]> = {
  gmail: [
    { item: "A Google account", why: "It will own the Cloud project and OAuth client. Step 1 creates the project with you.", requirement: "required" },
    { item: "A domain you own, verified in Google Search Console", why: "Brand verification checks your homepage and privacy policy on a verified domain.", requirement: "conditional", condition: "Going to production for external users", when: { external: true }, evidence: ["g-restricted", "g-homepage"] },
    { item: "A public homepage and privacy policy on that domain", why: "Reviewed during brand verification. Can't redirect or sit behind a login.", requirement: "conditional", condition: "Going to production for external users", when: { external: true }, evidence: ["g-homepage"] },
    { item: "An unlisted YouTube demo video", why: "Shows the consent screen and how each sensitive or restricted scope is used.", requirement: "conditional", condition: "Sensitive or restricted scopes in production", when: { external: true, scopes: ["sensitive", "restricted"] }, evidence: ["g-restricted"] },
    { item: "Budget and time for a CASA security assessment", why: "Required for restricted scopes when Gmail data is stored on or passes through your servers.", requirement: "conditional", condition: "Restricted scopes with Gmail data on your servers", when: { external: true, scopes: ["restricted"], ask: { key: "q_gmailServerData", question: "Will Gmail data be stored on, or pass through, your own servers (not only Composio's)? Answer yes or no." } }, evidence: ["g-restricted", "g-faq"] },
  ],
  slack: [
    { item: "A Slack workspace where you can install apps", why: "You create and test the app there.", requirement: "required" },
    { item: "An HTTPS redirect URL", why: "Needed before other workspaces can install your app.", requirement: "conditional", condition: "Other workspaces will install it", when: { external: true } },
    { item: "10 or more active workspace installs", why: "Slack Marketplace only accepts apps with real installs.", requirement: "conditional", condition: "Listing in the Slack Marketplace", when: { external: true, ask: { key: "q_slackMarketplace", question: "Do you plan to list the app in the Slack Marketplace? Answer yes or no." } } },
    { item: "Landing page, privacy policy and support page", why: "Required for a Marketplace listing.", requirement: "conditional", condition: "Listing in the Slack Marketplace", when: { external: true, ask: { key: "q_slackMarketplace", question: "Do you plan to list the app in the Slack Marketplace? Answer yes or no." } } },
  ],
  notion: [
    { item: "A Notion workspace you own or admin", why: "Public connections are created from a workspace's integrations page.", requirement: "required" },
    { item: "Your final redirect URI", why: "Notion asks for it when you create the public connection. With Composio, it's the callback URL from your auth config.", requirement: "required" },
    { item: "A Marketplace profile", why: "Only needed to list the connection in Notion's Marketplace.", requirement: "conditional", condition: "Listing in Notion's Marketplace", when: { external: true, ask: { key: "q_notionMarketplace", question: "Do you plan to list the connection in Notion's Marketplace? Answer yes or no." } } },
  ],
  canva: [
    { item: "A Canva account with multi-factor authentication on", why: "The Developer Portal requires MFA.", requirement: "required" },
    { item: "A Canva Enterprise plan", why: "Private apps (only for your own team) need Enterprise.", requirement: "conditional", condition: "Private app for your own team", when: { internal: true } },
    { item: "A production redirect URL (not localhost)", why: "Canva's review rejects localhost redirects.", requirement: "conditional", condition: "Submitting a public app for review", when: { external: true } },
    { item: "Reviewer test account credentials", why: "Canva's reviewers sign in to your product to test it.", requirement: "conditional", condition: "Submitting a public app for review", when: { external: true } },
  ],
  instagram: [
    { item: "A Meta developer account", why: "You create the app in Meta's App Dashboard.", requirement: "required" },
    { item: "An Instagram professional account (Business or Creator), public, to test with", why: "The API only works with professional accounts.", requirement: "required" },
    { item: "A verified business portfolio", why: "Business Verification is required before Advanced Access for other people's accounts.", requirement: "conditional", condition: "Other people's accounts will connect", when: { external: true } },
    { item: "Privacy policy URL, 1024×1024 app icon, category and business email", why: "App Review won't start without them.", requirement: "conditional", condition: "App Review", when: { external: true } },
    { item: "A publicly reachable web app", why: "Reviewers must be able to use your app end to end.", requirement: "conditional", condition: "App Review", when: { external: true } },
  ],
};
