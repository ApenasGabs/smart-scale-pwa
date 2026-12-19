import { Capacitor } from '@capacitor/core';

export const GOOGLE_DRIVE_FILE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const GOOGLE_GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const GOOGLE_OAUTH_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_OAUTH_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';

export const GOOGLE_OAUTH_STORAGE_KEYS = {
  TOKEN: 'smart_scale_google_oauth_token',
  PKCE: 'smart_scale_google_oauth_pkce'
} as const;

export interface GoogleOAuthTokenState {
  accessToken: string;
  expiresAtMs: number;
  refreshToken?: string;
  scope: string;
  email?: string;
}

interface PkcePendingSession {
  state: string;
  codeVerifier: string;
  redirectUri: string;
  createdAtMs: number;
}

interface GisTokenResponse {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleAccountsWindow extends Window {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient: (config: {
          client_id: string;
          scope: string;
          callback: (response: GisTokenResponse) => void;
          error_callback?: (error: { type?: string; message?: string }) => void;
        }) => GisTokenClient;
      };
    };
  };
}

let gisScriptLoadPromise: Promise<void> | null = null;

const normalizeEnvValue = (val: unknown): string =>
  typeof val === 'string' ? val.trim() : '';

export const getGoogleClientId = (): string => {
  if (isNativeCapacitor()) {
    // Exact static access is required so Vite injects VITE_* at build time
    const androidId = normalizeEnvValue(import.meta.env.VITE_GOOGLE_ANDROID_CLIENT_ID);
    if (androidId) return androidId;
  }
  return normalizeEnvValue(import.meta.env.VITE_GOOGLE_CLIENT_ID);
};

export const isGoogleOAuthConfigured = (): boolean => Boolean(getGoogleClientId());

export const isNativeCapacitor = (): boolean => {
  try {
    return typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const getGoogleOAuthRedirectUri = (): string => {
  const envRedirect = normalizeEnvValue(import.meta.env.VITE_GOOGLE_OAUTH_REDIRECT_URI);
  if (envRedirect) return envRedirect;

  if (isNativeCapacitor()) {
    return 'com.apenasgabs.smartscale:/oauth2redirect';
  }

  if (typeof window !== 'undefined' && window.location) {
    return `${window.location.origin}${window.location.pathname}`;
  }

  return 'https://scale.apenasgabs.dev/';
};

export const validateGrantedScope = (grantedScope?: string): boolean => {
  if (!grantedScope || !grantedScope.trim()) {
    // Alguns fluxos não retornam `scope` explícito quando apenas o escopo solicitado foi aprovado.
    return true;
  }
  const scopes = grantedScope.trim().split(/\s+/);
  return scopes.includes(GOOGLE_DRIVE_FILE_SCOPE);
};

export const getStoredOAuthToken = (): GoogleOAuthTokenState | null => {
  try {
    const raw = localStorage.getItem(GOOGLE_OAUTH_STORAGE_KEYS.TOKEN);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GoogleOAuthTokenState>;
    if (
      typeof parsed.accessToken !== 'string' ||
      !parsed.accessToken.trim() ||
      typeof parsed.expiresAtMs !== 'number' ||
      !Number.isFinite(parsed.expiresAtMs)
    ) {
      return null;
    }

    return {
      accessToken: parsed.accessToken,
      expiresAtMs: parsed.expiresAtMs,
      refreshToken: typeof parsed.refreshToken === 'string' ? parsed.refreshToken : undefined,
      scope: typeof parsed.scope === 'string' ? parsed.scope : GOOGLE_DRIVE_FILE_SCOPE,
      email: typeof parsed.email === 'string' ? parsed.email : undefined
    };
  } catch {
    return null;
  }
};

export const saveOAuthToken = (token: GoogleOAuthTokenState): void => {
  localStorage.setItem(GOOGLE_OAUTH_STORAGE_KEYS.TOKEN, JSON.stringify(token));
};

export const clearOAuthToken = (): void => {
  localStorage.removeItem(GOOGLE_OAUTH_STORAGE_KEYS.TOKEN);
};

export const isOAuthTokenValid = (
  token: GoogleOAuthTokenState | null,
  nowMs = Date.now()
): boolean => {
  if (!token || !token.accessToken) return false;
  return token.expiresAtMs - 60_000 > nowMs;
};

const base64UrlEncode = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const generateRandomBase64Url = (byteLength = 32): string => {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
};

export const computePkceChallenge = async (codeVerifier: string): Promise<string> => {
  const encoded = new TextEncoder().encode(codeVerifier);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return base64UrlEncode(new Uint8Array(digest));
};

export const createPkceSession = async (
  redirectUri = getGoogleOAuthRedirectUri(),
  nowMs = Date.now()
): Promise<{ authUrl: string; state: string }> => {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error(
      'VITE_GOOGLE_CLIENT_ID não configurado. Configure o Client ID OAuth no ambiente.'
    );
  }

  const state = generateRandomBase64Url(24);
  const codeVerifier = generateRandomBase64Url(48);
  const codeChallenge = await computePkceChallenge(codeVerifier);

  const session: PkcePendingSession = {
    state,
    codeVerifier,
    redirectUri,
    createdAtMs: nowMs
  };
  localStorage.setItem(GOOGLE_OAUTH_STORAGE_KEYS.PKCE, JSON.stringify(session));

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: GOOGLE_DRIVE_FILE_SCOPE,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    access_type: 'offline',
    prompt: 'consent'
  });

  return {
    state,
    authUrl: `${GOOGLE_OAUTH_AUTH_URL}?${params.toString()}`
  };
};

