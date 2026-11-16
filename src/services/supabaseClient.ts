import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Subject, Quiz, QuizAttempt, StudyTask } from '../types/quiz';

const SUPABASE_CONFIG_KEY = 'cequ_supabase_config';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export function getSupabaseConfig(): SupabaseConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey };
  }

  try {
    const saved = localStorage.getItem(SUPABASE_CONFIG_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.url && parsed.anonKey) {
        return { url: parsed.url.trim(), anonKey: parsed.anonKey.trim() };
      }
    }
  } catch {}

  return { url: '', anonKey: '' };
}

export function saveSupabaseConfig(url: string, anonKey: string): void {
  localStorage.setItem(
    SUPABASE_CONFIG_KEY,
    JSON.stringify({ url: url.trim(), anonKey: anonKey.trim() })
  );
  // Re-initialize client
  _cachedClient = null;
}

export function clearSupabaseConfig(): void {
  localStorage.removeItem(SUPABASE_CONFIG_KEY);
  _cachedClient = null;
}

export function isSupabaseConfigured(): boolean {
  const cfg = getSupabaseConfig();
  return !!(cfg.url && cfg.anonKey && cfg.url.startsWith('https://'));
}

let _cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (_cachedClient) return _cachedClient;

  const cfg = getSupabaseConfig();
  if (!cfg.url || !cfg.anonKey || !cfg.url.startsWith('https://')) {
    return null;
  }

  try {
    _cachedClient = createClient(cfg.url, cfg.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: typeof window !== 'undefined' ? window.localStorage : undefined,
      },
    });
    return _cachedClient;
  } catch (err) {
    console.warn('Failed to initialize Supabase client:', err);
    return null;
  }
}

/**
 * Tests connection to Supabase database
 */
export async function testSupabaseConnection(): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, message: 'Supabase credentials are not configured.' };
  }

  try {
    const { error } = await client.from('courses').select('id').limit(1);
    if (error) {
      return { ok: false, message: `Database error: ${error.message}` };
    }
    return { ok: true, message: 'Connected to Supabase successfully!' };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, message: `Network error: ${msg}` };
  }
}

// ==========================================
// DATA MAPPING & ASYNC OPERATIONS
// ==========================================

export async function fetchCoursesFromSupabase(): Promise<Subject[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const user = (await client.auth.getUser()).data.user;
    if (!user) {
      return [];
    }
    const { data, error } = await client
      .from('courses')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error || !data) {
      console.warn('Failed to fetch courses from Supabase:', error);
      return null;
    }

    return data.map(row => ({
      id: row.id,
      title: row.title,
      description: row.description || '',
      color: row.color || '#4F46E5',
      icon: row.icon_name || 'BookOpen',
      createdAt: new Date(row.created_at).getTime(),
      updatedAt: new Date(row.updated_at || row.created_at).getTime(),
    }));
  } catch {
    return null;
  }
}

export async function upsertCourseInSupabase(subject: Subject): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const user = (await client.auth.getUser()).data.user;
    if (!user) {
      console.warn('Cannot upsert course: User is not authenticated.');
      return false;
    }

    const { error } = await client.from('courses').upsert({
      id: subject.id,
      title: subject.title,
      description: subject.description,
      color: subject.color,
      icon_name: subject.icon,
      user_id: user.id,
      updated_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}

export async function deleteCourseFromSupabase(id: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const user = (await client.auth.getUser()).data.user;
    if (!user) return false;

    const { error } = await client.from('courses').delete().eq('id', id).eq('user_id', user.id);
    return !error;
  } catch {
    return false;
  }
}

export async function fetchLecturesFromSupabase(courseId?: string): Promise<Quiz[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const user = (await client.auth.getUser()).data.user;
    if (!user) {
      return [];
    }
    let query = client
      .from('lectures')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (courseId) {
      query = query.eq('course_id', courseId);
    }

    const { data, error } = await query;
    if (error || !data) {
      console.warn('Failed to fetch lectures from Supabase:', error);
      return null;
    }

    return data.map(row => ({
      id: row.id,
      subjectId: row.course_id,
      title: row.title,
      lecture_summary: row.lecture_summary || '',
      tldr_points: row.tldr_points || [],
      custom_notes: row.custom_notes || [],
      attachments: row.attachments || [],
      flashcards: row.flashcards || [],
      questions: row.questions || [],
      difficulty: row.difficulty || 'medium',
      language: row.language || 'ar',
      createdAt: new Date(row.created_at).getTime(),
      updatedAt: new Date(row.updated_at || row.created_at).getTime(),
    }));
  } catch {
    return null;
  }
}

