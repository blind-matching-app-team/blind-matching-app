import type { MyProfile } from '../api/profile';
import { getUserId } from './auth';
import { emptyLifestyle, type ProfileLifestyle } from './profileLifestyle';

export type ProfileDraft = ProfileLifestyle & {
  nickname: string;
  birthDate: string;
  gender: string;
  province: string;
  district: string;
  mbti: string;
  height: string;
};

export const emptyProfile: ProfileDraft = {
  ...emptyLifestyle,
  nickname: '',
  birthDate: '',
  gender: '',
  province: '',
  district: '',
  mbti: '',
  height: '',
};
export const profileKey = () => `bma_profile_draft_${getUserId() ?? 'guest'}`;
export function readProfile(): ProfileDraft {
  try {
    // Older drafts kept the photo as a data URL; the photo now lives on the server only.
    const draft = JSON.parse(
      localStorage.getItem(profileKey()) ?? sessionStorage.getItem(profileKey()) ?? '{}',
    );
    delete draft.photo;
    return { ...emptyProfile, ...draft };
  } catch {
    return { ...emptyProfile };
  }
}

// Server values win over the local draft; lifestyle answers other than occupation and
// introduction have no backend fields yet, so they still come from the draft.
export function mergeServerProfile(draft: ProfileDraft, server: MyProfile): ProfileDraft {
  return {
    ...draft,
    nickname: server.nickname ?? draft.nickname,
    birthDate: server.birthDate ?? draft.birthDate,
    gender: server.genderCode ?? draft.gender,
    province: server.regionSidoCode ?? draft.province,
    district: server.regionCode ?? draft.district,
    mbti: server.mbtiCode ?? draft.mbti,
    height: server.heightCm != null ? String(server.heightCm) : draft.height,
    occupation: server.occupation ?? draft.occupation,
    introduction: server.introduction ?? draft.introduction,
  };
}
export const mbtiOptions = [
  'ISTJ',
  'ISFJ',
  'INFJ',
  'INTJ',
  'ISTP',
  'ISFP',
  'INFP',
  'INTP',
  'ESTP',
  'ESFP',
  'ENFP',
  'ENTP',
  'ESTJ',
  'ESFJ',
  'ENFJ',
  'ENTJ',
];
