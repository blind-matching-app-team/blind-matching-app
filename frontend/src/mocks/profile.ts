import { delay, http, HttpResponse } from 'msw';
import { profileKey, type ProfileDraft } from '../lib/profileDraft';
import { setupKey } from '../lib/preferences';
import { emptyLifestyle, validateLifestyle } from '../lib/profileLifestyle';

export const profileHandlers = [
  http.put('/api/mock/profile', async ({ request }) => {
    await delay(350);
    const profile = { ...emptyLifestyle, ...((await request.json()) as ProfileDraft) };
    const lifestyleError = validateLifestyle(profile);
    if (lifestyleError) return HttpResponse.json({ message: lifestyleError }, { status: 400 });
    if (
      !profile.nickname.trim() ||
      Array.from(profile.nickname).length > 10 ||
      !profile.birthDate
    ) {
      return HttpResponse.json({ message: '닉네임과 생년월일을 확인해주세요.' }, { status: 400 });
    }
    try {
      localStorage.setItem(profileKey(), JSON.stringify(profile));
      localStorage.setItem(setupKey('profile-completed'), 'true');
    } catch {
      return HttpResponse.json({ message: '저장 공간이 부족합니다.' }, { status: 507 });
    }
    return HttpResponse.json({ success: true, data: profile });
  }),
];