export async function upsertLectureInSupabase(quiz: Quiz): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const user = (await client.auth.getUser()).data.user;
    if (!user) {
      console.warn('Cannot upsert lecture: User is not authenticated.');
      return false;
    }
    const userId = user.id;

    // 1. Ensure parent course exists in Supabase to satisfy foreign key constraint
    if (quiz.subjectId) {
      const { data: cExists } = await client.from('courses').select('id').eq('id', quiz.subjectId).eq('user_id', userId).maybeSingle();
      if (!cExists) {
        const savedSubjects = localStorage.getItem('smartquiz_subjects_v1');
        if (savedSubjects) {
          try {
            const list: Subject[] = JSON.parse(savedSubjects);
            const foundCourse = list.find(s => s.id === quiz.subjectId);
            if (foundCourse) {
              await upsertCourseInSupabase(foundCourse);
            }
          } catch {}
        }
      }
    }

    // 2. Upsert the lecture with full notebook details
    const payload: any = {
      id: quiz.id,
      course_id: quiz.subjectId,
      title: quiz.title,
      lecture_summary: quiz.lecture_summary || '',
      tldr_points: quiz.tldr_points || [],
      custom_notes: quiz.custom_notes || [],
      attachments: quiz.attachments || [],
      questions: quiz.questions || [],
      difficulty: quiz.difficulty || 'medium',
      language: quiz.language || 'ar',
      user_id: userId,
      updated_at: new Date().toISOString(),
    };
    if (quiz.flashcards && quiz.flashcards.length > 0) {
      payload.flashcards = quiz.flashcards;
    }

    let { error } = await client.from('lectures').upsert(payload);
    if (error && error.message?.includes("'flashcards' column")) {
      delete payload.flashcards;
      const retry = await client.from('lectures').upsert(payload);
      error = retry.error;
    }

    if (error) {
      console.warn('upsertLectureInSupabase warning:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('upsertLectureInSupabase exception:', err);
    return false;
  }
}

export async function deleteLectureFromSupabase(id: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const user = (await client.auth.getUser()).data.user;
    if (!user) return false;

    const { error } = await client.from('lectures').delete().eq('id', id).eq('user_id', user.id);
    return !error;
  } catch {
    return false;
  }
}

/**
 * Uploads a compressed lecture attachment (WebP/JPEG) to Supabase Storage bucket `lecture-attachments`.
 * Returns the public URL, or null on failure.
 */
export async function uploadLectureAttachment(
  userId: string,
  lectureId: string,
  fileName: string,
  blobOrFile: Blob | File
): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const ext = blobOrFile.type.includes('png')
      ? 'png'
      : blobOrFile.type.includes('jpeg') || blobOrFile.type.includes('jpg')
      ? 'jpg'
      : 'webp';

    const cleanBaseName = fileName
      .replace(/\.[^/.]+$/, '')
      .replace(/[^a-zA-Z0-9_\u0600-\u06FF-]/g, '_')
      .slice(0, 40);

    const filePath = `${userId}/${lectureId}/${Date.now()}_${cleanBaseName || 'img'}.${ext}`;

    const { error } = await client.storage
      .from('lecture-attachments')
      .upload(filePath, blobOrFile, {
        contentType: blobOrFile.type || 'image/webp',
        cacheControl: '31536000',
        upsert: true,
      });

    if (error) {
      console.warn('Supabase storage upload error:', error.message);
      return null;
    }

    const { data } = client.storage.from('lecture-attachments').getPublicUrl(filePath);
    return data.publicUrl;
  } catch (err) {
    console.warn('uploadLectureAttachment exception:', err);
    return null;
  }
}

/**
 * Removes an attachment from Supabase Storage `lecture-attachments`.
 */
