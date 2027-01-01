import { MistakeItem, Quiz, Question } from '../types/quiz';
import { getActiveUserId } from './storage';

const DAY_MS = 24 * 60 * 60 * 1000;

function getMistakesKey(): string {
  const uid = getActiveUserId();
  return uid ? `cequ_user_${uid}_mistakes` : 'cequ_guest_mistakes';
}

function getFlaggedKey(): string {
  const uid = getActiveUserId();
  return uid ? `cequ_user_${uid}_flagged` : 'cequ_guest_flagged';
}

export const mistakeBank = {
  getAll(): MistakeItem[] {
    try {
      const raw = localStorage.getItem(getMistakesKey());
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  saveAll(items: MistakeItem[]): void {
    try {
      localStorage.setItem(getMistakesKey(), JSON.stringify(items));
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'mistakes' } }));
    } catch {}
  },

  /**
   * Records a wrong answer: due tomorrow (intervalDays = 1).
   */
  recordWrong(params: {
    questionId: string;
    quizId: string;
    subjectId: string;
    topic?: string;
    chapter?: string;
  }): MistakeItem[] {
    const items = this.getAll();
    const now = Date.now();
    const tomorrow = now + DAY_MS;
    const idx = items.findIndex(m => m.questionId === params.questionId);

    if (idx >= 0) {
      items[idx] = {
        ...items[idx],
        topic: params.topic || items[idx].topic,
        chapter: params.chapter || items[idx].chapter,
        wrongCount: items[idx].wrongCount + 1,
        dueAt: tomorrow,
        intervalDays: 1,
        mastered: false,
        updatedAt: now,
      };
    } else {
      items.unshift({
        questionId: params.questionId,
        quizId: params.quizId,
        subjectId: params.subjectId,
        topic: params.topic,
        chapter: params.chapter,
        wrongCount: 1,
        dueAt: tomorrow,
        intervalDays: 1,
        mastered: false,
        updatedAt: now,
      });
    }

    this.saveAll(items);
    return items;
  },

  /**
   * Records a batch of wrong answers from a completed quiz attempt.
   */
  recordWrongBatch(quiz: Quiz, missedQuestionIds: string[]): void {
    if (!missedQuestionIds || missedQuestionIds.length === 0) return;
    const qMap = new Map(quiz.questions.map(q => [q.id, q]));
    for (const qId of missedQuestionIds) {
      const q = qMap.get(qId);
      this.recordWrong({
        questionId: qId,
        quizId: quiz.id,
        subjectId: quiz.subjectId,
        topic: q?.topic,
        chapter: q?.chapter,
      });
    }
  },

  /**
   * Records a correct review of a mistake:
   * interval 1 -> 3 days -> 7 days -> mastered!
   */
  recordCorrectReview(questionId: string): MistakeItem[] {
    const items = this.getAll();
    const now = Date.now();
    const idx = items.findIndex(m => m.questionId === questionId);
    if (idx === -1) return items;

    const current = items[idx];
    if (current.intervalDays <= 1) {
      items[idx] = {
        ...current,
        intervalDays: 3,
        dueAt: now + 3 * DAY_MS,
        mastered: false,
        updatedAt: now,
      };
    } else if (current.intervalDays < 7) {
      items[idx] = {
        ...current,
        intervalDays: 7,
        dueAt: now + 7 * DAY_MS,
        mastered: false,
        updatedAt: now,
      };
    } else {
      items[idx] = {
        ...current,
        mastered: true,
        updatedAt: now,
      };
    }

    this.saveAll(items);
    return items;
  },

  getActive(): MistakeItem[] {
    return this.getAll().filter(m => !m.mastered);
  },

  getDueToday(now = Date.now()): MistakeItem[] {
    return this.getAll().filter(m => !m.mastered && m.dueAt <= now);
  },

  clearSubjectMistakes(subjectId?: string): MistakeItem[] {
    const prev = this.getAll();
    const next = subjectId ? prev.filter(m => m.subjectId !== subjectId) : [];
    this.saveAll(next);
    return prev;
  },

  restoreAll(items: MistakeItem[]): void {
    this.saveAll(items);
  },

  // Flagged / Bookmarked questions persistence
  getFlaggedIds(): string[] {
    try {
      const raw = localStorage.getItem(getFlaggedKey());
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  toggleFlag(questionId: string): string[] {
    const current = new Set(this.getFlaggedIds());
    if (current.has(questionId)) {
      current.delete(questionId);
    } else {
      current.add(questionId);
    }
    const next = Array.from(current);
    try {
      localStorage.setItem(getFlaggedKey(), JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'flagged' } }));
    } catch {}
    return next;
  },

  isFlagged(questionId: string): boolean {
    return this.getFlaggedIds().includes(questionId);
  },
};

export function createFlashcardsFromQuestions(questions: Question[]): Array<{
  front: string;
  back: string;
  easeFactor: number;
  interval: number;
  repetitions: number;
  nextReviewDate: number;
}> {
  const now = Date.now();
  return questions.map(q => {
    const correctOption = q.options[q.correct_index] || '';
    const backParts = [correctOption];
    if (q.explanation) {
      backParts.push(q.explanation);
    }
    return {
      front: q.question_text,
      back: backParts.join('\n\n'),
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      nextReviewDate: now,
    };
  });
}
