import { Subject, Quiz, SharedLecture } from '../types/quiz';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { storageService } from './storage';
import { authService } from './authService';

/**
 * Extracts a normalized share code from a URL or raw string input.
 * Handles:
 * - Full URL: https://cequ.app/?share=CQ-8K2P9D -> CQ-8K2P9D
 * - Raw code: CQ-8K2P9D or cq8k2p9d -> CQ-8K2P9D
 */
export function extractShareCode(input: string): string {
  if (!input) return '';
  const trimmed = input.trim();

  // If it's a URL, extract search param ?share= or ?code= or ?quiz=
  try {
    if (trimmed.includes('http://') || trimmed.includes('https://') || trimmed.includes('?')) {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://dummy.app/${trimmed}`);
      const param = url.searchParams.get('share') || url.searchParams.get('code') || url.searchParams.get('quiz');
      if (param) return param.trim().toUpperCase();
    }
  } catch {
    // Fall back to regex parsing
  }

  const match = trimmed.match(/CQ-[A-Z0-9]{4,10}/i);
  if (match) return match[0].toUpperCase();

  return trimmed.toUpperCase();
}

/**
 * Generates a clean, human-readable share code: CQ-XXXXXX
 */
function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Avoid ambiguous 0, O, 1, I
  let rand = '';
  for (let i = 0; i < 6; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `CQ-${rand}`;
}

export interface ShareLectureResult {
  success: boolean;
  shareCode: string;
  shareUrl: string;
  error?: string;
}

/**
 * Publishes a lecture & its course metadata to Supabase so it can be shared via link or code.
 */
export async function shareLecture(subject: Subject, lecture: Quiz): Promise<ShareLectureResult> {
  const user = authService.getCachedUser();
  const shareCode = generateCode();
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://cequ.app';
  const shareUrl = `${origin}/?share=${shareCode}`;
  const client = getSupabaseClient();

  if (!isSupabaseConfigured() || !client) {
    return {
      success: false,
      shareCode: '',
      shareUrl: '',
      error: 'الاتصال بقاعدة البيانات غير متاح حالياً.',
    };
  }

  try {
    const payload = {
      id: `share-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`,
      share_code: shareCode,
      author_id: user?.id || null,
      author_email: user?.email || null,
      course_title: subject.title,
      course_color: subject.color || '#4F46E5',
      course_icon: subject.icon || 'BookOpen',
      course_description: subject.description || '',
      lecture_title: lecture.title,
      lecture_summary: lecture.lecture_summary || '',
      tldr_points: lecture.tldr_points || [],
      custom_notes: lecture.custom_notes || [],
      attachments: lecture.attachments || [],
      flashcards: lecture.flashcards || [],
      questions: lecture.questions || [],
      difficulty: lecture.difficulty || 'medium',
      language: lecture.language || 'ar',
      views_count: 0,
      imports_count: 0,
      created_at: new Date().toISOString(),
    };

    const { error } = await client.from('shared_lectures').insert(payload);

    if (error) {
      console.warn('Supabase shareLecture error:', error);
      return {
        success: false,
        shareCode: '',
        shareUrl: '',
        error: error.message || 'تعذر إنشاء رابط المشاركة.',
      };
    }

    return {
      success: true,
      shareCode,
      shareUrl,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      shareCode: '',
      shareUrl: '',
      error: msg,
    };
  }
}

/**
 * Fetches a shared lecture by its share code or direct ID.
 */
export async function fetchSharedLecture(codeOrUrl: string): Promise<SharedLecture | null> {
  const code = extractShareCode(codeOrUrl);
  const client = getSupabaseClient();
  if (!code || !client) return null;

  try {
    const { data, error } = await client
      .from('shared_lectures')
      .select('*')
      .or(`share_code.eq.${code},id.eq.${code}`)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    // Safely increment views counter in background
    try {
      client.rpc('increment_shared_lecture_counter', {
        target_code: code,
        counter_type: 'view',
      }).then(() => {});
    } catch {}

    return {
      id: data.id,
      share_code: data.share_code,
      author_id: data.author_id,
      author_email: data.author_email,
      course_title: data.course_title,
      course_color: data.course_color,
      course_icon: data.course_icon,
      course_description: data.course_description,
      lecture_title: data.lecture_title,
      lecture_summary: data.lecture_summary || '',
      tldr_points: data.tldr_points || [],
      custom_notes: data.custom_notes || [],
      attachments: data.attachments || [],
      flashcards: data.flashcards || [],
      questions: data.questions || [],
      difficulty: data.difficulty || 'medium',
      language: data.language || 'ar',
      views_count: data.views_count || 0,
      imports_count: data.imports_count || 0,
      created_at: data.created_at,
    };
  } catch (err) {
    console.warn('fetchSharedLecture exception:', err);
    return null;
  }
}

/**
 * Imports a shared lecture into the current user's account.
 * If targetSubjectId is provided, adds to that subject.
 * Otherwise, creates a brand-new subject with the shared course details.
 */
export async function importSharedLecture(
  shared: SharedLecture,
  targetSubjectId?: string
): Promise<{ success: boolean; subject: Subject; quiz: Quiz; error?: string }> {
  try {
    let finalSubject: Subject | undefined;

    // 1. Resolve or create parent Course/Subject
    if (targetSubjectId) {
      const existing = storageService.getSubjects().find(s => s.id === targetSubjectId);
      if (existing) {
        finalSubject = existing;
      }
    }

    if (!finalSubject) {
      // Create new Subject with shared metadata
      finalSubject = storageService.saveSubject({
        title: shared.course_title,
        description: shared.course_description || 'مادة تم استيرادها عبر رابط مشاركة',
        color: shared.course_color || '#4F46E5',
        icon: shared.course_icon || 'BookOpen',
      });
    }

    // 2. Clone Questions with fresh IDs to prevent collisions
    const clonedQuestions = (shared.questions || []).map((q, idx) => ({
      ...q,
      id: `q-imp-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
    }));

    // 3. Clone Flashcards with fresh IDs
    const clonedFlashcards = (shared.flashcards || []).map((f, idx) => ({
      ...f,
      id: `fc-imp-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
      easeFactor: 2.5,
      interval: 0,
      repetitions: 0,
      nextReviewDate: Date.now(),
    }));

    // 4. Save the lecture under the user's active account
    const newQuiz = storageService.saveQuiz({
      subjectId: finalSubject.id,
      title: shared.lecture_title,
      lecture_summary: shared.lecture_summary || '',
      tldr_points: shared.tldr_points || [],
      custom_notes: shared.custom_notes || [],
      attachments: shared.attachments || [],
      flashcards: clonedFlashcards,
      questions: clonedQuestions,
      difficulty: shared.difficulty || 'medium',
      language: shared.language || 'ar',
    });

    // 5. Increment imports counter in Supabase
    const client = getSupabaseClient();
    if (client) {
      try {
        client.rpc('increment_shared_lecture_counter', {
          target_code: shared.share_code,
          counter_type: 'import',
        }).then(() => {});
      } catch {}
    }

    // 6. Notify app of data change
    try {
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'lecture_imported', quizId: newQuiz.id } }));
    } catch {}

    return {
      success: true,
      subject: finalSubject,
      quiz: newQuiz,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      // @ts-ignore
      subject: null,
      // @ts-ignore
      quiz: null,
      error: msg,
    };
  }
}
