import { Subject, Quiz, SharedLecture, SharedLecturePayloadItem, LectureNoteItem, UserAnswer } from '../types/quiz';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { storageService } from './storage';
import { authService } from './authService';

const SHARE_META_ID = '__cequ_share_meta__';

interface ShareMetaPayload {
  shareType: 'lecture' | 'subject';
  requireAuth: boolean;
  lecturesPayload?: SharedLecturePayloadItem[];
}

function buildMetaNote(meta: ShareMetaPayload): LectureNoteItem {
  return {
    id: SHARE_META_ID,
    tag: 'important',
    text: JSON.stringify(meta),
    createdAt: new Date().toISOString(),
  };
}

function parseMetaFromNotes(notes: unknown): { meta: ShareMetaPayload | null; cleanNotes: LectureNoteItem[] } {
  if (!Array.isArray(notes)) {
    return { meta: null, cleanNotes: [] };
  }
  let meta: ShareMetaPayload | null = null;
  const cleanNotes: LectureNoteItem[] = [];

  for (const item of notes) {
    if (item && typeof item === 'object' && (item as LectureNoteItem).id === SHARE_META_ID) {
      try {
        const parsed = JSON.parse((item as LectureNoteItem).text || '{}');
        if (parsed && typeof parsed === 'object') {
          meta = {
            shareType: parsed.shareType === 'subject' ? 'subject' : 'lecture',
            requireAuth: typeof parsed.requireAuth === 'boolean' ? parsed.requireAuth : true,
            lecturesPayload: Array.isArray(parsed.lecturesPayload) ? parsed.lecturesPayload : undefined,
          };
        }
      } catch {
        // Ignore malformed meta
      }
    } else {
      cleanNotes.push(item as LectureNoteItem);
    }
  }

  return { meta, cleanNotes };
}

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
 * Publishes an ENTIRE Subject (all lectures & all questions combined) to Supabase.
 * Works with the existing shared_lectures table by encoding subject metadata in custom_notes.
 */
