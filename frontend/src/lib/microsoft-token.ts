/**
 * Keeps a Microsoft (Azure AD) sign-in usable for Teams sync and scheduling.
 *
 * Microsoft access tokens last about an hour. Without a refresh, the Teams
 * sync, the live-class calendar and meeting scheduling all stop working an
 * hour after the teacher signs in, which looks like the features vanished.
 */

export const MICROSOFT_SCOPES =
    "openid profile email offline_access User.Read Team.ReadBasic.All Group.Read.All Calendars.ReadWrite OnlineMeetings.ReadWrite Notes.Read Notes.Read.All Notes.ReadWrite Notes.ReadWrite.All TeamMember.ReadWrite.All TeamSettings.ReadWrite.All";

/** Refresh this long before the token actually expires. */
const EXPIRY_MARGIN_MS = 60_000;

export interface MicrosoftTokenState {
    accessToken?: string;
    refreshToken?: string;
    /** Epoch milliseconds. */
    accessTokenExpires?: number;
    microsoftTokenError?: string;
}

/**
 * True when the stored access token is expired, about to expire, or of unknown age.
 * A sign-in from before expiry was tracked has no expiry and no refresh token: it
 * goes through refreshMicrosoftToken too, which drops it and asks for a new sign-in
 * instead of sending Microsoft a dead token. Once a refresh has failed, it is not
 * retried on every request; the next Microsoft sign-in starts afresh.
 */
export function microsoftTokenNeedsRefresh(state: MicrosoftTokenState, now = Date.now()): boolean {
    if (state.microsoftTokenError || !state.accessToken) return false;
    if (!state.accessTokenExpires) return true;
    return now >= state.accessTokenExpires - EXPIRY_MARGIN_MS;
}

interface RefreshConfig {
    clientId?: string;
    clientSecret?: string;
    tenantId?: string;
}

/**
 * Exchanges the refresh token for a new access token. On failure the access
 * token is cleared and an error is recorded, so the app asks the teacher to
 * connect Microsoft again rather than calling Graph with a dead token.
 */
export async function refreshMicrosoftToken(
    state: MicrosoftTokenState,
    config: RefreshConfig = {
        clientId: process.env.AZURE_AD_CLIENT_ID,
        clientSecret: process.env.AZURE_AD_CLIENT_SECRET,
        tenantId: process.env.AZURE_AD_TENANT_ID,
    },
    fetchImpl: typeof fetch = fetch,
    now = Date.now(),
): Promise<MicrosoftTokenState> {
    if (!state.refreshToken || !config.clientId || !config.clientSecret) {
        return { ...state, accessToken: undefined, microsoftTokenError: "RefreshUnavailable" };
    }
    try {
        const res = await fetchImpl(
            `https://login.microsoftonline.com/${config.tenantId || "common"}/oauth2/v2.0/token`,
            {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({
                    client_id: config.clientId,
                    client_secret: config.clientSecret,
                    grant_type: "refresh_token",
                    refresh_token: state.refreshToken,
                    scope: MICROSOFT_SCOPES,
                }),
            },
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.access_token) {
            return { ...state, accessToken: undefined, microsoftTokenError: "RefreshFailed" };
        }
        return {
            accessToken: data.access_token,
            refreshToken: data.refresh_token ?? state.refreshToken,
            accessTokenExpires: now + Number(data.expires_in ?? 3600) * 1000,
            microsoftTokenError: undefined,
        };
    } catch {
        return { ...state, accessToken: undefined, microsoftTokenError: "RefreshFailed" };
    }
}
