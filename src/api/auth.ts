import { api, setAccessToken, setRefreshToken, getRefreshToken } from './client';
import type { User } from '../types';

interface Tokens { access_token: string; refresh_token: string; token_type: string; expires_in: number }

function store(tokens: Tokens) {
  setAccessToken(tokens.access_token);
  setRefreshToken(tokens.refresh_token);
}

export const authApi = {
  async register(fullName: string, email: string, password: string): Promise<User> {
    return api<User>('/auth/register', {
      method: 'POST', auth: false,
      body: { full_name: fullName, email, password },
    });
  },
  async login(email: string, password: string): Promise<void> {
    store(await api<Tokens>('/auth/login', {
      method: 'POST', auth: false, body: { email, password },
    }));
  },
  me: () => api<User>('/auth/me'),
  updateProfile: (patch: { full_name?: string; email?: string }) =>
    api<User>('/auth/me', { method: 'PATCH', body: patch }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api<void>('/auth/change-password', {
      method: 'POST',
      body: { current_password: currentPassword, new_password: newPassword },
    }),
  async logout(): Promise<void> {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) {
        await api<void>('/auth/logout', {
          method: 'POST', auth: false, body: { refresh_token: refreshToken },
        });
      }
    } finally {
      setAccessToken(null);
      setRefreshToken(null);
    }
  },
};
