export type Difficulty = 'easy' | 'medium' | 'hard';
export type Language = 'ar' | 'en';

export type LectureNoteTag = 'important' | 'tip' | 'formula';

export interface LectureNoteItem {
  id: string;
  tag: LectureNoteTag;
  text: string;
  createdAt: string;
}

export interface LectureAttachment {
  id: string;
  dataUrl?: string;
  caption?: string;
  name?: string;
  url?: string;
  size?: number;
  type?: string;
  createdAt: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  term_en?: string;
  easeFactor: number;
  interval: number;
  repetitions: number;
  nextReviewDate: number;
}

export interface Question {
  id: string;
  question_text: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

export interface Quiz {
  id: string;
  subjectId: string;
  title: string;
  lecture_summary: string;
  tldr_points?: string[];
  custom_notes?: LectureNoteItem[];
  attachments?: LectureAttachment[];
  flashcards?: Flashcard[];
  smart_prompt?: string;
  questions: Question[];
  difficulty: Difficulty;
  language: Language;
  createdAt: number;
  updatedAt: number;
}

export interface UserAnswer {
  questionId: string;
  selectedIndex: number;
  isCorrect: boolean;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  timestamp: number;
  totalQuestions: number;
  score: number;
  accuracy: number;
  timeSpentSeconds: number;
  userAnswers: UserAnswer[];
  missedQuestionIds: string[];
  timeExpired?: boolean;
  timeLimitMinutes?: number;
}

export interface Subject {
  id: string;
  title: string;
  description: string;
  color: string;
  icon: string;
  createdAt: number;
  updatedAt: number;
}

export interface PromptConfig {
  numQuestions: 5 | 10 | 15 | 20;
  difficulty: Difficulty;
  language: Language;
  includeExplanations: boolean;
}

export type SyncActionType =
  | 'upsert_course'
  | 'delete_course'
  | 'upsert_lecture'
  | 'delete_lecture'
  | 'insert_attempt'
  | 'upsert_mistake'
  | 'delete_mistake';

export interface SyncQueueItem {
  id: string;
  action: SyncActionType;
  payload: any;
  timestamp: number;
  attempts: number;
}
