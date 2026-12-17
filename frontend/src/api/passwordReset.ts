// PASSWORD_RESET_API.md (S13). All three endpoints are unauthenticated: the token is the credential.
export class PasswordResetError extends Error {
  code: string;
  constructor(code: string, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

async function call(path: string, init: RequestInit = {}) {
  const baseUrl = import.meta.env.VITE_API_BASE_URL ?? '';
  const response = await fetch(`${baseUrl}/api/v1/auth/password-reset/${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json' },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    throw new PasswordResetError(payload?.code ?? 'REQUEST_FAILED', payload?.message);
  }
  return payload.data;
}

// Same response whether or not the email exists (§1).
export const requestPasswordReset = (email: string) =>
  call('request', { method: 'POST', body: JSON.stringify({ email }) });
// 400 AUTH_017 for a missing, expired, used or superseded token (§2).
export const validatePasswordResetToken = (token: string, signal?: AbortSignal) =>
  call(`validate?token=${encodeURIComponent(token)}`, { signal });
export const resetPassword = (token: string, newPassword: string) =>
  call('confirm', { method: 'POST', body: JSON.stringify({ token, newPassword }) });
