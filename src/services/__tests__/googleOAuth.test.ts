import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  GOOGLE_DRIVE_FILE_SCOPE,
  GOOGLE_OAUTH_STORAGE_KEYS,
  clearOAuthToken,
  computePkceChallenge,
  createPkceSession,
  disconnectGoogleOAuth,
  exchangePkceCode,
  getStoredOAuthToken,
  getValidOAuthAccessToken,
  handleOAuthCallbackUrl,
  isOAuthTokenValid,
  saveOAuthToken,
  validateGrantedScope
} from '../googleOAuth';

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

describe('googleOAuth', () => {
  let storage: MemoryStorage;
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    storage = new MemoryStorage();
    Object.defineProperty(globalThis, 'localStorage', {
      value: storage,
      configurable: true
    });
    originalFetch = globalThis.fetch;
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'test-client-id.apps.googleusercontent.com');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it('valida exclusivamente o escopo drive.file', () => {
    expect(GOOGLE_DRIVE_FILE_SCOPE).toBe('https://www.googleapis.com/auth/drive.file');
    expect(validateGrantedScope('https://www.googleapis.com/auth/drive.file')).toBe(true);
    expect(validateGrantedScope('https://www.googleapis.com/auth/drive')).toBe(false);
    expect(validateGrantedScope('https://www.googleapis.com/auth/spreadsheets')).toBe(false);
  });

  it('gera PKCE code_challenge S256 determinístico e cria sessão com escopo drive.file', async () => {
    const challenge = await computePkceChallenge('verifier-exemplo-123');
    expect(challenge).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(challenge.length).toBeGreaterThan(20);

    const { authUrl, state } = await createPkceSession('https://scale.apenasgabs.dev/');
    const url = new URL(authUrl);
    expect(url.origin).toBe('https://accounts.google.com');
    expect(url.searchParams.get('scope')).toBe(GOOGLE_DRIVE_FILE_SCOPE);
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('state')).toBe(state);
    expect(storage.getItem(GOOGLE_OAUTH_STORAGE_KEYS.PKCE)).toBeTruthy();
  });

  it('troca authorization code via PKCE validando state (CSRF) e salva token', async () => {
    const { state } = await createPkceSession('https://scale.apenasgabs.dev/');

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: 'oauth-access-123',
          expires_in: 3600,
          refresh_token: 'oauth-refresh-456',
          scope: GOOGLE_DRIVE_FILE_SCOPE
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await expect(exchangePkceCode('auth-code', 'state-invalido')).rejects.toThrow(/CSRF/);

    await createPkceSession('https://scale.apenasgabs.dev/');
    const session = JSON.parse(storage.getItem(GOOGLE_OAUTH_STORAGE_KEYS.PKCE) || '{}') as {
      state: string;
    };

    const token = await exchangePkceCode('auth-code-ok', session.state, 1_000_000);
    expect(token.accessToken).toBe('oauth-access-123');
    expect(token.refreshToken).toBe('oauth-refresh-456');
    expect(token.scope).toBe(GOOGLE_DRIVE_FILE_SCOPE);
    expect(getStoredOAuthToken()?.accessToken).toBe('oauth-access-123');
    expect(state).toBeTruthy();
  });

  it('processa callback URL OAuth e trata erro de consentimento', async () => {
    await expect(
      handleOAuthCallbackUrl('https://scale.apenasgabs.dev/?error=access_denied')
    ).rejects.toThrow(/access_denied/);

    expect(await handleOAuthCallbackUrl('https://scale.apenasgabs.dev/')).toBeNull();
  });

  it('renova access_token expirado automaticamente quando há refresh_token', async () => {
    saveOAuthToken({
      accessToken: 'expired-token',
      expiresAtMs: 1_000,
      refreshToken: 'refresh-xyz',
      scope: GOOGLE_DRIVE_FILE_SCOPE
    });

    expect(isOAuthTokenValid(getStoredOAuthToken(), 10_000)).toBe(false);

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: 'fresh-token-999',
          expires_in: 3600,
          scope: GOOGLE_DRIVE_FILE_SCOPE
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const token = await getValidOAuthAccessToken(10_000);
    expect(token).toBe('fresh-token-999');
    expect(getStoredOAuthToken()?.accessToken).toBe('fresh-token-999');
  });

  it('revoga token e limpa armazenamento local ao desconectar', async () => {
    saveOAuthToken({
      accessToken: 'token-to-revoke',
      expiresAtMs: Date.now() + 3600_000,
      scope: GOOGLE_DRIVE_FILE_SCOPE
    });

    const fetchMock = vi.fn().mockResolvedValue(new Response('', { status: 200 }));
    globalThis.fetch = fetchMock;

    await disconnectGoogleOAuth();
    expect(getStoredOAuthToken()).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('https://oauth2.googleapis.com/revoke?token=token-to-revoke'),
      { method: 'POST' }
    );

    clearOAuthToken();
    expect(getStoredOAuthToken()).toBeNull();
  });
});
