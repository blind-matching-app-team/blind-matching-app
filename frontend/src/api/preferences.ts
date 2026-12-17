import { apiRequest } from '../lib/auth';
import { setupKey, type Preferences } from '../lib/preferences';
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
  // Kept locally for initialSetupPath and the S4 form (no MSW round trip; see saveProfile).
  localStorage.setItem(setupKey('preferences'), JSON.stringify(preferences));
  localStorage.removeItem(setupKey('preferences-draft'));
  const status = await readIdentityStatus(new AbortController().signal);
  return { data: { identityVerified: status.verified } };
}
