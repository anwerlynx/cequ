export type Difficulty = 'easy' | 'medium' | 'hard';
export type Language = 'ar' | 'en';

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

export type FeedbackMode = 'instant' | 'end';

export interface PromptConfig {
  numQuestions: 5 | 10 | 15 | 20;
  difficulty: Difficulty;
  language: Language;
  includeExplanations: boolean;
}

export type DayOfWeek = 'Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';

export interface StudyTask {
  id: string;
  day: DayOfWeek;
  subjectId: string;
  quizId?: string;
  title: string;
  targetQuestions: number;
  completed: boolean;
  timeEstimatedMinutes: number;
}

