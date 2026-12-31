import { Quiz, QuizAttempt } from '../types/quiz';

const GUEST_PROFILE_PREFIX = 'cequ_guest_profile_';
const GUEST_ATTEMPTS_PREFIX = 'cequ_guest_attempts_';

export const guestStorage = {
  getGuestName(shareCode: string): string | null {
    if (!shareCode) return null;
    try {
      const raw = localStorage.getItem(`${GUEST_PROFILE_PREFIX}${shareCode}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return typeof parsed?.name === 'string' && parsed.name.trim() ? parsed.name.trim() : null;
    } catch {
      return null;
    }
  },

  setGuestName(shareCode: string, name: string): void {
    if (!shareCode) return;
    try {
      const trimmed = name.trim();
      if (!trimmed) {
        localStorage.removeItem(`${GUEST_PROFILE_PREFIX}${shareCode}`);
        return;
      }
      localStorage.setItem(
        `${GUEST_PROFILE_PREFIX}${shareCode}`,
        JSON.stringify({ name: trimmed, updatedAt: Date.now() })
      );
    } catch {}
  },

  clearGuestName(shareCode: string): void {
    if (!shareCode) return;
    try {
      localStorage.removeItem(`${GUEST_PROFILE_PREFIX}${shareCode}`);
    } catch {}
  },

  getAttempts(shareCode: string): QuizAttempt[] {
    if (!shareCode) return [];
    try {
      const raw = localStorage.getItem(`${GUEST_ATTEMPTS_PREFIX}${shareCode}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  saveAttempt(shareCode: string, attempt: QuizAttempt): QuizAttempt[] {
    if (!shareCode) return [];
    const existing = this.getAttempts(shareCode);
    const updated = [attempt, ...existing].slice(0, 100);
    try {
      localStorage.setItem(`${GUEST_ATTEMPTS_PREFIX}${shareCode}`, JSON.stringify(updated));
    } catch {}
    return updated;
  },

  getQuizProgress(shareCode: string, quizId: string) {
    const attempts = this.getAttempts(shareCode).filter(a => a.quizId === quizId);
    if (attempts.length === 0) {
      return {
        attemptsCount: 0,
        lastAccuracy: null as number | null,
        bestAccuracy: null as number | null,
        missedQuestionIds: [] as string[],
      };
    }

    const latest = attempts[0];
    const bestAccuracy = Math.max(...attempts.map(a => a.accuracy));

    return {
      attemptsCount: attempts.length,
      lastAccuracy: latest.accuracy,
      bestAccuracy,
      missedQuestionIds: latest.missedQuestionIds || [],
    };
  },

  getSubjectStats(shareCode: string, quizzes: Quiz[]) {
    const totalQuizzes = quizzes.length;
    const totalQuestions = quizzes.reduce((sum, q) => sum + (q.questions?.length || 0), 0);
    const attempts = this.getAttempts(shareCode);

    const quizMasteries: number[] = [];
    for (const q of quizzes) {
      const qAttempts = attempts.filter(a => a.quizId === q.id);
      if (qAttempts.length > 0) {
        quizMasteries.push(qAttempts[0].accuracy);
      }
    }

    const avgMastery =
      quizMasteries.length > 0
        ? Math.round(quizMasteries.reduce((sum, val) => sum + val, 0) / quizMasteries.length)
        : 0;

    return {
      totalQuizzes,
      totalQuestions,
      avgMastery,
      totalAttempts: attempts.length,
    };
  },
};
