import { create } from 'zustand';
import { configureApiAuth, loginWithCredentials } from '@/api/client';
import { decodeJwtClaims } from '@/utils/format';

const STORAGE_KEY = 'lp_cr_auth_session_v1';

export interface AuthSession {
  token: string;
  username: string;
  roles: string[];
  expiresAtMs: number | null;
}

interface AuthState {
  session: AuthSession | null;
  authNotice: string | null;
  loginWithDevAccount: (username: string, password: string) => Promise<void>;
  loginWithBearerToken: (rawToken: string) => void;
  logout: (notice?: string) => void;
  clearNotice: () => void;
}

function isExpired(expiresAtMs: number | null): boolean {
  return expiresAtMs !== null && Date.now() >= expiresAtMs;
}

function readStoredSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed.token || typeof parsed.token !== 'string') {
      return null;
    }
    const expiresAtMs = typeof parsed.expiresAtMs === 'number' ? parsed.expiresAtMs : null;
    if (isExpired(expiresAtMs)) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return {
      token: parsed.token,
      username: typeof parsed.username === 'string' ? parsed.username : 'usuario',
      roles: Array.isArray(parsed.roles)
        ? parsed.roles.filter((r): r is string => typeof r === 'string')
        : [],
      expiresAtMs,
    };
  } catch {
    return null;
  }
}

function persistSession(session: AuthSession | null): void {
  try {
    if (session) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

function buildSessionFromToken(
  token: string,
  fallbackUsername: string,
  expiresInSeconds?: number,
): AuthSession {
  const claims = decodeJwtClaims(token);
  const expiresAtMs =
    claims.exp !== undefined
      ? claims.exp * 1000
      : expiresInSeconds !== undefined
        ? Date.now() + expiresInSeconds * 1000
        : null;

  return {
    token,
    username: claims.sub ?? fallbackUsername,
    roles: claims.roles,
    expiresAtMs,
  };
}

export const useAuthStore = create<AuthState>((set) => ({
  session: readStoredSession(),
  authNotice: null,

  loginWithDevAccount: async (username: string, password: string) => {
    const response = await loginWithCredentials(username, password);
    const session = buildSessionFromToken(
      response.access_token,
      username.trim(),
      response.expires_in,
    );
    persistSession(session);
    set({ session, authNotice: null });
  },

  loginWithBearerToken: (rawToken: string) => {
    const cleaned = rawToken.replace(/^Bearer\s+/i, '').trim();
    const session = buildSessionFromToken(cleaned, 'usuario-jwt');
    persistSession(session);
    set({ session, authNotice: null });
  },

  logout: (notice?: string) => {
    persistSession(null);
    set({ session: null, authNotice: notice ?? null });
  },

  clearNotice: () => set({ authNotice: null }),
}));

configureApiAuth(
  () => {
    const current = useAuthStore.getState().session;
    if (!current) {
      return null;
    }
    if (isExpired(current.expiresAtMs)) {
      useAuthStore.getState().logout('Tu sesión venció. Iniciá sesión nuevamente.');
      return null;
    }
    return current.token;
  },
  () => {
    useAuthStore
      .getState()
      .logout('La sesión no es válida o expiró. Por favor iniciá sesión de nuevo.');
  },
);
