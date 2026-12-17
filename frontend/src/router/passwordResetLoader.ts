import type { LoaderFunctionArgs } from 'react-router-dom';
import { PasswordResetError, validatePasswordResetToken } from '../api/passwordReset';

type TokenStatus = 'valid' | 'invalid' | 'expired' | 'error';
export type TokenResult = { token: string; status: TokenStatus };

export function getTokenError(error: unknown): TokenStatus {
  // The server does not tell expired from used or superseded links: every case is AUTH_017,
  // shown as the link-expired error page (PASSWORD_RESET_API.md §2, S13-09 v1.4).
  if (error instanceof PasswordResetError && error.code === 'AUTH_017') return 'expired';
  return 'error';
}

export async function passwordResetLoader({ request }: LoaderFunctionArgs): Promise<TokenResult> {
  const token = new URL(request.url).searchParams.get('token')?.trim() ?? '';
  if (!token) return { token, status: 'invalid' };
  try {
    await validatePasswordResetToken(token, request.signal);
    return { token, status: 'valid' };
  } catch (error) {
    return { token, status: getTokenError(error) };
  }
}