export const exchangePkceCode = async (
  code: string,
  state: string,
  nowMs = Date.now()
): Promise<GoogleOAuthTokenState> => {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error('VITE_GOOGLE_CLIENT_ID não configurado.');
  }

  const rawSession = localStorage.getItem(GOOGLE_OAUTH_STORAGE_KEYS.PKCE);
  if (!rawSession) {
    throw new Error('Sessão OAuth PKCE não encontrada ou expirada. Tente conectar novamente.');
  }

  let session: PkcePendingSession;
  try {
    session = JSON.parse(rawSession) as PkcePendingSession;
  } catch {
    localStorage.removeItem(GOOGLE_OAUTH_STORAGE_KEYS.PKCE);
    throw new Error('Sessão OAuth PKCE inválida.');
  }

  if (!session.state || session.state !== state) {
    localStorage.removeItem(GOOGLE_OAUTH_STORAGE_KEYS.PKCE);
    throw new Error('Falha de validação de estado OAuth (CSRF). Tente conectar novamente.');
  }

  localStorage.removeItem(GOOGLE_OAUTH_STORAGE_KEYS.PKCE);

  const response = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      client_id: clientId,
      code,
      code_verifier: session.codeVerifier,
      grant_type: 'authorization_code',
      redirect_uri: session.redirectUri
    }).toString()
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Falha ao trocar código OAuth (${response.status}): ${detail}`);
  }

  const data = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
    refresh_token?: string;
    scope?: string;
  };

  if (!data.access_token) {
    throw new Error('Google OAuth não retornou access_token.');
  }

  if (!validateGrantedScope(data.scope)) {
    throw new Error('Escopo drive.file não foi concedido pelo usuário.');
  }

  const expiresInSec = typeof data.expires_in === 'number' ? data.expires_in : 3600;
  const tokenState: GoogleOAuthTokenState = {
    accessToken: data.access_token,
    expiresAtMs: nowMs + expiresInSec * 1000,
    refreshToken: data.refresh_token,
    scope: GOOGLE_DRIVE_FILE_SCOPE
  };

  saveOAuthToken(tokenState);
  return tokenState;
};

export const refreshAccessToken = async (
  refreshToken: string,
  nowMs = Date.now()
): Promise<GoogleOAuthTokenState> => {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error('VITE_GOOGLE_CLIENT_ID não configurado.');
  }

  const response = await fetch(GOOGLE_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: 'refresh_token',
      refresh_token: refreshToken
    }).toString()
  });

  if (!response.ok) {
    clearOAuthToken();
    throw new Error('Sessão Google expirada. Conecte sua conta Google novamente.');
  }

  const data = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
    scope?: string;
  };

  if (!data.access_token) {
    clearOAuthToken();
    throw new Error('Google OAuth não retornou novo access_token.');
  }

  const current = getStoredOAuthToken();
  const expiresInSec = typeof data.expires_in === 'number' ? data.expires_in : 3600;
  const updated: GoogleOAuthTokenState = {
    accessToken: data.access_token,
    expiresAtMs: nowMs + expiresInSec * 1000,
    refreshToken,
    scope: GOOGLE_DRIVE_FILE_SCOPE,
    email: current?.email
  };

  saveOAuthToken(updated);
  return updated;
};

export const loadGoogleIdentityScript = (timeoutMs = 10_000): Promise<void> => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Google Identity Services requer ambiente de navegador.'));
  }

  const win = window as GoogleAccountsWindow;
  if (win.google?.accounts?.oauth2?.initTokenClient) {
    return Promise.resolve();
  }

  if (gisScriptLoadPromise) return gisScriptLoadPromise;

  gisScriptLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GOOGLE_GIS_SCRIPT_URL}"]`
    );
    if (existing) {
      if (win.google?.accounts?.oauth2?.initTokenClient) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          gisScriptLoadPromise = null;
          reject(new Error('Falha ao carregar Google Identity Services.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GOOGLE_GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;

    const timer = window.setTimeout(() => {
      gisScriptLoadPromise = null;
      reject(new Error('Tempo limite ao carregar Google Identity Services.'));
    }, timeoutMs);

    script.onload = () => {
      window.clearTimeout(timer);
      resolve();
    };
    script.onerror = () => {
      window.clearTimeout(timer);
      gisScriptLoadPromise = null;
      reject(new Error('Não foi possível carregar o script do Google Identity Services.'));
    };

    document.head.appendChild(script);
  });

  return gisScriptLoadPromise;
};

