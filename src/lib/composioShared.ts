/** Safe for the browser: no keys here. */

/**
 * The callback Composio documents for custom OAuth auth configs. We register this in the provider's app
 * and send the same value as oauth_redirect_uri when creating the auth config, so the two always match.
 * https://docs.composio.dev/docs/authentication/programmatic-auth-configs
 */
export const COMPOSIO_CALLBACK = "https://backend.composio.dev/api/v3/toolkits/auth/callback";
