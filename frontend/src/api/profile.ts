import { apiRequest, getAuthHeaders, refreshAccessToken } from '../lib/auth';
import { profileKey, type ProfileDraft } from '../lib/profileDraft';
import { setupKey } from '../lib/preferences';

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

// ACCOUNT_API.md §4. 400 AUTH_015 wrong current password, 409 AUTH_016 social-only account.
export async function changePassword(currentPassword: string, newPassword: string) {
  await apiRequest(
    '/api/v1/users/me/password',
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

// PROFILE_API.md §4. Replaces the existing photo; the bytes are read back via getMyPhoto.
export async function uploadProfilePhoto(file: File) {
  const body = new FormData();
  body.append('file', file);
  await apiRequest('/api/v1/users/me/image', { method: 'POST', body }, true);
}

export type MyProfile = {
  nickname: string | null;
  birthDate: string | null;
  genderCode: string | null;
  regionCode: string | null;
  regionSidoCode: string | null;
  mbtiCode: string | null;
  occupation: string | null;
  heightCm: number | null;
  introduction: string | null;
};

// PROFILE_API.md §1. USER_002 (no profile row yet) means an empty profile, not a failure.
export async function getMyProfile(): Promise<MyProfile | null> {
  try {
    const result = await apiRequest<{ data: MyProfile }>('/api/v1/users/me/profile', {}, true);
    return result.data;
  } catch (error) {
    if ((error as { cause?: { code?: string } }).cause?.code === 'USER_002') return null;
    throw error;
  }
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
  // Lifestyle answers have no backend fields yet, so they stay in the local draft. Written
  // here rather than through an MSW handler: when the service worker is not controlling the
  // page, a /api/mock request reaches the real server and fails with a 500.
  localStorage.setItem(profileKey(), JSON.stringify(profile));
  localStorage.setItem(setupKey('profile-completed'), 'true');
}
