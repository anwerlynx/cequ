import type { Flashcard, Question } from '../types/quiz';

export type SpacedRepetitionRating = 'again' | 'good' | 'easy';

export interface SM2Result {
  easeFactor: number;
  interval: number;
  repetitions: number;
  nextReviewDate: number;
}

/**
 * Calculates updated SM-2 parameters based on recall quality.
 *
 * Ratings:
 * - 'again' (Failed recall): Reset repetitions to 0, interval to 1 day, lower ease factor.
 * - 'good' (Standard recall): Normal interval scaling (1d -> 6d -> I*EF).
 * - 'easy' (Effortless recall): Boosted interval (3d -> 8d -> I*EF*1.3), increase ease factor.
 */
export function calculateSM2(
  rating: SpacedRepetitionRating,
  current: {
    easeFactor?: number;
    interval?: number;
    repetitions?: number;
  }
): SM2Result {
  const currentEF = current.easeFactor ?? 2.5;
  const currentInterval = current.interval ?? 0;
  const currentReps = current.repetitions ?? 0;

  let newEF = currentEF;
  let newInterval = 1;
  let newReps = 0;

  if (rating === 'again') {
    newReps = 0;
    newInterval = 1;
    newEF = Math.max(1.3, currentEF - 0.2);
  } else if (rating === 'good') {
    newReps = currentReps + 1;
    if (newReps === 1) {
      newInterval = 1;
    } else if (newReps === 2) {
      newInterval = 6;
    } else {
      newInterval = Math.max(1, Math.round(currentInterval * currentEF));
    }
    // SM-2 formula for q=4 keeps EF steady
    newEF = Math.max(1.3, currentEF);
  } else {
    // 'easy'
    newReps = currentReps + 1;
    if (newReps === 1) {
      newInterval = 3;
    } else if (newReps === 2) {
      newInterval = 8;
    } else {
      newInterval = Math.max(1, Math.round(currentInterval * currentEF * 1.3));
    }
    newEF = Math.max(1.3, currentEF + 0.15);
  }

  const DAY_MS = 24 * 60 * 60 * 1000;
  const nextReviewDate = Date.now() + newInterval * DAY_MS;

  return {
    easeFactor: Number(newEF.toFixed(2)),
    interval: newInterval,
    repetitions: newReps,
    nextReviewDate,
  };
}

/**
 * Returns true if a card is currently due or overdue for review
 */
export function isDueForReview(card: { nextReviewDate?: number }): boolean {
  if (!card.nextReviewDate) return true;
  return card.nextReviewDate <= Date.now();
}

/**
 * Human readable localized interval string
 */
export function formatIntervalDays(days: number, isArabic = false): string {
  if (days <= 0) return isArabic ? 'اليوم' : 'Today';
  if (days === 1) return isArabic ? 'غداً (يوم)' : '1 day';
  if (days === 2) return isArabic ? 'بعد يومين' : '2 days';
  if (days <= 10) return isArabic ? `بعد ${days} أيام` : `${days} days`;
  if (days >= 30) {
    const months = Math.round(days / 30);
    return isArabic ? `بعد ${months} شهر` : `${months}mo`;
  }
  return isArabic ? `بعد ${days} يوماً` : `${days} days`;
}

/**
 * Derives initial high-yield flashcards from existing quiz questions and explanations
 */
export function generateFlashcardsFromQuestions(questions: Question[]): Flashcard[] {
  return questions.map((q, idx) => {
    const correctOption = q.options[q.correct_index] || '';
    return {
      id: 'fc-auto-' + Date.now().toString(36) + '-' + (idx + 1) + '-' + Math.random().toString(36).substring(2, 5),
      front: q.question_text,
      back: `${correctOption}\n\n💡 ${q.explanation}`,
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      nextReviewDate: Date.now(),
    };
  });
}

/**
 * Computes deck spaced-repetition statistics
 */
export function calculateDeckStats(cards: Flashcard[]) {
  const total = cards.length;
  let due = 0;
  let mastered = 0;
  let learning = 0;

  for (const c of cards) {
    if (isDueForReview(c)) {
      due++;
    }
    if ((c.repetitions || 0) >= 3 && (c.interval || 0) >= 6) {
      mastered++;
    } else {
      learning++;
    }
  }

  return { total, due, mastered, learning };
}
