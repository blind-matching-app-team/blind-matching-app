import { apiRequest } from '../lib/auth';
import type { Preferences } from '../lib/preferences';
import { readIdentityStatus } from './identity';

// PREFERENCE_API.md §2. The backend needs a region, so "지역 제한 없음" keeps the server
// default (no preference row = every region allowed).
export async function savePreferences(preferences: Preferences) {
  const preferredRegionCode = preferences.district || preferences.province;
  if (preferredRegionCode) {
    await apiRequest(
      '/api/v1/users/me/preference',
      {
        method: 'PUT',
        body: JSON.stringify({
          preferredRegionCode,
          minAge: preferences.minAge ? Number(preferences.minAge) : null,
          maxAge: preferences.maxAge ? Number(preferences.maxAge) : null,
        }),
      },
      true,
    );
  }
  // The mock still keeps the draft and the setup flag used by initialSetupPath.
  await apiRequest(
    '/api/mock/preferences',
    {
      method: 'PUT',
      body: JSON.stringify(preferences),
    },
    true,
  );
  const status = await readIdentityStatus(new AbortController().signal);
  return { data: { identityVerified: status.verified } };
}