export async function deleteLectureAttachmentFromStorage(urlOrPath: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client || !urlOrPath) return false;

  try {
    let filePath = urlOrPath;
    if (urlOrPath.includes('/lecture-attachments/')) {
      filePath = urlOrPath.split('/lecture-attachments/')[1];
    }
    // Remove query params if any
    filePath = filePath.split('?')[0];

    const { error } = await client.storage
      .from('lecture-attachments')
      .remove([filePath]);

    if (error) {
      console.warn('Supabase storage remove error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('deleteLectureAttachmentFromStorage exception:', err);
    return false;
  }
}

export async function insertAttemptInSupabase(att: QuizAttempt): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const user = (await client.auth.getUser()).data.user;
    if (!user) return false;
    const userId = user.id;

    // Ensure parent quiz exists in Supabase
    if (att.quizId) {
      const { data: lExists } = await client.from('lectures').select('id').eq('id', att.quizId).eq('user_id', userId).maybeSingle();
      if (!lExists) {
        const savedQuizzes = localStorage.getItem('smartquiz_quizzes_v1');
        if (savedQuizzes) {
          try {
            const list: Quiz[] = JSON.parse(savedQuizzes);
            const foundQuiz = list.find(q => q.id === att.quizId);
            if (foundQuiz) {
              await upsertLectureInSupabase(foundQuiz);
            }
          } catch {}
        }
      }
    }

    const { error } = await client.from('quiz_attempts').upsert({
      id: att.id,
      quiz_id: att.quizId,
      timestamp: att.timestamp,
      total_questions: att.totalQuestions,
      score: att.score,
      accuracy: att.accuracy,
      time_spent_seconds: att.timeSpentSeconds,
      user_answers: att.userAnswers || [],
      missed_question_ids: att.missedQuestionIds || [],
      user_id: userId,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function fetchAttemptsFromSupabase(quizId?: string): Promise<QuizAttempt[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const user = (await client.auth.getUser()).data.user;
    if (!user) {
      return [];
    }
    let query = client
      .from('quiz_attempts')
      .select('*')
      .eq('user_id', user.id)
      .order('timestamp', { ascending: false });

    if (quizId) {
      query = query.eq('quiz_id', quizId);
    }

    const { data, error } = await query;
    if (error || !data) return null;

    return data.map(row => ({
      id: row.id,
      quizId: row.quiz_id,
      timestamp: Number(row.timestamp),
      totalQuestions: row.total_questions,
      score: row.score,
      accuracy: row.accuracy,
      timeSpentSeconds: row.time_spent_seconds,
      userAnswers: row.user_answers || [],
      missedQuestionIds: row.missed_question_ids || [],
    }));
  } catch {
    return null;
  }
}

export async function fetchTasksFromSupabase(): Promise<StudyTask[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const user = (await client.auth.getUser()).data.user;
    if (!user) {
      return [];
    }
    const { data, error } = await client
      .from('study_tasks')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true });

    if (error || !data) return null;

    return data.map(row => ({
      id: row.id,
      day: row.day,
      subjectId: row.subject_id,
      quizId: row.quiz_id,
      title: row.title,
      targetQuestions: row.target_questions || 0,
      completed: !!row.completed,
      timeEstimatedMinutes: row.time_estimated_minutes || 0,
    }));
  } catch {
    return null;
  }
}

