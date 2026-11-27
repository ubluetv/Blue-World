/**
 * Cliente de autenticação do Blue World.
 * Guarda o token de sessão em localStorage e fala com /api/auth/*.
 */
import { apiUrl } from '../config/server';

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  provider: 'email' | 'google';
  photoURL?: string;
  citizenId: string;
  createdAt: string;
  lastLoginAt: string;
  game?: {
    blueCoins?: number;
    reputation?: number;
    totalEarned?: number;
    totalTaxesPaid?: number;
    productsSold?: number;
    updatedAt?: string;
  };
};

const TOKEN_KEY = 'bw-auth-token';

export class AuthApiError extends Error {
  code?: string;
  status: number;
  constructor(message: string, status = 400, code?: string) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
    this.code = code;
  }
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {}
): Promise<T> {
  const { method = 'GET', body, token } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(apiUrl(path), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new AuthApiError('Sem ligação ao servidor. Verifica a tua internet.', 0, 'network');
  }

  let data: any = null;
  try {
    data = await res.json();
  } catch {}

  if (!res.ok) {
    throw new AuthApiError(
      data?.error || 'Não foi possível concluir o pedido. Tenta novamente.',
      res.status,
      data?.code
    );
  }
  return data as T;
}

export const authApi = {
  getToken: getAuthToken,
  setToken: setAuthToken,

  register(email: string, password: string, name: string) {
    return request<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: { email, password, name },
    });
  },

  login(email: string, password: string) {
    return request<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
  },

  google(idToken: string) {
    return request<{ token: string; user: AuthUser }>('/api/auth/google', {
      method: 'POST',
      body: { idToken },
    });
  },

  me(token: string) {
    return request<{ user: AuthUser }>('/api/auth/me', { token });
  },

  logout(token: string | null) {
    return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST', token });
  },

  changePassword(token: string, currentPassword: string, newPassword: string) {
    return request<{ ok: boolean }>('/api/auth/password', {
      method: 'POST',
      token,
      body: { currentPassword, newPassword },
    });
  },

  saveState(
    token: string,
    state: {
      blueCoins: number;
      reputation: number;
      totalEarned: number;
      totalTaxesPaid: number;
      productsSold: number;
    }
  ) {
    return request<{ ok: boolean; game: AuthUser['game'] }>('/api/auth/state', {
      method: 'PUT',
      token,
      body: state,
    });
  },
};
