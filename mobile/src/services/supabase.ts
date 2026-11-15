import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Subject, Quiz, QuizAttempt } from '../types/quiz';

const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://jwnmdlwxmpnhbhwrkudh.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  'sb_publishable_SxyKnvFDfIEOc0-W9fLTNA_b0gn7HwM';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export async function checkSupabaseConnection(): Promise<boolean> {
  try {
    const { error } = await supabase.from('courses').select('id').limit(1);
    return !error;
  } catch {
    return false;
  }
}

// ----------------------------------------------------
// COURSES
// ----------------------------------------------------
export async function fetchCoursesFromSupabase(): Promise<Subject[] | null> {
  try {
    const user = (await supabase.auth.getUser()).data.user;
    let query = supabase
      .from('courses')
      .select('*')
      .order('created_at', { ascending: false });

    if (user) {
      query = query.eq('user_id', user.id);
    }

    const { data, error } = await query;
    if (error || !data) return null;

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

export async function upsertCourseInSupabase(course: Subject): Promise<boolean> {
  try {
    const user = (await supabase.auth.getUser()).data.user;
    if (!user) return false;

    const { error } = await supabase.from('courses').upsert({
      id: course.id,
      title: course.title,
      description: course.description,
      color: course.color,
      icon_name: course.icon,
      user_id: user.id,
      updated_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}

export async function deleteCourseFromSupabase(id: string): Promise<boolean> {
  try {
    const user = (await supabase.auth.getUser()).data.user;
    if (!user) return false;

    const { error } = await supabase.from('courses').delete().eq('id', id).eq('user_id', user.id);
    return !error;
  } catch {
    return false;
  }
}

// ----------------------------------------------------
// LECTURES
// ----------------------------------------------------
export async function fetchLecturesFromSupabase(courseId?: string): Promise<Quiz[] | null> {
  try {
    const user = (await supabase.auth.getUser()).data.user;
    let query = supabase.from('lectures').select('*').order('created_at', { ascending: false });
    if (user) {
      query = query.eq('user_id', user.id);
    }
    if (courseId) {
      query = query.eq('course_id', courseId);
    }
    const { data, error } = await query;
    if (error || !data) return null;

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

export async function upsertLectureInSupabase(lecture: Quiz): Promise<boolean> {
  try {
    const user = (await supabase.auth.getUser()).data.user;
    if (!user) return false;

    // Check parent course existence
    if (lecture.subjectId) {
      const { data: cExists } = await supabase
        .from('courses')
        .select('id')
        .eq('id', lecture.subjectId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (!cExists) {
        // Create parent course stub if missing
        await supabase.from('courses').upsert({
          id: lecture.subjectId,
          title: 'Course',
          description: '',
          color: '#4F46E5',
          icon_name: 'BookOpen',
          user_id: user.id,
          updated_at: new Date().toISOString(),
        });
      }
    }

    const payload: any = {
      id: lecture.id,
      course_id: lecture.subjectId,
      title: lecture.title,
      lecture_summary: lecture.lecture_summary || '',
      tldr_points: lecture.tldr_points || [],
      custom_notes: lecture.custom_notes || [],
      attachments: lecture.attachments || [],
      questions: lecture.questions || [],
      difficulty: lecture.difficulty || 'medium',
      language: lecture.language || 'ar',
      user_id: user.id,
      updated_at: new Date().toISOString(),
    };

    if (lecture.flashcards && lecture.flashcards.length > 0) {
      payload.flashcards = lecture.flashcards;
    }

    let { error } = await supabase.from('lectures').upsert(payload);
    if (error && error.message?.includes("'flashcards' column")) {
      delete payload.flashcards;
      const retry = await supabase.from('lectures').upsert(payload);
      error = retry.error;
    }

    return !error;
  } catch {
    return false;
  }
}

/**
 * Uploads a lecture attachment file (image/pdf) to Supabase Storage bucket `lecture-attachments`.
 */
export async function uploadLectureAttachmentToStorage(
  lectureId: string,
  blobOrFile: any,
  fileName: string,
  contentType = 'image/jpeg'
): Promise<string | null> {
  try {
    const user = (await supabase.auth.getUser()).data.user;
    if (!user) return null;

    const ext = fileName.split('.').pop() || 'jpg';
    const filePath = `${user.id}/${lectureId}/${Date.now()}_${Math.random().toString(36).substring(2, 6)}.${ext}`;

    const { error } = await supabase.storage
      .from('lecture-attachments')
      .upload(filePath, blobOrFile, {
        contentType,
        upsert: true,
      });

    if (error) {
      console.warn('Mobile Supabase storage upload error:', error.message);
      return null;
    }

    const { data } = supabase.storage.from('lecture-attachments').getPublicUrl(filePath);
    return data.publicUrl;
  } catch (err) {
    console.warn('uploadLectureAttachmentToStorage error:', err);
    return null;
  }
}

export async function deleteLectureFromSupabase(id: string): Promise<boolean> {
  try {
    const user = (await supabase.auth.getUser()).data.user;
    if (!user) return false;

    const { error } = await supabase.from('lectures').delete().eq('id', id).eq('user_id', user.id);
    return !error;
  } catch {
    return false;
  }
}

// ----------------------------------------------------
// QUIZ ATTEMPTS
// ----------------------------------------------------
export async function insertAttemptInSupabase(att: QuizAttempt): Promise<boolean> {
  try {
    const user = (await supabase.auth.getUser()).data.user;
    if (!user) return false;

    const { error } = await supabase.from('quiz_attempts').upsert({
      id: att.id,
      quiz_id: att.quizId,
      timestamp: att.timestamp,
      total_questions: att.totalQuestions,
      score: att.score,
      accuracy: att.accuracy,
      time_spent_seconds: att.timeSpentSeconds,
      user_answers: att.userAnswers || [],
      missed_question_ids: att.missedQuestionIds || [],
      user_id: user.id,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function fetchAttemptsFromSupabase(quizId?: string): Promise<QuizAttempt[] | null> {
  try {
    const user = (await supabase.auth.getUser()).data.user;
    let query = supabase
      .from('quiz_attempts')
      .select('*')
      .order('timestamp', { ascending: false });

    if (user) {
      query = query.eq('user_id', user.id);
    }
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

// ----------------------------------------------------
// MISTAKES BANK (USER-SCOPED)
// ----------------------------------------------------
export async function upsertMistakeInSupabase(mistake: {
  id: string;
  quiz_id?: string;
  question_id: string;
  question_data: any;
  selected_index?: number;
  correct_index?: number;
}): Promise<boolean> {
  try {
    const user = (await supabase.auth.getUser()).data.user;
    if (!user) return false;

    const { error } = await supabase.from('mistakes').upsert({
      id: mistake.id,
      quiz_id: mistake.quiz_id,
      question_id: mistake.question_id,
      question_data: mistake.question_data,
      selected_index: mistake.selected_index,
      correct_index: mistake.correct_index,
      user_id: user.id,
      updated_at: new Date().toISOString(),
    });
    return !error;
  } catch {
    return false;
  }
}

export async function deleteMistakeFromSupabase(mistakeId: string): Promise<boolean> {
  try {
    const user = (await supabase.auth.getUser()).data.user;
    if (!user) return false;

    const { error } = await supabase.from('mistakes').delete().eq('id', mistakeId).eq('user_id', user.id);
    return !error;
  } catch {
    return false;
  }
}

export async function fetchMistakesFromSupabase(): Promise<any[] | null> {
  try {
    const user = (await supabase.auth.getUser()).data.user;
    let query = supabase.from('mistakes').select('*').order('created_at', { ascending: false });
    if (user) {
      query = query.eq('user_id', user.id);
    }
    const { data, error } = await query;
    if (error || !data) return null;
    return data;
  } catch {
    return null;
  }
}