export async function upsertTaskInSupabase(task: StudyTask): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const user = (await client.auth.getUser()).data.user;
    if (!user) return false;

    const { error } = await client.from('study_tasks').upsert({
      id: task.id,
      day: task.day,
      subject_id: task.subjectId || null,
      quiz_id: task.quizId || null,
      title: task.title,
      target_questions: task.targetQuestions,
      completed: task.completed,
      time_estimated_minutes: task.timeEstimatedMinutes,
      user_id: user.id,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function deleteTaskFromSupabase(id: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const user = (await client.auth.getUser()).data.user;
    if (!user) return false;

    const { error } = await client.from('study_tasks').delete().eq('id', id).eq('user_id', user.id);
    return !error;
  } catch {
    return false;
  }
}

export async function syncAllLocalDataToSupabase(data: {
  subjects: Subject[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  tasks: StudyTask[];
}): Promise<{
  success: boolean;
  counts: { subjects: number; quizzes: number; attempts: number; tasks: number };
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      success: false,
      counts: { subjects: 0, quizzes: 0, attempts: 0, tasks: 0 },
      error: 'Supabase client is not configured',
    };
  }

  let subCount = 0;
  let quizCount = 0;
  let attCount = 0;
  let taskCount = 0;

  try {
    const user = (await client.auth.getUser()).data.user;
    if (!user) {
      return {
        success: false,
        counts: { subjects: 0, quizzes: 0, attempts: 0, tasks: 0 },
        error: 'يجب تسجيل الدخول أولاً لمزامنة البيانات مع السحابة.',
      };
    }
    const userId = user.id;

    // 1. Upsert Courses
    if (data.subjects.length > 0) {
      const courseRows = data.subjects.map(s => ({
        id: s.id,
        title: s.title,
        description: s.description,
        color: s.color,
        icon_name: s.icon,
        user_id: userId,
        updated_at: new Date().toISOString(),
      }));
      const { error: cErr } = await client.from('courses').upsert(courseRows);
      if (cErr) throw new Error(`Courses sync failed: ${cErr.message}`);
      subCount = courseRows.length;
    }

    // 2. Upsert Lectures
    if (data.quizzes.length > 0) {
      const lectureRows = data.quizzes.map(q => ({
        id: q.id,
        course_id: q.subjectId,
        title: q.title,
        lecture_summary: q.lecture_summary,
        tldr_points: q.tldr_points || [],
        custom_notes: q.custom_notes || [],
        attachments: q.attachments || [],
        flashcards: q.flashcards || [],
        questions: q.questions || [],
        difficulty: q.difficulty,
        language: q.language,
        user_id: userId,
        updated_at: new Date().toISOString(),
      }));
      let { error: lErr } = await client.from('lectures').upsert(lectureRows);
      if (lErr && lErr.message?.includes("'flashcards' column")) {
        const strippedRows = lectureRows.map(({ flashcards, ...rest }: any) => rest);
        const retry = await client.from('lectures').upsert(strippedRows);
        lErr = retry.error;
      }
      if (lErr) throw new Error(`Lectures sync failed: ${lErr.message}`);
      quizCount = lectureRows.length;
    }

    // 3. Upsert Attempts
    if (data.attempts.length > 0) {
      const attemptRows = data.attempts.map(a => ({
        id: a.id,
        quiz_id: a.quizId,
        timestamp: a.timestamp,
        total_questions: a.totalQuestions,
        score: a.score,
        accuracy: a.accuracy,
        time_spent_seconds: a.timeSpentSeconds,
        user_answers: a.userAnswers || [],
        missed_question_ids: a.missedQuestionIds || [],
        user_id: userId,
      }));
      const { error: aErr } = await client.from('quiz_attempts').upsert(attemptRows);
      if (aErr) throw new Error(`Quiz attempts sync failed: ${aErr.message}`);
      attCount = attemptRows.length;
    }

    // 4. Upsert Study Tasks
    if (data.tasks.length > 0) {
      const taskRows = data.tasks.map(t => ({
        id: t.id,
        day: t.day,
        subject_id: t.subjectId || null,
        quiz_id: t.quizId || null,
        title: t.title,
        target_questions: t.targetQuestions,
        completed: t.completed,
        time_estimated_minutes: t.timeEstimatedMinutes,
        user_id: userId,
      }));
      const { error: tErr } = await client.from('study_tasks').upsert(taskRows);
      if (tErr) throw new Error(`Study tasks sync failed: ${tErr.message}`);
      taskCount = taskRows.length;
    }

    return {
      success: true,
      counts: { subjects: subCount, quizzes: quizCount, attempts: attCount, tasks: taskCount },
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      counts: { subjects: subCount, quizzes: quizCount, attempts: attCount, tasks: taskCount },
      error: msg,
    };
  }
}

/**
 * Initializes a live Supabase Realtime WebSocket subscription.
 * When any row is added, updated, or removed in courses, lectures, quiz_attempts, or study_tasks,
 * onSync is immediately triggered to keep the UI in 100% sync.
 */
let _activeRealtimeChannel: ReturnType<SupabaseClient['channel']> | null = null;

export function initSupabaseRealtime(onSync: () => void): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};

  try {
    if (_activeRealtimeChannel) {
      client.removeChannel(_activeRealtimeChannel);
      _activeRealtimeChannel = null;
    }

    const channel = client
      .channel('cequ_live_realtime_sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'courses' }, () => {
        onSync();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lectures' }, () => {
        onSync();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_attempts' }, () => {
        onSync();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'study_tasks' }, () => {
        onSync();
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('⚡ Supabase Realtime active: live updates enabled.');
        }
      });

    _activeRealtimeChannel = channel;

    return () => {
      if (_activeRealtimeChannel) {
        client.removeChannel(_activeRealtimeChannel);
        _activeRealtimeChannel = null;
      }
    };
  } catch (err) {
    console.warn('initSupabaseRealtime error:', err);
    return () => {};
  }
}
