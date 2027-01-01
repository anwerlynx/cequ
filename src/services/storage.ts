import { Subject, Quiz, QuizAttempt, StudyTask, LectureNoteItem, LectureAttachment, Flashcard } from '../types/quiz';
import {
  upsertCourseInSupabase,
  deleteCourseFromSupabase,
  upsertLectureInSupabase,
  deleteLectureFromSupabase,
  insertAttemptInSupabase,
  upsertTaskInSupabase,
  deleteTaskFromSupabase,
  syncAllLocalDataToSupabase,
  fetchCoursesFromSupabase,
  fetchLecturesFromSupabase,
  fetchAttemptsFromSupabase,
  fetchTasksFromSupabase,
  isSupabaseConfigured,
} from './supabaseClient';
import { matchIconFromTitle } from './iconService';

// ==============================================================================
// Active User Scoped Storage Management
// Ensures complete data isolation: every account only reads and writes its own cache!
// ==============================================================================
let activeUserId: string | null = null;

export function setActiveUserId(userId: string | null): void {
  activeUserId = userId;
}

export function getActiveUserId(): string | null {
  if (activeUserId) return activeUserId;
  try {
    const cached = localStorage.getItem('cequ_auth_user');
    if (cached) {
      const u = JSON.parse(cached);
      if (u?.id) {
        activeUserId = u.id;
        return u.id;
      }
    }
  } catch {}
  return null;
}

export function getStorageKey(subKey: 'subjects' | 'quizzes' | 'attempts' | 'tasks'): string {
  const uid = getActiveUserId();
  const prefix = uid ? `cequ_user_${uid}` : 'cequ_guest';
  return `${prefix}_${subKey}`;
}

