export type Difficulty = 'easy' | 'medium' | 'hard';
export type Language = 'ar' | 'en';

export type LectureNoteTag = 'important' | 'tip' | 'formula';

export interface LectureNoteItem {
  id: string;
  tag: LectureNoteTag; // 'important' = 🔥 هام للامتحان | 'tip' = 💡 فكرة / ملاحظة | 'formula' = 📐 قانون / قاعدة
  text: string;
  createdAt: string;
}

export interface LectureAttachment {
  id: string;
  dataUrl: string; // Compressed WebP/JPEG data URL (canvas compressed)
  caption: string;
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

export interface StructuredExplanation {
  meaning_ar?: string;
  why_correct?: string;
  why_wrong?: Record<string, string>;
  deciding_keyword?: string;
}

export interface KeywordHint {
  question_keyword: string;
  answer_keyword: string;
  link_ar: string;
  color?: string;
}

export interface StrokePoint {
  x: number;
  y: number;
}

export interface DrawingStroke {
  tool: 'pen' | 'highlighter';
  color: string;
  width: number;
  points: StrokePoint[];
}

export type QuestionType = 'mcq' | 'true_false' | 'mixed';

export interface Question {
  id: string;
  question_text: string;
  question_type?: 'mcq' | 'true_false';
  options: string[];
  correct_index: number;
  explanation: string;
  structured_explanation?: StructuredExplanation;
  keyword_hint?: KeywordHint;
  chapter?: string;
  topic?: string;
  difficulty?: Difficulty;
  source?: string;
  tags?: string[];
}

export interface Quiz {
  id: string;
  subjectId: string;
  title: string;
  lecture_summary: string;
  tldr_points?: string[]; // Quick bullet takeaways
  custom_notes?: LectureNoteItem[];
  attachments?: LectureAttachment[];
  flashcards?: Flashcard[];
  smart_prompt?: string; // Stored Smart Prompt instruction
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
  timeMs?: number;
  flagged?: boolean;
  strokes?: DrawingStroke[];
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  mode?: FeedbackMode;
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

export type QuizSourceFilter = 'all' | 'mistakes' | 'unseen' | 'flagged';

export interface QuizSetupConfig {
  mode: FeedbackMode;
  questionCount: number; // 0 means 'all'
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  timeLimitMinutes: number; // 0 means untimed
  sourceFilter: QuizSourceFilter;
  showKeywordHint?: boolean;
}

export interface MistakeItem {
  questionId: string;
  quizId: string;
  subjectId: string;
  topic?: string;
  chapter?: string;
  wrongCount: number;
  dueAt: number;
  intervalDays: number;
  mastered: boolean;
  updatedAt: number;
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
  keywordColor?: string;
  questionType?: QuestionType;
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

export interface SharedLecturePayloadItem {
  title: string;
  lecture_summary: string;
  tldr_points: string[];
  flashcards: Flashcard[];
  questions: Question[];
  difficulty: Difficulty;
  language: Language;
}

export interface SharedLecture {
  id: string;
  share_code: string;
  author_id?: string;
  author_email?: string;
  course_title: string;
  course_color: string;
  course_icon: string;
  course_description?: string;
  lecture_title: string;
  lecture_summary: string;
  tldr_points: string[];
  custom_notes: LectureNoteItem[];
  attachments: LectureAttachment[];
  flashcards: Flashcard[];
  questions: Question[];
  difficulty: Difficulty;
  language: Language;
  share_type?: 'lecture' | 'subject';
  require_auth?: boolean;
  lectures_payload?: SharedLecturePayloadItem[];
  views_count?: number;
  imports_count?: number;
  created_at?: string;
}



