import type { Capability } from "../types";

/**
 * Composio toolkit coverage per app: which Composio tools each capability unlocks, plus capabilities
 * for the remaining tools. Tool lists come from docs.composio.dev/toolkits/<app> (retrieved 2026-12-08);
 * the tool → scope mapping is ours, matched to each provider API method's documented scope.
 */
type Toolkit = { total: number; source: string; tools: Record<string, string[]>; extra: Capability[] };

const G = "https://www.googleapis.com/auth/";

export const TOOLKITS: Record<string, Toolkit> = {
  gmail: {
    total: 63,
    source: "https://docs.composio.dev/toolkits/gmail",
    tools: {
      send: ["SEND_EMAIL", "REPLY_TO_THREAD"],
      read: ["FETCH_EMAILS", "FETCH_MESSAGE_BY_MESSAGE_ID", "FETCH_MESSAGE_BY_THREAD_ID", "GET_ATTACHMENT", "LIST_THREADS", "LIST_MESSAGES", "LIST_HISTORY", "GET_PROFILE", "STOP_WATCH"],
      draft: ["CREATE_EMAIL_DRAFT", "UPDATE_DRAFT", "GET_DRAFT", "LIST_DRAFTS", "SEND_DRAFT", "DELETE_DRAFT"],
      modify: ["ADD_LABEL_TO_EMAIL", "REMOVE_LABEL", "BATCH_MODIFY_MESSAGES", "MODIFY_THREAD_LABELS", "MOVE_TO_TRASH", "MOVE_THREAD_TO_TRASH", "UNTRASH_MESSAGE", "UNTRASH_THREAD"],
      labels: ["CREATE_LABEL", "GET_LABEL", "LIST_LABELS", "PATCH_LABEL", "UPDATE_LABEL", "DELETE_LABEL"],
      settings: ["CREATE_FILTER", "DELETE_FILTER", "GET_FILTER", "LIST_FILTERS", "GET_VACATION_SETTINGS", "UPDATE_VACATION_SETTINGS", "GET_LANGUAGE_SETTINGS", "UPDATE_LANGUAGE_SETTINGS", "SETTINGS_GET_IMAP", "UPDATE_IMAP_SETTINGS", "SETTINGS_GET_POP", "UPDATE_POP_SETTINGS", "GET_AUTO_FORWARDING", "LIST_FORWARDING_ADDRESSES", "LIST_SEND_AS", "SETTINGS_SEND_AS_GET", "UPDATE_SEND_AS", "PATCH_SEND_AS", "LIST_SMIME_INFO", "LIST_CSE_IDENTITIES", "LIST_CSE_KEYPAIRS"],
    },
    extra: [
      { id: "forward", action: "Forward emails", scopes: [`${G}gmail.readonly`, `${G}gmail.send`], sensitivity: "restricted", approvalImpact: "Needs reading the original message, so restricted scope verification + assessment.", tools: ["FORWARD_MESSAGE"] },
      { id: "insert", action: "Import or insert messages into the mailbox", scopes: [`${G}gmail.insert`], sensitivity: "restricted", approvalImpact: "Restricted scope verification + assessment.", tools: ["IMPORT_MESSAGE", "INSERT_MESSAGE"] },
      { id: "sharing", action: "Create send-as aliases or set up auto-forwarding", scopes: [`${G}gmail.settings.sharing`], sensitivity: "restricted", approvalImpact: "Restricted scope verification + assessment. Workspace admins may also restrict it.", tools: [] },
      { id: "fullaccess", action: "Permanently delete emails (skips trash)", scopes: ["https://mail.google.com/"], sensitivity: "restricted", approvalImpact: "Full mailbox access. Google rejects it unless you truly need permanent delete or IMAP/SMTP; use Move to trash instead.", tools: ["BATCH_DELETE_MESSAGES", "DELETE_MESSAGE", "DELETE_THREAD"] },
      { id: "contacts", action: "Read contacts and look up people", scopes: [`${G}contacts.readonly`, `${G}contacts.other.readonly`, `${G}directory.readonly`], sensitivity: "sensitive", approvalImpact: "Sensitive scope verification (People API). Enable the People API in your project too.", tools: ["GET_CONTACTS", "GET_PEOPLE", "SEARCH_PEOPLE"] },
      { id: "contacts_write", action: "Update contacts", scopes: [`${G}contacts`], sensitivity: "sensitive", approvalImpact: "Sensitive scope verification (People API).", tools: ["UPDATE_CONTACT"] },
      { id: "identity", action: "Identify the signed-in account", scopes: ["openid", `${G}userinfo.email`], sensitivity: "basic", approvalImpact: "Non-sensitive.", tools: ["WHO_AM_I"] },
    ],
  },
  slack: {
    total: 171,
    source: "https://docs.composio.dev/toolkits/slack",
    tools: {
      post: ["CHAT_POST_MESSAGE", "SEND_MESSAGE", "SEND_EPHEMERAL_MESSAGE", "SEND_ME_MESSAGE", "UPDATES_A_SLACK_MESSAGE", "DELETES_A_MESSAGE_FROM_A_CHAT", "SCHEDULE_MESSAGE", "LIST_SCHEDULED_MESSAGES", "DELETE_SCHEDULED_MESSAGE", "RETRIEVE_MESSAGE_PERMALINK_URL"],
      channels: ["FIND_CHANNELS", "LIST_ALL_CHANNELS", "LIST_CONVERSATIONS", "RETRIEVE_CONVERSATION_INFORMATION", "RETRIEVE_CONVERSATION_MEMBERS_LIST", "GET_CHANNEL_CONVERSATION_PREFERENCES"],
      history: ["FETCH_CONVERSATION_HISTORY", "FETCH_MESSAGE_THREAD_FROM_A_CONVERSATION", "LIST_UNREAD_CHANNEL_MESSAGES", "GET_UNREAD_MESSAGES_FROM_USER", "SET_READ_CURSOR_IN_A_CONVERSATION"],
      dms: ["OPEN_DM", "CLOSE_DM"],
      users: ["FIND_USERS", "FIND_USER_BY_EMAIL_ADDRESS", "LIST_ALL_USERS", "LIST_WORKSPACE_USERS", "RETRIEVE_DETAILED_USER_INFORMATION", "RETRIEVE_USER_PROFILE_INFORMATION", "GET_USER_PRESENCE", "GET_TEAM_PROFILE", "GET_BOT_USER", "RETRIEVE_A_USER_S_IDENTITY_DETAILS"],
      files: ["UPLOAD_OR_CREATE_A_FILE_IN_SLACK", "RESERVE_FILE_UPLOAD", "COMPLETE_EXTERNAL_FILE_UPLOAD", "DOWNLOAD_SLACK_FILE", "LIST_FILES_WITH_FILTERS_IN_SLACK", "RETRIEVE_DETAILED_INFORMATION_ABOUT_A_FILE", "DELETE_FILE", "DELETE_FILE_COMMENT", "ENABLE_PUBLIC_SHARING_OF_A_FILE", "REVOKE_FILE_PUBLIC_SHARING"],
      search: ["SEARCH_MESSAGES", "SEARCH_FILES", "SEARCH_ALL", "ASSISTANT_SEARCH_CONTEXT", "ASSISTANT_SEARCH_INFO"],
    },
    extra: [
      { id: "manage_channels", action: "Create, archive and manage channels and members", scopes: ["channels:manage", "channels:join", "groups:write"], sensitivity: "basic", approvalImpact: "Standard scopes. Marketplace review checks you need them.", tools: ["CREATE_CHANNEL", "CREATE_CHANNEL_BASED_CONVERSATION", "ARCHIVE_CONVERSATION", "UNARCHIVE_CHANNEL", "RENAME_CONVERSATION", "SET_CONVERSATION_PURPOSE", "SET_THE_TOPIC_OF_A_CONVERSATION", "INVITE_USER_TO_CHANNEL", "INVITE_USERS_TO_A_SLACK_CHANNEL", "REMOVE_USER_FROM_CONVERSATION", "JOIN_AN_EXISTING_CONVERSATION", "LEAVE_A_CONVERSATION", "LEAVE_CONVERSATION", "CONVERT_CHANNEL_TO_PRIVATE", "SET_CONVERSATION_PREFS", "DELETE_CHANNEL"] },
      { id: "reactions", action: "Add, remove and read reactions", scopes: ["reactions:read", "reactions:write"], sensitivity: "basic", approvalImpact: "Standard scopes.", tools: ["ADD_REACTION_TO_AN_ITEM", "REMOVE_REACTION_FROM_ITEM", "FETCH_ITEM_REACTIONS", "LIST_USER_REACTIONS"] },
      { id: "pins", action: "Pin and unpin messages", scopes: ["pins:read", "pins:write"], sensitivity: "basic", approvalImpact: "Standard scopes.", tools: ["PIN_ITEM", "UNPIN_ITEM", "LIST_PINNED_ITEMS"] },
      { id: "stars", action: "Save items for later (stars)", scopes: ["stars:read", "stars:write (user token)"], sensitivity: "basic", approvalImpact: "User-token scopes: each user authorizes for themselves.", tools: ["ADD_STAR", "REMOVE_STAR", "LIST_STARRED_ITEMS"] },
      { id: "reminders", action: "Create and manage reminders", scopes: ["reminders:read", "reminders:write (user token)"], sensitivity: "basic", approvalImpact: "User-token scopes.", tools: ["CREATE_A_REMINDER", "DELETE_REMINDER", "GET_REMINDER", "LIST_REMINDERS"] },
      { id: "canvases", action: "Create, read and edit canvases", scopes: ["canvases:read", "canvases:write"], sensitivity: "basic", approvalImpact: "Standard scopes.", tools: ["CREATE_CANVAS", "EDIT_CANVAS", "DELETE_CANVAS", "GET_CANVAS", "LIST_CANVASES", "LOOKUP_CANVAS_SECTIONS"] },
      { id: "lists", action: "Create and edit Slack lists", scopes: ["lists:read", "lists:write"], sensitivity: "basic", approvalImpact: "Standard scopes.", tools: ["CREATE_SLACK_LIST", "UPDATE_SLACK_LIST", "CREATE_SLACK_LIST_ITEM", "UPDATE_SLACK_LIST_ITEM", "GET_SLACK_LIST_ITEM", "LIST_SLACK_LIST_ITEMS", "DELETE_SLACK_LIST_ITEM", "DELETE_MULTIPLE_SLACK_LIST_ITEMS", "SET_SLACK_LIST_ACCESS", "DELETE_SLACK_LIST_ACCESS"] },
      { id: "usergroups", action: "Manage user groups", scopes: ["usergroups:read", "usergroups:write"], sensitivity: "basic", approvalImpact: "Standard scopes. Some workspaces limit who can edit groups.", tools: ["CREATE_USER_GROUP", "UPDATE_USER_GROUP", "UPDATE_USER_GROUP_MEMBERS", "LIST_USER_GROUPS", "LIST_USER_GROUP_MEMBERS", "ENABLE_USER_GROUP", "DISABLE_USER_GROUP"] },
      { id: "status", action: "Set status, profile, presence and Do Not Disturb", scopes: ["users.profile:write", "users:write", "dnd:read", "dnd:write (user token)"], sensitivity: "basic", approvalImpact: "User-token scopes.", tools: ["SET_STATUS", "SET_USER_PROFILE", "SET_PROFILE_PHOTO", "DELETE_USER_PROFILE_PHOTO", "SET_USER_PRESENCE", "MANUALLY_SET_USER_PRESENCE", "SET_USER_ACTIVE", "SET_DND_DURATION", "END_DND", "END_SNOOZE", "GET_USER_DND_STATUS", "RETRIEVE_CURRENT_USER_DND_STATUS"] },
      { id: "emoji", action: "List custom emoji", scopes: ["emoji:read"], sensitivity: "basic", approvalImpact: "Standard scope.", tools: ["LIST_CUSTOM_EMOJIS"] },
      { id: "calls", action: "Start and manage calls", scopes: ["calls:read", "calls:write"], sensitivity: "basic", approvalImpact: "Standard scopes.", tools: ["START_CALL", "END_CALL", "GET_CALL_INFO", "UPDATE_CALL_INFO", "ADD_CALL_PARTICIPANTS", "REMOVE_CALL_PARTICIPANTS"] },
      { id: "remote_files", action: "Share files stored outside Slack", scopes: ["remote_files:read", "remote_files:write", "remote_files:share"], sensitivity: "basic", approvalImpact: "Standard scopes.", tools: ["ADD_REMOTE_FILE", "GET_REMOTE_FILE", "LIST_REMOTE_FILES", "REMOVE_REMOTE_FILE", "SHARE_REMOTE_FILE", "UPDATE_REMOTE_FILE"] },
      { id: "unfurl", action: "Customize link previews", scopes: ["links:write"], sensitivity: "basic", approvalImpact: "Standard scope; also register your domains under Event Subscriptions.", tools: ["CUSTOMIZE_URL_UNFURL"] },
      { id: "team", action: "Read workspace info and check the connection", scopes: ["team:read"], sensitivity: "basic", approvalImpact: "Standard scope.", tools: ["FETCH_TEAM_INFO", "API_TEST", "TEST_AUTH", "WHO_AM_I", "GET_APP_PERMISSION_SCOPES", "RTM_CONNECT", "RTM_START"] },
      { id: "admin", action: "Enterprise Grid admin: workspaces, invites, apps, audit logs", scopes: ["admin.* (org admin)", "auditlogs:read"], sensitivity: "restricted", approvalImpact: "Org-level install by an Enterprise Grid admin only. Not available on regular workspaces.", tools: ["ADD_EMOJI", "ADD_EMOJI_ALIAS", "REMOVE_EMOJI", "RENAME_EMOJI", "LIST_ADMIN_EMOJI", "ADD_ENTERPRISE_USER_TO_WORKSPACE", "ADMIN_CONVERSATIONS_SEARCH", "CREATE_ENTERPRISE_TEAM", "GET_AUDIT_ACTION_TYPES", "GET_AUDIT_SCHEMAS", "READ_AUDIT_LOGS", "GET_WORKSPACE_CONNECTIONS_FOR_CHANNEL", "GET_WORKSPACE_SETTINGS", "INVITE_USER_TO_WORKSPACE", "LIST_ADMIN_APPS_APPROVED", "LIST_ADMIN_APPS_REQUESTS", "LIST_APPROVED_WORKSPACE_INVITE_REQUESTS", "LIST_AVAILABLE_WORKSPACES", "LIST_DENIED_WORKSPACE_INVITE_REQUESTS", "LIST_ENTERPRISE_TEAMS", "LIST_IDP_GROUPS_LINKED_TO_CHANNEL", "LIST_PENDING_WORKSPACE_INVITE_REQUESTS", "LIST_RESTRICTED_APPS", "LIST_WORKSPACE_ADMINS", "LIST_WORKSPACE_OWNERS", "REMOVE_USER_FROM_WORKSPACE", "RESET_USER_SESSIONS", "RESTRICT_APP_INSTALLATION", "SCIM_GET_CONFIG", "SET_ADMIN_USER", "SET_DEFAULT_CHANNELS", "SET_WORKSPACE_DESCRIPTION", "SET_WORKSPACE_ICON", "SET_WORKSPACE_NAME", "SET_WORKSPACE_OWNER", "SET_WORKSPACES_FOR_CHANNEL", "LIST_AUTH_TEAMS"] },
    ],
  },
  notion: {
    total: 62,
    source: "https://docs.composio.dev/toolkits/notion",
    tools: {
      read: ["SEARCH_NOTION_PAGE", "RETRIEVE_PAGE", "GET_PAGE_MARKDOWN", "GET_PAGE_PROPERTY_ACTION", "FETCH_DATA", "FETCH_DATABASE", "FETCH_ROW", "FETCH_BLOCK_CONTENTS", "FETCH_ALL_BLOCK_CONTENTS", "FETCH_BLOCK_METADATA", "QUERY_DATABASE", "QUERY_DATABASE_WITH_FILTER", "QUERY_DATA_SOURCE", "RETRIEVE_DATABASE_PROPERTY", "LIST_VIEWS", "RETRIEVE_VIEW", "GET_VIEW_QUERY_RESULTS", "LIST_DATA_SOURCE_TEMPLATES", "LIST_FILE_UPLOADS", "RETRIEVE_FILE_UPLOAD"],
      update: ["UPDATE_PAGE", "UPDATE_PAGE_MARKDOWN", "REPLACE_PAGE_CONTENT", "UPDATE_BLOCK", "DELETE_BLOCK", "ARCHIVE_NOTION_PAGE", "MOVE_PAGE", "UPDATE_ROW_DATABASE", "UPSERT_ROW_DATABASE", "UPDATE_SCHEMA_DATABASE", "UPDATE_VIEW", "DELETE_VIEW", "DELETE_VIEW_QUERY"],
      insert: ["CREATE_NOTION_PAGE", "ADD_PAGE_CONTENT", "ADD_MULTIPLE_PAGE_CONTENT", "APPEND_BLOCK_CHILDREN", "APPEND_CODE_BLOCKS", "APPEND_LAYOUT_BLOCKS", "APPEND_MEDIA_BLOCKS", "APPEND_TABLE_BLOCKS", "APPEND_TASK_BLOCKS", "APPEND_TEXT_BLOCKS", "CREATE_DATABASE", "INSERT_ROW_DATABASE", "INSERT_ROW_FROM_NL", "DUPLICATE_PAGE", "CREATE_VIEW", "CREATE_VIEW_QUERY", "CREATE_FILE_UPLOAD", "SEND_FILE_UPLOAD", "COMPLETE_FILE_UPLOAD"],
      comments: ["CREATE_COMMENT", "FETCH_COMMENTS", "RETRIEVE_COMMENT", "UPDATE_COMMENT"],
      users: ["LIST_USERS", "GET_ABOUT_USER", "GET_ABOUT_ME", "WHO_AM_I"],
    },
    extra: [],
  },
  canva: {
    total: 53,
    source: "https://docs.composio.dev/toolkits/canva",
    tools: {
      list: ["LIST_USER_DESIGNS", "FETCH_DESIGN_METADATA_AND_ACCESS_INFORMATION", "LIST_DESIGN_PAGES_WITH_PAGINATION", "GET_DESIGNS_DESIGNID_EXPORT_FORMATS"],
      export: ["CREATE_CANVA_DESIGN_EXPORT_JOB", "POST_EXPORTS", "GET_DESIGN_EXPORT_JOB_RESULT"],
      create: ["POST_DESIGNS", "CREATE_CANVA_DESIGN_WITH_OPTIONAL_ASSET", "CREATE_DESIGN_IMPORT_JOB", "RETRIEVE_DESIGN_IMPORT_JOB_STATUS", "POST_URL_IMPORTS", "GET_URL_IMPORTS_JOBID", "CREATE_DESIGN_RESIZE_JOB", "RETRIEVE_DESIGN_RESIZE_JOB_STATUS", "CREATE_DESIGN_MERGE_JOB", "GET_DESIGN_MERGE_JOB", "GET_DESIGN_GENERATION_JOB"],
      assets: ["CREATE_ASSET_UPLOAD_JOB", "CREATE_URL_ASSET_UPLOAD_JOB", "FETCH_ASSET_UPLOAD_JOB_STATUS", "GET_URL_ASSET_UPLOADS_JOBID", "RETRIEVE_ASSET_METADATA_BY_ID", "UPDATE_ASSET_S_NAME_AND_TAGS_BY_ID", "DELETE_ASSET_BY_ID"],
      templates: ["ACCESS_USER_SPECIFIC_BRAND_TEMPLATES_LIST", "RETRIEVE_BRAND_TEMPLATE_DATASET_DEFINITION", "RETRIEVE_CANVA_ENTERPRISE_BRAND_TEMPLATE_METADATA", "INITIATE_CANVA_DESIGN_AUTOFILL_JOB", "RETRIEVE_DESIGN_AUTOFILL_JOB_STATUS", "GET_DESIGN_DATASET"],
      comments: ["CREATE_COMMENT_REPLY_IN_DESIGN", "CREATE_DESIGN_COMMENT_IN_PREVIEW_API", "GET_DESIGNS_DESIGNID_COMMENTS_THREADID", "GET_DESIGN_COMMENT_REPLIES", "GET_DESIGN_COMMENT_REPLY", "POST_DESIGNS_DESIGNID_COMMENTS", "POST_DESIGNS_DESIGNID_COMMENTS_THREADID_REPLIES"],
      profile: ["FETCH_CURRENT_USER_DETAILS", "RETRIEVE_USER_PROFILE_DATA", "GET_USERS_ME_CAPABILITIES", "WHO_AM_I"],
    },
    extra: [
      { id: "folders", action: "Organize designs into folders", scopes: ["folder:read", "folder:write"], sensitivity: "basic", approvalImpact: "Standard scopes.", tools: ["LIST_FOLDER_ITEMS_BY_TYPE_WITH_SORTING", "MOVE_ITEM_TO_SPECIFIED_FOLDER", "POST_FOLDERS", "REMOVE_FOLDER_AND_MOVE_CONTENTS_TO_TRASH", "RETRIEVE_FOLDER_DETAILS_BY_ID", "UPDATE_FOLDER_DETAILS_BY_ID"] },
    ],
  },
  instagram: {
    total: 40,
    source: "https://docs.composio.dev/toolkits/instagram",
    tools: {
      profile: ["GET_USER_INFO", "GET_USER_MEDIA", "GET_IG_USER_MEDIA", "GET_IG_MEDIA", "GET_IG_MEDIA_CHILDREN", "GET_IG_USER_STORIES", "GET_IG_USER_LIVE_MEDIA", "GET_IG_USER_TAGS", "GET_MULTIPLE_NODES"],
      publish: ["CREATE_MEDIA_CONTAINER", "CREATE_CAROUSEL_CONTAINER", "CREATE_POST", "POST_IG_USER_MEDIA", "POST_IG_USER_MEDIA_PUBLISH", "GET_POST_STATUS", "GET_IG_USER_CONTENT_PUBLISHING_LIMIT"],
      comments: ["GET_IG_MEDIA_COMMENTS", "GET_POST_COMMENTS", "GET_IG_COMMENT_REPLIES", "POST_IG_MEDIA_COMMENTS", "POST_IG_COMMENT_REPLIES", "REPLY_TO_COMMENT", "DELETE_COMMENT", "SET_MEDIA_COMMENT_ENABLED", "POST_IG_USER_MENTIONS"],
      messages: ["LIST_ALL_CONVERSATIONS", "LIST_ALL_MESSAGES", "GET_CONVERSATION", "GET_PAGE_CONVERSATIONS", "SEND_TEXT_MESSAGE", "SEND_IMAGE", "MARK_SEEN", "GET_MESSENGER_PROFILE", "UPDATE_MESSENGER_PROFILE", "DELETE_MESSENGER_PROFILE"],
    },
    extra: [
      { id: "insights", action: "Read post and account insights", scopes: ["instagram_business_basic", "instagram_business_manage_insights"], sensitivity: "sensitive", approvalImpact: "Advanced Access through App Review.", tools: ["GET_IG_MEDIA_INSIGHTS", "GET_POST_INSIGHTS", "GET_USER_INSIGHTS"] },
      { id: "webhooks", action: "Subscribe to webhooks for comments and messages", scopes: ["instagram_business_basic"], sensitivity: "basic", approvalImpact: "No extra scope; configure webhooks in the App Dashboard.", tools: ["ENABLE_WEBHOOK_SUBSCRIPTIONS", "LIST_SUBSCRIBED_APPS"] },
    ],
  },
};

/** Adds Composio tool coverage to a library guide's capabilities, and capabilities for the rest of the toolkit. */
export function withToolkit(id: string, caps: Capability[]): Capability[] {
  const tk = TOOLKITS[id];
  if (!tk) return caps;
  return [...caps.map((c) => ({ ...c, tools: tk.tools[c.id] ?? c.tools })), ...tk.extra];
}