export async function shareSubject(
  subject: Subject,
  quizzes: Quiz[],
  options: { requireAuth: boolean }
): Promise<ShareLectureResult> {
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

  const allQuestions = quizzes.flatMap(q => q.questions || []);
  if (allQuestions.length === 0) {
    return {
      success: false,
      shareCode: '',
      shareUrl: '',
      error: 'لا توجد أسئلة داخل هذه المادة للمشاركة.',
    };
  }

  const allFlashcards = quizzes.flatMap(q => q.flashcards || []);
  const lecturesPayload: SharedLecturePayloadItem[] = quizzes.map(q => ({
    title: q.title,
    lecture_summary: q.lecture_summary || '',
    tldr_points: q.tldr_points || [],
    flashcards: q.flashcards || [],
    questions: q.questions || [],
    difficulty: q.difficulty || 'medium',
    language: q.language || 'ar',
  }));

  const metaNote = buildMetaNote({
    shareType: 'subject',
    requireAuth: options.requireAuth,
    lecturesPayload,
  });

  const primaryLanguage = quizzes[0]?.language || 'ar';
  const primaryDifficulty = quizzes[0]?.difficulty || 'medium';

  try {
    const payload = {
      id: `share-subj-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 7)}`,
      share_code: shareCode,
      author_id: user?.id || null,
      author_email: user?.email || null,
      course_title: subject.title,
      course_color: subject.color || '#4F46E5',
      course_icon: subject.icon || 'BookOpen',
      course_description: subject.description || '',
      lecture_title: subject.title,
      lecture_summary: subject.description || '',
      tldr_points: [],
      custom_notes: [metaNote],
      attachments: [],
      flashcards: allFlashcards,
      questions: allQuestions,
      difficulty: primaryDifficulty,
      language: primaryLanguage,
      views_count: 0,
      imports_count: 0,
      created_at: new Date().toISOString(),
    };

    const { error } = await client.from('shared_lectures').insert(payload);

    if (error) {
      console.warn('Supabase shareSubject error:', error);
      return {
        success: false,
        shareCode: '',
        shareUrl: '',
        error: error.message || 'تعذر إنشاء رابط مشاركة المادة.',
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
 * Updates whether a shared link requires authentication or allows direct name-only guest access.
 */
export async function updateSharedRequireAuth(
  shareCode: string,
  requireAuth: boolean
): Promise<{ success: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!isSupabaseConfigured() || !client || !shareCode) {
    return { success: false, error: 'Database not configured.' };
  }

  try {
    const { data, error: fetchError } = await client
      .from('shared_lectures')
      .select('custom_notes')
      .eq('share_code', shareCode)
      .maybeSingle();

    if (fetchError || !data) {
      return { success: false, error: fetchError?.message || 'Share record not found.' };
    }

    const { meta, cleanNotes } = parseMetaFromNotes(data.custom_notes);
    const updatedMeta: ShareMetaPayload = {
      shareType: meta?.shareType || 'subject',
      requireAuth,
      lecturesPayload: meta?.lecturesPayload,
    };

    const updatedNotes = [buildMetaNote(updatedMeta), ...cleanNotes];

    const { error: updateError } = await client
      .from('shared_lectures')
      .update({
        custom_notes: updatedNotes,
        updated_at: new Date().toISOString(),
      })
      .eq('share_code', shareCode);

    if (updateError) {
      return { success: false, error: updateError.message };
    }

    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Fetches a shared lecture or subject by its share code or direct ID.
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

    const { meta, cleanNotes } = parseMetaFromNotes(data.custom_notes);
    const shareType: 'lecture' | 'subject' =
      data.share_type === 'subject' || meta?.shareType === 'subject' ? 'subject' : 'lecture';
    const requireAuth: boolean =
      typeof data.require_auth === 'boolean'
        ? data.require_auth
        : meta
          ? meta.requireAuth
          : true;
    const lecturesPayload: SharedLecturePayloadItem[] | undefined =
      Array.isArray(data.lectures_payload) && data.lectures_payload.length > 0
        ? data.lectures_payload
        : meta?.lecturesPayload;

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
      custom_notes: cleanNotes,
      attachments: data.attachments || [],
      flashcards: data.flashcards || [],
      questions: data.questions || [],
      difficulty: data.difficulty || 'medium',
      language: data.language || 'ar',
      share_type: shareType,
      require_auth: requireAuth,
      lectures_payload: lecturesPayload,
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
 * Imports a shared lecture or shared subject into the current user's account.
 * If targetSubjectId is provided, adds to that subject.
 * Otherwise, creates a brand-new subject with the shared course details.
 */
export async function importSharedLecture(
  shared: SharedLecture,
  targetSubjectId?: string
): Promise<{ success: boolean; subject: Subject; quiz: Quiz; importedCount?: number; error?: string }> {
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

    let firstQuiz: Quiz | null = null;
    let importedCount = 0;

    if (shared.share_type === 'subject' && shared.lectures_payload && shared.lectures_payload.length > 0) {
      for (let lIdx = 0; lIdx < shared.lectures_payload.length; lIdx++) {
        const lec = shared.lectures_payload[lIdx];
        const clonedQuestions = (lec.questions || []).map((q, idx) => ({
          ...q,
          id: `q-imp-${Date.now().toString(36)}-${lIdx}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        }));
        const clonedFlashcards = (lec.flashcards || []).map((f, idx) => ({
          ...f,
          id: `fc-imp-${Date.now().toString(36)}-${lIdx}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
          easeFactor: 2.5,
          interval: 0,
          repetitions: 0,
          nextReviewDate: Date.now(),
        }));

        const saved = storageService.saveQuiz({
          subjectId: finalSubject.id,
          title: lec.title,
          lecture_summary: lec.lecture_summary || '',
          tldr_points: lec.tldr_points || [],
          custom_notes: [],
          attachments: [],
          flashcards: clonedFlashcards,
          questions: clonedQuestions,
          difficulty: lec.difficulty || shared.difficulty || 'medium',
          language: lec.language || shared.language || 'ar',
        });

        if (!firstQuiz) firstQuiz = saved;
        importedCount++;
      }
    } else {
      // Single lecture import
      const clonedQuestions = (shared.questions || []).map((q, idx) => ({
        ...q,
        id: `q-imp-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
      }));

      const clonedFlashcards = (shared.flashcards || []).map((f, idx) => ({
        ...f,
        id: `fc-imp-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        easeFactor: 2.5,
        interval: 0,
        repetitions: 0,
        nextReviewDate: Date.now(),
      }));

      firstQuiz = storageService.saveQuiz({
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
      importedCount = 1;
    }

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
      window.dispatchEvent(
        new CustomEvent('cequ_data_changed', {
          detail: { type: 'lecture_imported', quizId: firstQuiz?.id },
        })
      );
    } catch {}

    return {
      success: true,
      subject: finalSubject,
      quiz: firstQuiz!,
      importedCount,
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

/**
 * Saves a guest's exam attempt locally and optionally to Supabase shared_guest_attempts (if table exists).
 */
export async function saveGuestAttempt(params: {
  shareCode: string;
  guestName: string;
  totalQuestions: number;
  score: number;
  accuracy: number;
  timeSpentSeconds: number;
  userAnswers: UserAnswer[];
}): Promise<void> {
  const record = {
    id: `guest-att-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`,
    share_code: params.shareCode,
    guest_name: params.guestName,
    total_questions: params.totalQuestions,
    score: params.score,
    accuracy: params.accuracy,
    time_spent_seconds: params.timeSpentSeconds,
    user_answers: params.userAnswers,
    created_at: new Date().toISOString(),
  };

  try {
    const existingRaw = localStorage.getItem('cequ_guest_exam_attempts');
    const existing = existingRaw ? JSON.parse(existingRaw) : [];
    existing.unshift(record);
    localStorage.setItem('cequ_guest_exam_attempts', JSON.stringify(existing.slice(0, 50)));
  } catch {}

  const client = getSupabaseClient();
  if (client && isSupabaseConfigured()) {
    try {
      await client.from('shared_guest_attempts').insert(record);
    } catch {
      // Silently ignore if optional table hasn't been created yet
    }
  }
}
