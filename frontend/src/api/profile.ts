import { apiRequest, getAuthHeaders, refreshAccessToken } from '../lib/auth';
import type { ProfileDraft } from '../lib/profileDraft';

export type MyAccount = {
  userId: number;
  nickname: string | null;
  email: string | null;
  // False for social-only accounts: S8-16 is hidden (ACCOUNT_API.md §4).
  passwordSet?: boolean;
};

// ACCOUNT_API.md §3. Ends matches, revokes every token and anonymizes the account in one go.
export async function withdrawAccount() {
  await apiRequest('/api/v1/users/me', { method: 'DELETE' }, true);
}

// Phase 2 contract; swap for PUT /api/v1/users/me/password when integrated.
export async function changePassword(currentPassword: string, newPassword: string) {
  await apiRequest(
    '/api/mock/users/me/password',
    { method: 'PUT', body: JSON.stringify({ currentPassword, newPassword }) },
    true,
  );
}

export async function getMyAccount() {
  const result = await apiRequest<{ data: MyAccount }>('/api/v1/users/me', {}, true);
  return result.data;
}

export async function getMyPhoto(signal: AbortSignal) {
  const baseUrl = import.meta.env.VITE_API_BASE_URL ?? '';
  const load = () =>
    fetch(`${baseUrl}/api/v1/users/me/image/content`, {
      headers: getAuthHeaders(false),
      credentials: 'include',
      signal,
    });
  let response = await load();
  // Binary response, so apiRequest's expired-token retry is repeated here.
  if (response.status === 401 && (await refreshAccessToken())) response = await load();
  if (response.status === 204) return null;
  if (!response.ok) throw new Error('프로필 사진을 불러오지 못했어요.');
  return response.blob();
}

export async function uploadProfilePhoto(file: File) {
  const body = new FormData();
  body.append('photo', file);
  const result = await apiRequest<{ data: { url: string } }>(
    '/api/mock/profile/photo',
    { method: 'POST', body },
    true,
  );
  return result.data.url;
}
// PROFILE_API.md §2. Region codes in data/regions.ts match the backend seed (V7).
export async function saveProfile(profile: ProfileDraft) {
  await apiRequest(
    '/api/v1/users/me/profile',
    {
      method: 'PUT',
      body: JSON.stringify({
        nickname: profile.nickname,
        birthDate: profile.birthDate,
        genderCode: profile.gender || null,
        regionCode: profile.district,
        mbtiCode: profile.mbti,
        heightCm: profile.height ? Number(profile.height) : null,
        occupation: profile.occupation || null,
        introduction: profile.introduction || null,
      }),
    },
    true,
  );
  // Lifestyle answers have no backend fields yet, so the mock keeps them with the draft.
  return apiRequest('/api/mock/profile', { method: 'PUT', body: JSON.stringify(profile) }, true);
}
