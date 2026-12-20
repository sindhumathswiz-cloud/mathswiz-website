import { describe, expect, it, vi } from 'vitest';
import { microsoftTokenNeedsRefresh, refreshMicrosoftToken } from './microsoft-token';

const config = { clientId: 'id', clientSecret: 'secret', tenantId: 'tenant' };

describe('microsoftTokenNeedsRefresh', () => {
    it('flags an expired token even without a refresh token, so it is dropped', () => {
        expect(microsoftTokenNeedsRefresh({ accessToken: 'a', accessTokenExpires: 0 }, 10)).toBe(true);
    });
    it('flags a token of unknown age from an older sign-in', () => {
        expect(microsoftTokenNeedsRefresh({ accessToken: 'a' }, 10)).toBe(true);
    });
    it('does nothing without a token, or after a refresh has already failed', () => {
        expect(microsoftTokenNeedsRefresh({}, 10)).toBe(false);
        expect(microsoftTokenNeedsRefresh({ refreshToken: 'r', microsoftTokenError: 'RefreshFailed' }, 10)).toBe(false);
    });
    it('refreshes a minute before expiry, not earlier', () => {
        const state = { accessToken: 'a', refreshToken: 'r', accessTokenExpires: 1_000_000 };
        expect(microsoftTokenNeedsRefresh(state, 1_000_000 - 120_000)).toBe(false);
        expect(microsoftTokenNeedsRefresh(state, 1_000_000 - 30_000)).toBe(true);
    });
});

describe('refreshMicrosoftToken', () => {
    it('stores the new token, its expiry and a rotated refresh token', async () => {
        const fetchImpl = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ access_token: 'new', refresh_token: 'r2', expires_in: 3600 }),
        });
        const next = await refreshMicrosoftToken({ refreshToken: 'r1' }, config, fetchImpl as any, 1000);
        expect(next).toEqual({ accessToken: 'new', refreshToken: 'r2', accessTokenExpires: 1000 + 3_600_000, microsoftTokenError: undefined });
        const [url, init] = fetchImpl.mock.calls[0];
        expect(url).toBe('https://login.microsoftonline.com/tenant/oauth2/v2.0/token');
        expect(String(init.body)).toContain('grant_type=refresh_token');
    });
    it('clears the token and records an error when Microsoft refuses', async () => {
        const fetchImpl = vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: 'invalid_grant' }) });
        const next = await refreshMicrosoftToken({ accessToken: 'old', refreshToken: 'r1' }, config, fetchImpl as any);
        expect(next.accessToken).toBeUndefined();
        expect(next.microsoftTokenError).toBe('RefreshFailed');
    });
    it('drops an old sign-in that has no refresh token, without calling Microsoft', async () => {
        const fetchImpl = vi.fn();
        const next = await refreshMicrosoftToken({ accessToken: 'old' }, config, fetchImpl as any);
        expect(fetchImpl).not.toHaveBeenCalled();
        expect(next.accessToken).toBeUndefined();
        expect(next.microsoftTokenError).toBe('RefreshUnavailable');
    });
});
