import type { CatalogApp } from "./types";

// 100 popular apps that support OAuth 2.0 for third-party access.
// Drafted for this project; auth methods reflect the provider's public docs at a glance and
// should be re-checked by the agent before relying on them.
type Row = [name: string, domain: string, category: string, auth: string, slug?: string];

const rows: Row[] = [
  // Communication
  ["Gmail", "gmail.com", "Communication", "OAuth2", "gmail"],
  ["Slack", "slack.com", "Communication", "OAuth2", "slack"],
  ["Microsoft Outlook", "outlook.com", "Communication", "OAuth2"],
  ["Microsoft Teams", "teams.microsoft.com", "Communication", "OAuth2"],
  ["Discord", "discord.com", "Communication", "OAuth2,Bot Token"],
  ["Zoom", "zoom.us", "Communication", "OAuth2"],
  ["Webex", "webex.com", "Communication", "OAuth2"],
  ["Intercom", "intercom.com", "Communication", "OAuth2,API Key"],
  ["Front", "front.com", "Communication", "OAuth2,API Key"],
  ["Twilio", "twilio.com", "Communication", "OAuth2,API Key"],
  ["Calendly", "calendly.com", "Communication", "OAuth2,API Key"],
  ["Mailchimp", "mailchimp.com", "Marketing", "OAuth2,API Key"],
  // Social
  ["Instagram", "instagram.com", "Social & Creator", "OAuth2", "instagram"],
  ["Facebook Pages", "facebook.com", "Social & Creator", "OAuth2"],
  ["LinkedIn", "linkedin.com", "Social & Creator", "OAuth2"],
  ["X (Twitter)", "x.com", "Social & Creator", "OAuth2"],
  ["YouTube", "youtube.com", "Social & Creator", "OAuth2"],
  ["TikTok", "tiktok.com", "Social & Creator", "OAuth2"],
  ["Pinterest", "pinterest.com", "Social & Creator", "OAuth2"],
  ["Reddit", "reddit.com", "Social & Creator", "OAuth2"],
  ["Threads", "threads.net", "Social & Creator", "OAuth2"],
  ["Spotify", "spotify.com", "Social & Creator", "OAuth2"],
  ["Twitch", "twitch.tv", "Social & Creator", "OAuth2"],
  // Productivity
  ["Notion", "notion.so", "Productivity", "OAuth2,API Key,DCR OAuth", "notion"],
  ["Google Calendar", "calendar.google.com", "Productivity", "OAuth2"],
  ["Google Drive", "drive.google.com", "Productivity", "OAuth2"],
  ["Google Docs", "docs.google.com", "Productivity", "OAuth2"],
  ["Google Sheets", "sheets.google.com", "Productivity", "OAuth2"],
  ["Microsoft OneDrive", "onedrive.live.com", "Productivity", "OAuth2"],
  ["Dropbox", "dropbox.com", "Productivity", "OAuth2"],
  ["Box", "box.com", "Productivity", "OAuth2"],
  ["Evernote", "evernote.com", "Productivity", "OAuth1"],
  ["Todoist", "todoist.com", "Productivity", "OAuth2,API Key"],
  ["Airtable", "airtable.com", "Productivity", "OAuth2,API Key"],
  ["Coda", "coda.io", "Productivity", "API Key"],
  ["Miro", "miro.com", "Productivity", "OAuth2"],
  ["Dropbox Sign", "sign.dropbox.com", "Productivity", "OAuth2,API Key"],
  ["DocuSign", "docusign.com", "Productivity", "OAuth2"],
  ["Typeform", "typeform.com", "Productivity", "OAuth2,API Key"],
  ["Google Forms", "forms.google.com", "Productivity", "OAuth2"],
  // Design
  ["Canva", "canva.com", "Design & Media", "OAuth2,DCR OAuth", "canva"],
  ["Figma", "figma.com", "Design & Media", "OAuth2,API Key"],
  ["Adobe Creative Cloud", "adobe.com", "Design & Media", "OAuth2"],
  ["Webflow", "webflow.com", "Design & Media", "OAuth2,API Key"],
  ["Vimeo", "vimeo.com", "Design & Media", "OAuth2"],
  ["Loom", "loom.com", "Design & Media", "OAuth2"],
  // Project management
  ["Asana", "asana.com", "Project Management", "OAuth2,API Key"],
  ["Trello", "trello.com", "Project Management", "OAuth1,API Key"],
  ["Jira", "atlassian.com/software/jira", "Project Management", "OAuth2,API Key"],
  ["Confluence", "atlassian.com/software/confluence", "Project Management", "OAuth2,API Key"],
  ["Linear", "linear.app", "Project Management", "OAuth2,API Key"],
  ["ClickUp", "clickup.com", "Project Management", "OAuth2,API Key"],
  ["Monday.com", "monday.com", "Project Management", "OAuth2,API Key"],
  ["Basecamp", "basecamp.com", "Project Management", "OAuth2"],
  ["Smartsheet", "smartsheet.com", "Project Management", "OAuth2,API Key"],
  ["Wrike", "wrike.com", "Project Management", "OAuth2"],
  // Developer
  ["GitHub", "github.com", "Developer Tools", "OAuth2,API Key"],
  ["GitLab", "gitlab.com", "Developer Tools", "OAuth2,API Key"],
  ["Bitbucket", "bitbucket.org", "Developer Tools", "OAuth2"],
  ["Vercel", "vercel.com", "Developer Tools", "OAuth2,API Key"],
  ["Netlify", "netlify.com", "Developer Tools", "OAuth2,API Key"],
  ["Heroku", "heroku.com", "Developer Tools", "OAuth2,API Key"],
  ["DigitalOcean", "digitalocean.com", "Developer Tools", "OAuth2,API Key"],
  ["Sentry", "sentry.io", "Developer Tools", "OAuth2,API Key"],
  ["PagerDuty", "pagerduty.com", "Developer Tools", "OAuth2,API Key"],
  ["Datadog", "datadoghq.com", "Developer Tools", "OAuth2,API Key"],
  ["Supabase", "supabase.com", "Developer Tools", "OAuth2,API Key"],
  ["Snowflake", "snowflake.com", "Data & Analytics", "OAuth2,Basic"],
  ["Google BigQuery", "cloud.google.com/bigquery", "Data & Analytics", "OAuth2"],
  ["Google Analytics", "analytics.google.com", "Data & Analytics", "OAuth2"],
  ["Mixpanel", "mixpanel.com", "Data & Analytics", "OAuth2,API Key"],
  ["Amplitude", "amplitude.com", "Data & Analytics", "API Key"],
  // CRM & sales
  ["Salesforce", "salesforce.com", "Sales & CRM", "OAuth2"],
  ["HubSpot", "hubspot.com", "Sales & CRM", "OAuth2,API Key"],
  ["Pipedrive", "pipedrive.com", "Sales & CRM", "OAuth2,API Key"],
  ["Zoho CRM", "zoho.com/crm", "Sales & CRM", "OAuth2"],
  ["Microsoft Dynamics 365", "dynamics.microsoft.com", "Sales & CRM", "OAuth2"],
  ["Close", "close.com", "Sales & CRM", "OAuth2,API Key"],
  ["Attio", "attio.com", "Sales & CRM", "OAuth2,API Key"],
  ["Apollo", "apollo.io", "Sales & CRM", "OAuth2,API Key"],
  ["Outreach", "outreach.io", "Sales & CRM", "OAuth2"],
  ["Gong", "gong.io", "Sales & CRM", "OAuth2,API Key"],
  // Support
  ["Zendesk", "zendesk.com", "Customer Support", "OAuth2,API Key"],
  ["Freshdesk", "freshdesk.com", "Customer Support", "API Key"],
  ["Help Scout", "helpscout.com", "Customer Support", "OAuth2"],
  ["ServiceNow", "servicenow.com", "Customer Support", "OAuth2,Basic"],
  // Commerce & finance
  ["Shopify", "shopify.com", "Commerce & Payments", "OAuth2"],
  ["Stripe", "stripe.com", "Commerce & Payments", "OAuth2,API Key"],
  ["PayPal", "paypal.com", "Commerce & Payments", "OAuth2"],
  ["Square", "squareup.com", "Commerce & Payments", "OAuth2"],
  ["WooCommerce", "woocommerce.com", "Commerce & Payments", "API Key"],
  ["Etsy", "etsy.com", "Commerce & Payments", "OAuth2"],
  ["QuickBooks", "quickbooks.intuit.com", "Finance & Accounting", "OAuth2"],
  ["Xero", "xero.com", "Finance & Accounting", "OAuth2"],
  ["FreshBooks", "freshbooks.com", "Finance & Accounting", "OAuth2"],
  ["Brex", "brex.com", "Finance & Accounting", "OAuth2,API Key"],
  // HR
  ["Gusto", "gusto.com", "HR & Recruiting", "OAuth2"],
  ["BambooHR", "bamboohr.com", "HR & Recruiting", "OAuth2,API Key"],
  ["Greenhouse", "greenhouse.io", "HR & Recruiting", "OAuth2,API Key"],
  ["Workday", "workday.com", "HR & Recruiting", "OAuth2"],
];

const slugify = (s: string) =>
  s.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const GUIDE_DIFFICULTY: Record<string, CatalogApp["difficulty"]> = {
  gmail: 4,
  instagram: 5,
  notion: 2,
  canva: 3,
  slack: 2,
};

export const catalog: CatalogApp[] = rows.map(([name, domain, category, auth, slug]) => {
  const s = slug ?? slugify(name);
  return {
    slug: s,
    name,
    domain,
    category,
    auth: auth.split(","),
    guide: Boolean(slug),
    difficulty: GUIDE_DIFFICULTY[s],
  };
});

export const categories = Array.from(new Set(catalog.map((a) => a.category)));

export function findApp(slug: string) {
  return catalog.find((a) => a.slug === slug);
}

export function matchApp(query: string) {
  const q = query.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  return catalog.find(
    (a) => a.name.toLowerCase() === q || a.slug === q || a.domain === q || a.domain.split("/")[0] === q,
  );
}