export const requestAccessTokenViaGis = async (
  prompt: '' | 'consent' | 'select_account' = 'consent'
): Promise<GoogleOAuthTokenState> => {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error(
      'VITE_GOOGLE_CLIENT_ID não configurado. Configure o Client ID OAuth para usar o login Google.'
    );
  }

  await loadGoogleIdentityScript();
  const win = window as GoogleAccountsWindow;
  const oauth2 = win.google?.accounts?.oauth2;
  if (!oauth2?.initTokenClient) {
    throw new Error('Google Identity Services não disponível neste navegador.');
  }

  return new Promise<GoogleOAuthTokenState>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_DRIVE_FILE_SCOPE,
      callback: (response: GisTokenResponse) => {
        if (response.error) {
          reject(
            new Error(
              response.error_description || `Autenticação Google cancelada (${response.error}).`
            )
          );
          return;
        }

        if (!response.access_token) {
          reject(new Error('Google não retornou token de acesso.'));
          return;
        }

        if (!validateGrantedScope(response.scope)) {
          reject(new Error('O acesso restrito (drive.file) é obrigatório para sincronizar.'));
          return;
        }

        const expiresInSec = typeof response.expires_in === 'number' ? response.expires_in : 3600;
        const tokenState: GoogleOAuthTokenState = {
          accessToken: response.access_token,
          expiresAtMs: Date.now() + expiresInSec * 1000,
          scope: GOOGLE_DRIVE_FILE_SCOPE
        };
        saveOAuthToken(tokenState);
        resolve(tokenState);
      },
      error_callback: (err) => {
        reject(new Error(err.message || 'Popup de login Google fechado ou bloqueado.'));
      }
    });

    client.requestAccessToken({ prompt });
  });
};

export const connectGoogleOAuth = async (): Promise<GoogleOAuthTokenState> => {
  if (isNativeCapacitor()) {
    const { authUrl } = await createPkceSession();
    if (typeof window !== 'undefined') {
      window.location.assign(authUrl);
    }
    throw new Error('Redirecionando para autenticação Google...');
  }

  return requestAccessTokenViaGis('consent');
};

export const handleOAuthCallbackUrl = async (
  callbackUrl: string
): Promise<GoogleOAuthTokenState | null> => {
  let parsed: URL;
  try {
    parsed = new URL(callbackUrl);
  } catch {
    return null;
  }

  const error = parsed.searchParams.get('error');
  if (error) {
    localStorage.removeItem(GOOGLE_OAUTH_STORAGE_KEYS.PKCE);
    throw new Error(`Autenticação Google recusada: ${error}`);
  }

  const code = parsed.searchParams.get('code');
  const state = parsed.searchParams.get('state');
  if (!code || !state) return null;

  return exchangePkceCode(code, state);
};

export const getValidOAuthAccessToken = async (nowMs = Date.now()): Promise<string> => {
  const stored = getStoredOAuthToken();
  if (stored && isOAuthTokenValid(stored, nowMs)) {
    return stored.accessToken;
  }

  if (stored?.refreshToken) {
    const refreshed = await refreshAccessToken(stored.refreshToken, nowMs);
    return refreshed.accessToken;
  }

  throw new Error(
    'Sessão Google OAuth expirada ou não conectada. Clique em "Conectar Google Sheets (OAuth)".'
  );
};

export const disconnectGoogleOAuth = async (): Promise<void> => {
  const stored = getStoredOAuthToken();
  clearOAuthToken();
  localStorage.removeItem(GOOGLE_OAUTH_STORAGE_KEYS.PKCE);

  if (stored?.accessToken && typeof fetch === 'function') {
    try {
      await fetch(
        `${GOOGLE_OAUTH_REVOKE_URL}?token=${encodeURIComponent(stored.accessToken)}`,
        { method: 'POST' }
      );
    } catch {
      // Melhor esforço: token local já foi removido.
    }
  }
};
