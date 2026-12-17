import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getOnboardingQuestions,
  submitOnboardingAnswers,
  type OnboardingAnswer,
  type OnboardingQuestion,
} from '../api/onboarding';
import { toastMessages } from '../components/feedbackContent';
import './ProfileSetupPage.css';

// Selected option ids per question, plus free text / number answers.
type Answers = Record<number, { options: number[]; text: string; number: string }>;
const emptyAnswer = { options: [] as number[], text: '', number: '' };

function isAnswered(question: OnboardingQuestion, answer = emptyAnswer) {
  if (question.questionType === 'TEXT') return answer.text.trim() !== '';
  if (question.questionType === 'SCALE') return answer.number !== '';
  return answer.options.length > 0;
}

function toPayload(questions: OnboardingQuestion[], answers: Answers): OnboardingAnswer[] {
  return questions.flatMap((question) => {
    const answer = answers[question.questionId];
    if (!answer || !isAnswered(question, answer)) return [];
    if (question.questionType === 'TEXT')
      return [{ questionId: question.questionId, answerText: answer.text.trim() }];
    if (question.questionType === 'SCALE')
      return [{ questionId: question.questionId, answerNumber: Number(answer.number) }];
    return answer.options.map((optionId) => ({ questionId: question.questionId, optionId }));
  });
}

// S2. Questions come from the server and are grouped into steps by stepNo.
export default function OnboardingPage() {
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  const [questions, setQuestions] = useState<OnboardingQuestion[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getOnboardingQuestions(controller.signal)
      .then((result) => {
        setQuestions([...result].sort((a, b) => a.sortOrder - b.sortOrder));
        setLoadFailed(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadFailed(true);
      });
    return () => controller.abort();
  }, [attempt]);

  const steps = useMemo(() => {
    const groups = new Map<string, OnboardingQuestion[]>();
    for (const question of questions ?? []) {
      const key = question.stepNo > 0 ? `s${question.stepNo}` : `q${question.questionId}`;
      groups.set(key, [...(groups.get(key) ?? []), question]);
    }
    return [...groups.values()];
  }, [questions]);
  const current = steps[step] ?? [];

  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  function update(questionId: number, change: Partial<typeof emptyAnswer>) {
    setError('');
    setAnswers((value) => ({
      ...value,
      [questionId]: { ...emptyAnswer, ...value[questionId], ...change },
    }));
  }

  function toggle(question: OnboardingQuestion, optionId: number, childIds: number[] = []) {
    const selected = answers[question.questionId]?.options ?? [];
    if (question.questionType === 'SINGLE')
      return update(question.questionId, { options: [optionId] });
    // Deselecting a category also drops its sub-items.
    const next = selected.includes(optionId)
      ? selected.filter((id) => id !== optionId && !childIds.includes(id))
      : [...selected, optionId];
    update(question.questionId, { options: next });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving || !questions) return;
    const missing = current.find(
      (question) => question.required && !isAnswered(question, answers[question.questionId]),
    );
    if (missing) {
      setError('필수 질문에 답해주세요.');
      return;
    }
    if (step < steps.length - 1) {
      setStep(step + 1);
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    setSaving(true);
    try {
      await submitOnboardingAnswers(toPayload(questions, answers));
      navigate('/profile/edit', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : toastMessages.networkError);
    } finally {
      setSaving(false);
    }
  }

  if (loadFailed || (questions && steps.length === 0)) {
    return (
      <main className="profile-setup-shell">
        <section className="profile-setup-card" role="alert">
          <h1>온보딩</h1>
          <p>{loadFailed ? '질문을 불러오지 못했어요.' : '준비된 질문이 없어요.'}</p>
          <div className="profile-setup-actions">
            {loadFailed && (
              <button
                type="button"
                className="profile-save"
                onClick={() => setAttempt((value) => value + 1)}
              >
                다시 시도
              </button>
            )}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="profile-setup-shell">
      <section
        className="profile-setup-card"
        aria-labelledby="onboarding-title"
        aria-busy={!questions}
      >
        <h1 id="onboarding-title" ref={heading} tabIndex={-1}>
          나를 알려주세요
        </h1>
        <div className="profile-step-progress">
          <p aria-live="polite">{questions ? `${step + 1} / ${steps.length}` : '불러오는 중…'}</p>
          <progress aria-label="온보딩 진행" value={step + 1} max={Math.max(steps.length, 1)} />
        </div>
        <form onSubmit={submit}>
          <fieldset disabled={saving || !questions} className="profile-setup-fields">
            {current.map((question) => {
              const answer = answers[question.questionId] ?? emptyAnswer;
              const titleId = `question-${question.questionId}`;
              return (
                <section
                  key={question.questionId}
                  className="profile-lifestyle"
                  aria-labelledby={titleId}
                >
                  <h2 id={titleId}>
                    {question.questionText} {!question.required && <span>(선택)</span>}
                  </h2>
                  {question.questionType === 'TEXT' ? (
                    <div className="profile-setup-field">
                      <textarea
                        aria-labelledby={titleId}
                        maxLength={2000}
                        value={answer.text}
                        onChange={(e) => update(question.questionId, { text: e.target.value })}
                      />
                    </div>
                  ) : question.questionType === 'SCALE' ? (
                    <div className="profile-setup-field">
                      <input
                        type="number"
                        aria-labelledby={titleId}
                        value={answer.number}
                        onChange={(e) => update(question.questionId, { number: e.target.value })}
                      />
                    </div>
                  ) : (
                    <div className="profile-hobby-options" role="group" aria-labelledby={titleId}>
                      {question.options.map((option) => {
                        const selected = answer.options.includes(option.optionId);
                        const childIds = option.children.map((child) => child.optionId);
                        return (
                          <div key={option.optionId} style={{ display: 'contents' }}>
                            <button
                              type="button"
                              aria-pressed={selected}
                              onClick={() => toggle(question, option.optionId, childIds)}
                            >
                              {option.optionText}
                            </button>
                            {selected &&
                              option.children.map((child) => (
                                <button
                                  type="button"
                                  key={child.optionId}
                                  aria-pressed={answer.options.includes(child.optionId)}
                                  onClick={() => toggle(question, child.optionId)}
                                >
                                  · {child.optionText}
                                </button>
                              ))}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
            {error && (
              <p role="alert" className="profile-setup-error">
                {error}
              </p>
            )}
            <div className="profile-setup-actions">
              <button
                type="button"
                className="profile-previous"
                disabled={step === 0}
                onClick={() => setStep(step - 1)}
              >
                이전
              </button>
              <button type="submit" className="profile-save">
                {saving ? '저장 중…' : step === steps.length - 1 ? '저장하고 계속' : '다음'}
              </button>
            </div>
          </fieldset>
        </form>
      </section>
    </main>
  );
}