export const storageService = {
  clearUserData(): void {
    const uid = getActiveUserId();
    if (uid) {
      localStorage.removeItem(`cequ_user_${uid}_subjects`);
      localStorage.removeItem(`cequ_user_${uid}_quizzes`);
      localStorage.removeItem(`cequ_user_${uid}_attempts`);
      localStorage.removeItem(`cequ_user_${uid}_tasks`);
    }
    localStorage.removeItem('cequ_guest_subjects');
    localStorage.removeItem('cequ_guest_quizzes');
    localStorage.removeItem('cequ_guest_attempts');
    localStorage.removeItem('cequ_guest_tasks');
    localStorage.removeItem('smartquiz_subjects_v1');
    localStorage.removeItem('smartquiz_quizzes_v1');
    localStorage.removeItem('smartquiz_attempts_v1');
    localStorage.removeItem('smartquiz_tasks_v1');
  },

  getSubjects(): Subject[] {
    try {
      const key = getStorageKey('subjects');
      const data = localStorage.getItem(key);
      if (data === null) {
        localStorage.setItem(key, JSON.stringify([]));
        return [];
      }
      return JSON.parse(data);
    } catch {
      return [];
    }
  },

  saveSubject(subject: Omit<Subject, 'id' | 'createdAt' | 'updatedAt'>): Subject {
    const subjects = this.getSubjects();
    const newSubject: Subject = {
      ...subject,
      id: 'subj-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 6),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    subjects.push(newSubject);
    localStorage.setItem(getStorageKey('subjects'), JSON.stringify(subjects));
    if (isSupabaseConfigured()) {
      upsertCourseInSupabase(newSubject).catch(console.warn);
    }
    try {
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'course', id: newSubject.id } }));
    } catch {}
    return newSubject;
  },

  updateSubject(id: string, updates: Partial<Subject>): Subject | null {
    const subjects = this.getSubjects();
    const index = subjects.findIndex(s => s.id === id);
    if (index === -1) return null;
    subjects[index] = {
      ...subjects[index],
      ...updates,
      updatedAt: Date.now(),
    };
    localStorage.setItem(getStorageKey('subjects'), JSON.stringify(subjects));
    if (isSupabaseConfigured()) {
      upsertCourseInSupabase(subjects[index]).catch(console.warn);
    }
    try {
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'course', id } }));
    } catch {}
    return subjects[index];
  },

  autoAssignSubjectIcon(id: string): Subject | null {
    const subject = this.getSubjects().find(s => s.id === id);
    if (!subject) return null;
    const newIcon = matchIconFromTitle(subject.title);
    return this.updateSubject(id, { icon: newIcon });
  },

  normalizeSubjectTitle(title: string): string {
    return title
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/[\u064B-\u065F\u0670]/g, '');
  },

  findDuplicateSubject(title: string, excludeId?: string): Subject | undefined {
    const normalized = this.normalizeSubjectTitle(title);
    if (!normalized) return undefined;
    return this.getSubjects().find(
      s => s.id !== excludeId && this.normalizeSubjectTitle(s.title) === normalized
    );
  },

  mergeSubjects(targetSubjectId: string, sourceSubjectId: string): { movedQuizzes: number; movedAttempts: number } {
    if (targetSubjectId === sourceSubjectId) {
      return { movedQuizzes: 0, movedAttempts: 0 };
    }

    const allQuizzes = this.getQuizzes();
    let movedQuizzes = 0;
    const movedQuizIds = new Set<string>();

    const updatedQuizzes = allQuizzes.map(q => {
      if (q.subjectId === sourceSubjectId) {
        movedQuizzes++;
        movedQuizIds.add(q.id);
        const updated = { ...q, subjectId: targetSubjectId, updatedAt: Date.now() };
        if (isSupabaseConfigured()) {
          upsertLectureInSupabase(updated).catch(console.warn);
        }
        return updated;
      }
      return q;
    });

    localStorage.setItem(getStorageKey('quizzes'), JSON.stringify(updatedQuizzes));

    const movedAttempts = this.getAttempts().filter(a => movedQuizIds.has(a.quizId)).length;

    // Delete now-empty source subject
    const subjects = this.getSubjects().filter(s => s.id !== sourceSubjectId);
    localStorage.setItem(getStorageKey('subjects'), JSON.stringify(subjects));
    if (isSupabaseConfigured()) {
      deleteCourseFromSupabase(sourceSubjectId).catch(console.warn);
    }

    try {
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'course_merged', targetSubjectId, sourceSubjectId } }));
    } catch {}

    return { movedQuizzes, movedAttempts };
  },

  deleteSubject(id: string): void {
    const subjects = this.getSubjects().filter(s => s.id !== id);
    localStorage.setItem(getStorageKey('subjects'), JSON.stringify(subjects));

    // Also cascade delete quizzes and attempts
    const quizzes = this.getQuizzes().filter(q => q.subjectId !== id);
    localStorage.setItem(getStorageKey('quizzes'), JSON.stringify(quizzes));

    if (isSupabaseConfigured()) {
      deleteCourseFromSupabase(id).catch(console.warn);
    }
    try {
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'course_deleted', id } }));
    } catch {}
  },

  getLectureOrder(subjectId: string): string[] {
    try {
      const raw = localStorage.getItem(`cequ_lecture_order_${subjectId}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  saveLectureOrder(subjectId: string, orderedQuizIds: string[]): void {
    try {
      localStorage.setItem(`cequ_lecture_order_${subjectId}`, JSON.stringify(orderedQuizIds));
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'lecture_order', subjectId } }));
    } catch {}
  },

  extractChapterNumber(title: string): number | null {
    const match = title.match(/(?:chapter|ch\.?|lecture|lec\.?|unit|module|محاضرة|المحاضرة|فصل|الفصل|درس|الدرس)\s*#?\s*(\d+)/i)
      || title.match(/^\s*(\d+)\s*[-–.:)]/);
    if (match && match[1]) {
      const n = parseInt(match[1], 10);
      return Number.isFinite(n) ? n : null;
    }
    return null;
  },

  getQuizzes(subjectId?: string): Quiz[] {
    try {
      const key = getStorageKey('quizzes');
      const data = localStorage.getItem(key);
      let quizzes: Quiz[];
      if (data === null) {
        localStorage.setItem(key, JSON.stringify([]));
        quizzes = [];
      } else {
        quizzes = JSON.parse(data);
      }
      if (subjectId) {
        const filtered = quizzes.filter(q => q.subjectId === subjectId);
        const customOrder = this.getLectureOrder(subjectId);
        const orderMap = new Map(customOrder.map((id, idx) => [id, idx]));

        return filtered.sort((a, b) => {
          const idxA = orderMap.get(a.id);
          const idxB = orderMap.get(b.id);
          if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
          if (idxA !== undefined) return -1;
          if (idxB !== undefined) return 1;

          const chapA = this.extractChapterNumber(a.title);
          const chapB = this.extractChapterNumber(b.title);
          if (chapA !== null && chapB !== null && chapA !== chapB) {
            return chapA - chapB;
          }
          return (a.createdAt || 0) - (b.createdAt || 0);
        });
      }
      return quizzes;
    } catch {
      return [];
    }
  },

  getInProgressQuizzes(subjectId?: string): Array<{
    quiz: Quiz;
    currentIndex: number;
    answeredCount: number;
    totalQuestions: number;
  }> {
    const quizzes = this.getQuizzes(subjectId);
    const results: Array<{
      quiz: Quiz;
      currentIndex: number;
      answeredCount: number;
      totalQuestions: number;
    }> = [];

    for (const q of quizzes) {
      try {
        const raw = localStorage.getItem(`cequ_active_quiz_progress_${q.id}`);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (typeof parsed?.currentIndex !== 'number') continue;
        const answeredCount =
          parsed.feedbackMode === 'end'
            ? Object.keys(parsed.answersMap || {}).length
            : Array.isArray(parsed.userAnswers)
              ? parsed.userAnswers.length
              : 0;
        const totalQuestions = Array.isArray(parsed.questionIds)
          ? parsed.questionIds.length
          : q.questions.length;
        results.push({
          quiz: q,
          currentIndex: parsed.currentIndex,
          answeredCount,
          totalQuestions,
        });
      } catch {}
    }
    return results;
  },

  getQuiz(id: string): Quiz | null {
    const quizzes = this.getQuizzes();
    return quizzes.find(q => q.id === id) || null;
  },

  saveQuiz(quizData: Omit<Quiz, 'id' | 'createdAt' | 'updatedAt'>): Quiz {
    const quizzes = this.getQuizzes();
    const newQuiz: Quiz = {
      ...quizData,
      id: 'quiz-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 6),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    quizzes.unshift(newQuiz);
    localStorage.setItem(getStorageKey('quizzes'), JSON.stringify(quizzes));
    if (isSupabaseConfigured()) {
      upsertLectureInSupabase(newQuiz).catch(console.warn);
    }
    try {
      window.dispatchEvent(new CustomEvent('cequ_quiz_updated', { detail: { quizId: newQuiz.id } }));
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'lecture', id: newQuiz.id } }));
    } catch {}
    return newQuiz;
  },

  updateQuiz(id: string, updates: Partial<Quiz>): Quiz | null {
    const quizzes = this.getQuizzes();
    const index = quizzes.findIndex(q => q.id === id);
    if (index === -1) return null;
    quizzes[index] = {
      ...quizzes[index],
      ...updates,
      updatedAt: Date.now(),
    };
    localStorage.setItem(getStorageKey('quizzes'), JSON.stringify(quizzes));
    try {
      window.dispatchEvent(new CustomEvent('cequ_quiz_updated', { detail: { quizId: id } }));
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'lecture', id } }));
    } catch {}
    if (isSupabaseConfigured()) {
      upsertLectureInSupabase(quizzes[index]).catch(console.warn);
    }
    return quizzes[index];
  },

  addLectureNote(quizId: string, note: Omit<LectureNoteItem, 'id' | 'createdAt'>): Quiz | null {
    const quiz = this.getQuiz(quizId);
    if (!quiz) return null;
    const custom_notes = quiz.custom_notes ? [...quiz.custom_notes] : [];
    const newNote: LectureNoteItem = {
      ...note,
      id: 'note-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 6),
      createdAt: new Date().toISOString(),
    };
    custom_notes.unshift(newNote);
    return this.updateQuiz(quizId, { custom_notes });
  },

  deleteLectureNote(quizId: string, noteId: string): Quiz | null {
    const quiz = this.getQuiz(quizId);
    if (!quiz || !quiz.custom_notes) return null;
    const custom_notes = quiz.custom_notes.filter(n => n.id !== noteId);
    return this.updateQuiz(quizId, { custom_notes });
  },

  addLectureAttachment(quizId: string, attachment: Omit<LectureAttachment, 'id' | 'createdAt'>): Quiz | null {
    const quiz = this.getQuiz(quizId);
    if (!quiz) return null;
    const attachments = quiz.attachments ? [...quiz.attachments] : [];
    const newAttachment: LectureAttachment = {
      ...attachment,
      id: 'attch-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 6),
      createdAt: new Date().toISOString(),
    };
    attachments.unshift(newAttachment);
    return this.updateQuiz(quizId, { attachments });
  },

  deleteLectureAttachment(quizId: string, attachmentId: string): Quiz | null {
    const quiz = this.getQuiz(quizId);
    if (!quiz || !quiz.attachments) return null;
    const attachments = quiz.attachments.filter(a => a.id !== attachmentId);
    return this.updateQuiz(quizId, { attachments });
  },

  updateFlashcard(quizId: string, flashcardId: string, updates: Partial<Flashcard>): Quiz | null {
    const quiz = this.getQuiz(quizId);
    if (!quiz) return null;
    const flashcards = (quiz.flashcards || []).map(fc => {
      if (fc.id === flashcardId) {
        return { ...fc, ...updates };
      }
      return fc;
    });
    return this.updateQuiz(quizId, { flashcards });
  },

  setFlashcards(quizId: string, flashcards: Flashcard[]): Quiz | null {
    return this.updateQuiz(quizId, { flashcards });
  },

  addFlashcard(quizId: string, card: Omit<Flashcard, 'id'>): Quiz | null {
    const quiz = this.getQuiz(quizId);
    if (!quiz) return null;
    const flashcards = quiz.flashcards ? [...quiz.flashcards] : [];
    const newCard: Flashcard = {
      ...card,
      id: 'fc-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 6),
    };
    flashcards.push(newCard);
    return this.updateQuiz(quizId, { flashcards });
  },

  deleteFlashcard(quizId: string, flashcardId: string): Quiz | null {
    const quiz = this.getQuiz(quizId);
    if (!quiz || !quiz.flashcards) return null;
    const flashcards = quiz.flashcards.filter(c => c.id !== flashcardId);
    return this.updateQuiz(quizId, { flashcards });
  },

  updateLectureSummary(quizId: string, summary: string, tldr_points?: string[]): Quiz | null {
    const updates: Partial<Quiz> = { lecture_summary: summary };
    if (tldr_points !== undefined) {
      updates.tldr_points = tldr_points;
    }
    return this.updateQuiz(quizId, updates);
  },

  deleteQuiz(id: string): void {
    const quizzes = this.getQuizzes().filter(q => q.id !== id);
    localStorage.setItem(getStorageKey('quizzes'), JSON.stringify(quizzes));

    // Cascade delete attempts for this quiz
    const attempts = this.getAttempts().filter(a => a.quizId !== id);
    localStorage.setItem(getStorageKey('attempts'), JSON.stringify(attempts));

    if (isSupabaseConfigured()) {
      deleteLectureFromSupabase(id).catch(console.warn);
    }
    try {
      window.dispatchEvent(new CustomEvent('cequ_quiz_updated', { detail: { quizId: id } }));
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'lecture_deleted', id } }));
    } catch {}
  },

  getAttempts(quizId?: string): QuizAttempt[] {
    try {
      const key = getStorageKey('attempts');
      const data = localStorage.getItem(key);
      let attempts: QuizAttempt[];
      if (!data) {
        localStorage.setItem(key, JSON.stringify([]));
        attempts = [];
      } else {
        attempts = JSON.parse(data);
      }
      if (quizId) {
        return attempts.filter(a => a.quizId === quizId).sort((a, b) => b.timestamp - a.timestamp);
      }
      return attempts.sort((a, b) => b.timestamp - a.timestamp);
    } catch {
      return [];
    }
  },

  saveAttempt(attempt: Omit<QuizAttempt, 'id' | 'timestamp'>): QuizAttempt {
    const attempts = this.getAttempts();
    const newAttempt: QuizAttempt = {
      ...attempt,
      id: 'att-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 6),
      timestamp: Date.now(),
    };
    attempts.unshift(newAttempt);
    localStorage.setItem(getStorageKey('attempts'), JSON.stringify(attempts));
    if (isSupabaseConfigured()) {
      insertAttemptInSupabase(newAttempt).catch(console.warn);
    }
    try {
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'attempt', id: newAttempt.id } }));
    } catch {}
    return newAttempt;
  },

  getSubjectStats(subjectId: string): {
    totalQuizzes: number;
    totalQuestions: number;
    testedLectures: number;
    avgMastery: number;
    lastScore: number | null;
  } {
    const quizzes = this.getQuizzes(subjectId);
    const totalQuizzes = quizzes.length;
    const totalQuestions = quizzes.reduce((sum, q) => sum + (q.questions ? q.questions.length : 0), 0);

    if (totalQuizzes === 0) {
      return { totalQuizzes: 0, totalQuestions: 0, testedLectures: 0, avgMastery: 0, lastScore: null };
    }

    const quizMap = new Map(quizzes.map(q => [q.id, q]));
    const attempts = this.getAttempts().filter(a => quizMap.has(a.quizId));

    // Only full attempts (answered >= quiz.questions.length) count toward official Mastery & Coverage
    const fullAttempts = attempts.filter(a => {
      const q = quizMap.get(a.quizId);
      return q && q.questions.length > 0 && a.totalQuestions >= q.questions.length;
    });

    if (fullAttempts.length === 0) {
      return { totalQuizzes, totalQuestions, testedLectures: 0, avgMastery: 0, lastScore: null };
    }

    const latestFullByQuiz = new Map<string, QuizAttempt>();
    for (const att of fullAttempts) {
      if (!latestFullByQuiz.has(att.quizId) || latestFullByQuiz.get(att.quizId)!.timestamp < att.timestamp) {
        latestFullByQuiz.set(att.quizId, att);
      }
    }

    const latestList = Array.from(latestFullByQuiz.values());
    const testedLectures = latestList.length;
    const avgFullAccuracy = latestList.reduce((acc, a) => acc + a.accuracy, 0) / testedLectures;
    const coverage = testedLectures / totalQuizzes;
    const avgMastery = Math.round(avgFullAccuracy * coverage);
    const lastScore = fullAttempts[0].accuracy;

    return { totalQuizzes, totalQuestions, testedLectures, avgMastery, lastScore };
  },

  getStudyTasks(): StudyTask[] {
    try {
      const key = getStorageKey('tasks');
      const data = localStorage.getItem(key);
      if (!data) {
        localStorage.setItem(key, JSON.stringify([]));
        return [];
      }
      return JSON.parse(data);
    } catch {
      return [];
    }
  },

  toggleStudyTask(taskId: string): StudyTask[] {
    const tasks = this.getStudyTasks().map(t =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );
    localStorage.setItem(getStorageKey('tasks'), JSON.stringify(tasks));
    const target = tasks.find(t => t.id === taskId);
    if (target && isSupabaseConfigured()) {
      upsertTaskInSupabase(target).catch(console.warn);
    }
    try {
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'task', id: taskId } }));
    } catch {}
    return tasks;
  },

  saveStudyTask(task: Omit<StudyTask, 'id'>): StudyTask {
    const tasks = this.getStudyTasks();
    const newTask: StudyTask = {
      ...task,
      id: 'task-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 6),
    };
    tasks.push(newTask);
    localStorage.setItem(getStorageKey('tasks'), JSON.stringify(tasks));
    if (isSupabaseConfigured()) {
      upsertTaskInSupabase(newTask).catch(console.warn);
    }
    try {
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'task', id: newTask.id } }));
    } catch {}
    return newTask;
  },

  deleteStudyTask(taskId: string): void {
    const tasks = this.getStudyTasks().filter(t => t.id !== taskId);
    localStorage.setItem(getStorageKey('tasks'), JSON.stringify(tasks));
    if (isSupabaseConfigured()) {
      deleteTaskFromSupabase(taskId).catch(console.warn);
    }
    try {
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'task_deleted', id: taskId } }));
    } catch {}
  },

  async syncAllToSupabase() {
    return syncAllLocalDataToSupabase({
      subjects: this.getSubjects(),
      quizzes: this.getQuizzes(),
      attempts: this.getAttempts(),
      tasks: this.getStudyTasks(),
    });
  },

  async pullFromSupabase(): Promise<{
    success: boolean;
    counts: { subjects: number; quizzes: number; attempts: number; tasks: number };
    error?: string;
  }> {
    if (!isSupabaseConfigured()) {
      return {
        success: false,
        counts: { subjects: 0, quizzes: 0, attempts: 0, tasks: 0 },
        error: 'Supabase is not configured',
      };
    }

    try {
      const [remoteCourses, remoteLectures, remoteAttempts, remoteTasks] = await Promise.all([
        fetchCoursesFromSupabase(),
        fetchLecturesFromSupabase(),
        fetchAttemptsFromSupabase(),
        fetchTasksFromSupabase(),
      ]);

      let subCount = 0;
      let quizCount = 0;
      let attCount = 0;
      let taskCount = 0;

      if (remoteCourses !== null) {
        localStorage.setItem(getStorageKey('subjects'), JSON.stringify(remoteCourses));
        subCount = remoteCourses.length;
      }

      if (remoteLectures !== null) {
        localStorage.setItem(getStorageKey('quizzes'), JSON.stringify(remoteLectures));
        quizCount = remoteLectures.length;
      }

      if (remoteAttempts !== null) {
        localStorage.setItem(getStorageKey('attempts'), JSON.stringify(remoteAttempts));
        attCount = remoteAttempts.length;
      }

      if (remoteTasks !== null) {
        localStorage.setItem(getStorageKey('tasks'), JSON.stringify(remoteTasks));
        taskCount = remoteTasks.length;
      }

      try {
        window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { source: 'supabase_pull' } }));
      } catch {}

      return {
        success: true,
        counts: { subjects: subCount, quizzes: quizCount, attempts: attCount, tasks: taskCount },
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        success: false,
        counts: { subjects: 0, quizzes: 0, attempts: 0, tasks: 0 },
        error: msg,
      };
    }
  },

  generateWeeklyPlanFromSubjects(): StudyTask[] {
    const subjects = this.getSubjects();
    const quizzes = this.getQuizzes();
    const days: ('Sun' | 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat')[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'];

    const newTasks: StudyTask[] = [];
    days.forEach((day, index) => {
      const subj = subjects[index % subjects.length];
      const subjQuizzes = quizzes.filter(q => q.subjectId === subj?.id);
      const quiz = subjQuizzes[0];

      if (subj) {
        newTasks.push({
          id: 'task-gen-' + index + '-' + Date.now(),
          day,
          subjectId: subj.id,
          quizId: quiz?.id,
          title: quiz ? `اختبار تدريبي: ${quiz.title}` : `مراجعة وتلخيص مفاهيم ${subj.title}`,
          targetQuestions: quiz ? quiz.questions.length : 10,
          completed: false,
          timeEstimatedMinutes: 20,
        });
      }
    });

    localStorage.setItem(getStorageKey('tasks'), JSON.stringify(newTasks));
    if (isSupabaseConfigured()) {
      newTasks.forEach(t => upsertTaskInSupabase(t).catch(console.warn));
    }
    try {
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'tasks_plan_generated' } }));
    } catch {}
    return newTasks;
  }
};
