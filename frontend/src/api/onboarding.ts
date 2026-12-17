import { apiRequest } from '../lib/auth';

// ONBOARDING_API.md §2. Top-level options are categories; sub-items live in children.
export type OnboardingOption = {
  optionId: number;
  optionText: string;
  sortOrder: number;
  children: OnboardingOption[];
};
export type OnboardingQuestion = {
  questionId: number;
  questionText: string;
  questionType: 'SINGLE' | 'MULTI' | 'TEXT' | 'SCALE';
  required: boolean;
  sortOrder: number;
  // Progress counts steps, not questions; 0 means unassigned (one step per question).
  stepNo: number;
  options: OnboardingOption[];
};
export type OnboardingAnswer = {
  questionId: number;
  optionId?: number;
  answerText?: string;
  answerNumber?: number;
};

export async function getOnboardingQuestions(signal?: AbortSignal) {
  const result = await apiRequest<{ data: OnboardingQuestion[] }>(
    '/api/v1/onboarding/questions',
    { signal },
    true,
  );
  return result.data;
}

// §3. Resubmitting a question replaces its earlier answers.
export async function submitOnboardingAnswers(answers: OnboardingAnswer[]) {
  const result = await apiRequest<{ data: { completed: boolean } }>(
    '/api/v1/onboarding/answers',
    { method: 'POST', body: JSON.stringify({ answers }) },
    true,
  );
  return result.data;
}
