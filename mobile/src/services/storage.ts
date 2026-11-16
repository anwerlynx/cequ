import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { Subject, Quiz, QuizAttempt, Question, SyncQueueItem, SyncActionType, Flashcard, LectureAttachment } from '../types/quiz';
import {
  supabase,
  fetchCoursesFromSupabase,
  upsertCourseInSupabase,
  deleteCourseFromSupabase,
  fetchLecturesFromSupabase,
  upsertLectureInSupabase,
  deleteLectureFromSupabase,
  fetchAttemptsFromSupabase,
  insertAttemptInSupabase,
  upsertMistakeInSupabase,
  deleteMistakeFromSupabase,
  fetchMistakesFromSupabase,
} from './supabase';
import { autoMatchIcon } from './iconService';

// Active User State for User-Scoped Offline Cache
let activeUserId: string | null = null;

export function setActiveUserId(userId: string | null) {
  activeUserId = userId;
}

export function getActiveUserId(): string | null {
  return activeUserId;
}

/**
 * Returns user-isolated cache keys in AsyncStorage:
 * - Logged-in user: `cequ_cache_${userId}_courses`, etc.
 * - Guest mode: `cequ_cache_guest_courses`, etc.
 */
export function getStorageKey(subKey: 'courses' | 'lectures' | 'attempts' | 'sync_queue' | 'mistakes'): string {
  const prefix = activeUserId ? `cequ_cache_${activeUserId}` : 'cequ_cache_guest';
  return `${prefix}_${subKey}`;
}

// Initial seed data for guest offline exploration
const INITIAL_COURSES: Subject[] = [
  {
    id: 'subj-ai-101',
    title: 'Artificial Intelligence & ML',
    description: 'Foundations of Neural Networks, Deep Learning, Gradient Descent, and Model Architectures.',
    color: '#4F46E5',
    icon: 'Brain',
    createdAt: Date.now() - 86400000 * 4,
    updatedAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'subj-os-201',
    title: 'Operating Systems & Concurrency',
    description: 'Process scheduling, virtual memory, synchronization primitives, deadlocks, and IPC.',
    color: '#0D9488',
    icon: 'Layers',
    createdAt: Date.now() - 86400000 * 3,
    updatedAt: Date.now() - 86400000 * 1,
  },
  {
    id: 'subj-iot-301',
    title: 'Internet of Things (IoT) & Embedded',
    description: 'Microcontrollers, MQTT/CoAP protocols, sensor data acquisition, and edge computing.',
    color: '#D97706',
    icon: 'Cpu',
    createdAt: Date.now() - 86400000 * 2,
    updatedAt: Date.now() - 86400000 * 1,
  },
];

const INITIAL_LECTURES: Quiz[] = [
  {
    id: 'quiz-ai-01',
    subjectId: 'subj-ai-101',
    title: 'مقدمة في الشبكات العصبية والتعلّم العميق (Neural Networks 101)',
    lecture_summary: `### المفاهيم الأساسية للشبكات العصبية (Neural Networks)

الشبكات العصبية الاصطناعية (ANN) هي نماذج حوسبية مستوحاة من الدماغ البشري لمعالجة الأنماط المعقدة وحل مشاكل التصنيف والتنبؤ.

#### 1. بنية الخلية العصبية الاصطناعية (Perceptron)
- **المدخلات (Inputs - $x_i$):** القيم الخام أو الخصائص المستخرجة من البيانات.
- **الأوزان (Weights - $w_i$):** تعبر عن مدى أهمية كل مدخل بالنسبة للنتيجة.
- **الانحياز (Bias - $b$):** قيمة إضافية تتيح نقل دالة التنشيط أفقياً لضبط الحد الحرج.
- **دالة التنشيط (Activation Function):** وظيفتها إضافة اللاخطية (Non-linearity) لتمكين النموذج من تعلّم أنماط معقدة.

#### 2. أهم دوال التنشيط الشائعة
- **ReLU (Rectified Linear Unit):** $f(x) = \\max(0, x)$ — الأكثر استخداماً لأنها سريعة وتتفادى تلاشي الانحدار (Vanishing Gradient).
- **Sigmoid:** تحوّل المخرج إلى قيمة بين 0 و 1، ممتازة للتصنيف الثنائي (Binary Classification).
- **Softmax:** تحوّل المخرجات إلى توزيع احتمالي مجموع عناصره 1 للتصنيف متعدد الفئات.

#### 3. خوارزمية الانتشار الخلفي (Backpropagation)
- تعتمد على قاعدة السلسلة في التفاضل (Chain Rule) لحساب انحدار دالة الخسارة بالنسبة للأوزان.
- يتم تحديث الأوزان باستخدام النزول التدريجي: $W_{new} = W_{old} - \\alpha \\cdot \\nabla L$.`,
    tldr_points: [
      'تتكون الشبكة العصبية من طبقات دخل، طبقات خفية، وطبقة خرج.',
      'دالة التنشيط تضفي اللاخطية لتمكين النموذج من تعلّم الأنماط المعقدة.',
      'الانتشار الخلفي والنزول التدريجي هما جوهر عملية التعلّم وتحديث الأوزان.',
    ],
    difficulty: 'medium',
    language: 'ar',
    createdAt: Date.now() - 86400000 * 3,
    updatedAt: Date.now() - 86400000 * 1,
    questions: [
      {
        id: 'q-ai-1',
        question_text: 'ما هو الدور الأساسي لدالة التنشيط (Activation Function) في الشبكة العصبية؟',
        options: [
          'إدخال اللاخطية (Non-linearity) لتمكين الشبكة من تمثيل العلاقات المعقدة',
          'تقليل عدد الأوزان في الطبقات الخفية لتسريع الحسابات',
          'تحويل جميع الأوزان إلى قيم سالبة لتفادي الانفجار العددي',
          'تنظيف البيانات من القيم الشاذة والضوضاء',
        ],
        correct_index: 0,
        explanation: 'بدون دالة التنشيط اللاخطية، تكون أي شبكة عصبية مهما كثرت طبقاتها مجرد تحويل خطي واحد (Linear Transformation) عاجز عن تمثيل الأنماط غير الخطية مثل XOR.',
      },
      {
        id: 'q-ai-2',
        question_text: 'لماذا تُفضّل دالة ReLU على Sigmoid في الطبقات الخفية للشبكات العميقة؟',
        options: [
          'لأنها تحل مشكلة تلاشي الانحدار (Vanishing Gradient) وتُحسب بكفاءة عالية',
          'لأن مخرجاتها محصورة دائماً بين -1 و +1',
          'لأنها دالة قابلة للاشتقاق عند الصفر بنعومة تامة',
          'لأنها تلغي الحاجة إلى استخدام انحياز (Bias)',
        ],
        correct_index: 0,
        explanation: 'دالة ReLU مشتقتها تساوي 1 لأي قيمة موجبة، مما يحافظ على تدفق الانحدار أثناء الانتشار الخلفي عبر الطبقات العميقة دون أن يتلاشى كما يحدث في Sigmoid.',
      },
      {
        id: 'q-ai-3',
        question_text: 'ما هي الخوارزمية الرياضية المستخدمة لحساب انحدار دالة الخسارة بالنسبة لجميع الأوزان؟',
        options: [
          'خوارزمية الانتشار الخلفي (Backpropagation) المبنية على قاعدة السلسلة',
          'خوارزمية البحث الثنائي (Binary Search)',
          'تحويل فورييه السريع (FFT)',
          'خوارزمية ديكسترا لأقصر مسار',
        ],
        correct_index: 0,
        explanation: 'الانتشار الخلفي (Backpropagation) يطبق قاعدة السلسلة لحساب المشتقات الجزئية لدالة الهدف بالنسبة لكل وزن بكفاءة متجهة من المخرج إلى المدخل.',
      },
    ],
  },
  {
    id: 'quiz-os-01',
    subjectId: 'subj-os-201',
    title: 'إدارة الذاكرة والذاكرة الافتراضية (Virtual Memory & Paging)',
    lecture_summary: `### الذاكرة الافتراضية وتقسيم الصفحات (Virtual Memory & Paging)

الذاكرة الافتراضية هي تقنية تسمح بنظام تشغيل بتنفيذ برامج لا تتسع بالكامل داخل الذاكرة الفيزيائية الرئيسية (RAM).

#### 1. وحدة إدارة الذاكرة (MMU)
- تحول العناوين المنطقية (Logical Addresses) التي يراها المعالج إلى عناوين فيزيائية (Physical Addresses) في الذاكرة.
- تستخدم جدول الصفحات (Page Table) لإجراء هذا التحويل.

#### 2. خطأ الصفحة (Page Fault)
- يحدث عندما يحاول المعالج الوصول إلى صفحة غير محملة في الذاكرة الفيزيائية (RAM).
- يقوم المعالج بإيقاف العملية وإصدار مقاطعة لنظام التشغيل ليقوم بجلب الصفحة من القرص الصلب (Swap Space).`,
    tldr_points: [
      'الذاكرة الافتراضية تعزل البرامج عن بعضها وتوفر مساحة أكبر من حجم RAM الفعلي.',
      'الـ MMU يحول العنوان المنطقي إلى عنوان فيزيائي بمساعدة جدول الصفحات.',
      'خطأ الصفحة (Page Fault) ينقل الصفحة المطلوبة من التخزين الثانوي إلى الذاكرة الرئيسية.',
    ],
    difficulty: 'medium',
    language: 'ar',
    createdAt: Date.now() - 86400000 * 2,
    updatedAt: Date.now() - 86400000 * 1,
    questions: [
      {
        id: 'q-os-1',
        question_text: 'ما هو المكون المسؤول عن ترجمة العنوان المنطقي إلى عنوان فيزيائي في عتاد الحاسوب؟',
        options: [
          'وحدة إدارة الذاكرة (MMU - Memory Management Unit)',
          'وحدة الحساب والمنطق (ALU)',
          'مسجل تعليمات البرنامج (Program Counter)',
          'متحكم المقاطعات المتقدم (APIC)',
        ],
        correct_index: 0,
        explanation: 'وحدة MMU العتادية تستقبل العنوان الافتراضي وتستشير جدول الصفحات (Page Table) لإنتاج العنوان الفيزيائي الحقيقي في الذاكرة.',
      },
      {
        id: 'q-os-2',
        question_text: 'متى يحدث خطأ الصفحة (Page Fault)؟',
        options: [
          'عندما يحاول البرنامج الوصول لصفحة غير متواجدة حالياً في الذاكرة الفيزيائية (RAM)',
          'عند حدوث عطل فيزيائي في شريحة الذاكرة RAM',
          'عندما يمتلئ سجل العناوين المؤقت TLB بالكامل',
          'عند انتهاء الشريحة الزمنية المخصصة للعملية',
        ],
        correct_index: 0,
        explanation: 'Page Fault هو استثناء عتادي معتاد يخبر نظام التشغيل بأن الصفحة المطلوبة صالحة ولكنها محفوظة في مساحة المبادلة (Swap) وتحتاج للتحميل إلى RAM.',
      },
    ],
  },
];

// In-memory sync state listeners
type SyncListener = (status: {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncTime: number | null;
}) => void;

let syncListeners: SyncListener[] = [];
let isSyncing = false;
let isOnline = true;
let lastSyncTime: number | null = null;

export function subscribeToSyncStatus(listener: SyncListener): () => void {
  syncListeners.push(listener);
  // initial emit
  getSyncQueue().then(queue => {
    listener({ isOnline, isSyncing, pendingCount: queue.length, lastSyncTime });
  });
  return () => {
    syncListeners = syncListeners.filter(l => l !== listener);
  };
}

function notifySyncListeners(pendingCount: number) {
  syncListeners.forEach(listener => {
    listener({ isOnline, isSyncing, pendingCount, lastSyncTime });
  });
}

// ----------------------------------------------------
// SYNC QUEUE MANAGEMENT (USER-SCOPED)
// ----------------------------------------------------
export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  try {
    const raw = await AsyncStorage.getItem(getStorageKey('sync_queue'));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function saveSyncQueue(queue: SyncQueueItem[]): Promise<void> {
  await AsyncStorage.setItem(getStorageKey('sync_queue'), JSON.stringify(queue));
  notifySyncListeners(queue.length);
}

export async function enqueueSync(action: SyncActionType, payload: any): Promise<void> {
  const queue = await getSyncQueue();
  const newItem: SyncQueueItem = {
    id: `sync-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    action,
    payload,
    timestamp: Date.now(),
    attempts: 0,
  };
  queue.push(newItem);
  await saveSyncQueue(queue);

  // Try immediate flush if online
  if (isOnline && !isSyncing) {
    flushSyncQueue().catch(() => { });
  }
}

export async function flushSyncQueue(): Promise<boolean> {
  if (isSyncing) return false;
  isSyncing = true;
  notifySyncListeners((await getSyncQueue()).length);

  try {
    const queue = await getSyncQueue();
    if (queue.length === 0) {
      isSyncing = false;
      lastSyncTime = Date.now();
      notifySyncListeners(0);
      return true;
    }

    const remainingQueue: SyncQueueItem[] = [];

    for (const item of queue) {
      let success = false;
      try {
        switch (item.action) {
          case 'upsert_course':
            success = await upsertCourseInSupabase(item.payload);
            break;
          case 'delete_course':
            success = await deleteCourseFromSupabase(item.payload.id);
            break;
          case 'upsert_lecture':
            success = await upsertLectureInSupabase(item.payload);
            break;
          case 'delete_lecture':
            success = await deleteLectureFromSupabase(item.payload.id);
            break;
          case 'insert_attempt':
            success = await insertAttemptInSupabase(item.payload);
            break;
          case 'upsert_mistake':
            success = await upsertMistakeInSupabase(item.payload);
            break;
          case 'delete_mistake':
            success = await deleteMistakeFromSupabase(item.payload.id);
            break;
        }
      } catch {
        success = false;
      }

      if (!success) {
        item.attempts += 1;
        if (item.attempts < 5) {
          remainingQueue.push(item);
        }
      }
    }

    await saveSyncQueue(remainingQueue);
    lastSyncTime = Date.now();
    isSyncing = false;
    notifySyncListeners(remainingQueue.length);
    return remainingQueue.length === 0;
  } catch {
    isSyncing = false;
    notifySyncListeners((await getSyncQueue()).length);
    return false;
  }
}

// ----------------------------------------------------
// FULL TWO-WAY SYNC (REFRESH FROM SUPABASE)
// ----------------------------------------------------
export async function pullLatestFromSupabase(): Promise<{ ok: boolean; message: string }> {
  if (!isOnline) {
    return { ok: false, message: 'الجهاز غير متصل بالإنترنت حالياً (يعمل دون اتصال)' };
  }

  isSyncing = true;
  notifySyncListeners((await getSyncQueue()).length);

  try {
    // 0. Ensure user id is tracked
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.id) {
        activeUserId = user.id;
      }
    } catch { }

    // 1. Flush any pending outgoing changes first
    await flushSyncQueue();

    // 2. Fetch courses
    const remoteCourses = await fetchCoursesFromSupabase();
    if (remoteCourses !== null) {
      await AsyncStorage.setItem(getStorageKey('courses'), JSON.stringify(remoteCourses));
    }

    // 3. Fetch lectures
    const remoteLectures = await fetchLecturesFromSupabase();
    if (remoteLectures !== null) {
      await AsyncStorage.setItem(getStorageKey('lectures'), JSON.stringify(remoteLectures));
    }

    // 4. Fetch attempts
    const remoteAttempts = await fetchAttemptsFromSupabase();
    if (remoteAttempts !== null) {
      await AsyncStorage.setItem(getStorageKey('attempts'), JSON.stringify(remoteAttempts));
    }

    // 5. Fetch mistakes
    const remoteMistakes = await fetchMistakesFromSupabase();
    if (remoteMistakes !== null) {
      await AsyncStorage.setItem(getStorageKey('mistakes'), JSON.stringify(remoteMistakes));
    }

    lastSyncTime = Date.now();
    isSyncing = false;
    notifySyncListeners(0);
    return { ok: true, message: 'تمت مزامنة البيانات بالكامل بنجاح' };
  } catch (err: unknown) {
    isSyncing = false;
    notifySyncListeners((await getSyncQueue()).length);
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, message: `تعذرت المزامنة: ${msg}` };
  }
}

export async function cleanAndSyncUserFromSupabase(userId?: string): Promise<void> {
  if (userId) {
    activeUserId = userId;
  }
  try {
    await pullLatestFromSupabase();
  } catch { }
}

// ----------------------------------------------------
// LOCAL STORAGE CRUD (OFFLINE-FIRST, USER-SCOPED)
// ----------------------------------------------------
export async function getLocalCourses(): Promise<Subject[]> {
  try {
    const raw = await AsyncStorage.getItem(getStorageKey('courses'));
    if (raw === null) {
      if (activeUserId) {
        await AsyncStorage.setItem(getStorageKey('courses'), JSON.stringify([]));
        return [];
      }
      await AsyncStorage.setItem(getStorageKey('courses'), JSON.stringify(INITIAL_COURSES));
      return INITIAL_COURSES;
    }
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export async function saveCourseLocalAndSync(course: Subject): Promise<void> {
  const list = await getLocalCourses();
  const existingIdx = list.findIndex(c => c.id === course.id);
  if (existingIdx >= 0) {
    list[existingIdx] = course;
  } else {
    list.unshift(course);
  }
  await AsyncStorage.setItem(getStorageKey('courses'), JSON.stringify(list));
  await enqueueSync('upsert_course', course);
}

export async function updateSubject(subjectId: string, updates: Partial<Subject>): Promise<void> {
  const list = await getLocalCourses();
  const existingIdx = list.findIndex(c => c.id === subjectId);
  if (existingIdx >= 0) {
    const updated = { ...list[existingIdx], ...updates, updatedAt: Date.now() };
    list[existingIdx] = updated;
    await AsyncStorage.setItem(getStorageKey('courses'), JSON.stringify(list));
    await enqueueSync('upsert_course', updated);
  }
}

export async function autoAssignSubjectIcon(subjectId: string): Promise<string> {
  const list = await getLocalCourses();
  const existing = list.find(c => c.id === subjectId);
  if (!existing) return 'BookOpen';

  const newIcon = autoMatchIcon(existing.title);
  await updateSubject(subjectId, { icon: newIcon });
  return newIcon;
}

export async function deleteCourseLocalAndSync(courseId: string): Promise<void> {
  const list = await getLocalCourses();
  const filtered = list.filter(c => c.id !== courseId);
  await AsyncStorage.setItem(getStorageKey('courses'), JSON.stringify(filtered));

  // Cascade delete its lectures locally
  const lectures = await getLocalLectures();
  const filteredLectures = lectures.filter(l => l.subjectId !== courseId);
  await AsyncStorage.setItem(getStorageKey('lectures'), JSON.stringify(filteredLectures));

  await enqueueSync('delete_course', { id: courseId });
}

export async function getLocalLectures(courseId?: string): Promise<Quiz[]> {
  try {
    const raw = await AsyncStorage.getItem(getStorageKey('lectures'));
    let list: Quiz[] = [];
    if (raw === null) {
      if (activeUserId) {
        await AsyncStorage.setItem(getStorageKey('lectures'), JSON.stringify([]));
        list = [];
      } else {
        await AsyncStorage.setItem(getStorageKey('lectures'), JSON.stringify(INITIAL_LECTURES));
        list = INITIAL_LECTURES;
      }
    } else {
      list = JSON.parse(raw);
    }
    if (courseId) {
      return list.filter(l => l.subjectId === courseId);
    }
    return list;
  } catch {
    return [];
  }
}

export async function getLectureById(id: string): Promise<Quiz | null> {
  const list = await getLocalLectures();
  return list.find(l => l.id === id) || null;
}

export async function saveLectureLocalAndSync(lecture: Quiz): Promise<void> {
  const list = await getLocalLectures();
  const existingIdx = list.findIndex(l => l.id === lecture.id);
  if (existingIdx >= 0) {
    list[existingIdx] = lecture;
  } else {
    list.unshift(lecture);
  }
  await AsyncStorage.setItem(getStorageKey('lectures'), JSON.stringify(list));
  await enqueueSync('upsert_lecture', lecture);
}

export async function updateQuiz(quizId: string, updates: Partial<Quiz>): Promise<void> {
  const list = await getLocalLectures();
  const existingIdx = list.findIndex(l => l.id === quizId);
  if (existingIdx >= 0) {
    const updated = { ...list[existingIdx], ...updates, updatedAt: Date.now() };
    list[existingIdx] = updated;
    await AsyncStorage.setItem(getStorageKey('lectures'), JSON.stringify(list));
    await enqueueSync('upsert_lecture', updated);
  }
}

export async function deleteLectureLocalAndSync(lectureId: string): Promise<void> {
  const list = await getLocalLectures();
  const filtered = list.filter(l => l.id !== lectureId);
  await AsyncStorage.setItem(getStorageKey('lectures'), JSON.stringify(filtered));
  await enqueueSync('delete_lecture', { id: lectureId });
}

export async function updateFlashcardLocalAndSync(
  lectureId: string,
  updatedCard: Flashcard
): Promise<Quiz | null> {
  const list = await getLocalLectures();
  const existingIdx = list.findIndex(l => l.id === lectureId);
  if (existingIdx === -1) return null;

  const lecture = list[existingIdx];
  const flashcards = (lecture.flashcards || []).map(c =>
    c.id === updatedCard.id ? updatedCard : c
  );
  const updatedLecture: Quiz = {
    ...lecture,
    flashcards,
    updatedAt: Date.now(),
  };

  list[existingIdx] = updatedLecture;
  await AsyncStorage.setItem(getStorageKey('lectures'), JSON.stringify(list));
  await enqueueSync('upsert_lecture', updatedLecture);
  return updatedLecture;
}

export async function saveFlashcardsLocalAndSync(
  lectureId: string,
  flashcards: Flashcard[]
): Promise<Quiz | null> {
  const list = await getLocalLectures();
  const existingIdx = list.findIndex(l => l.id === lectureId);
  if (existingIdx === -1) return null;

  const lecture = list[existingIdx];
  const updatedLecture: Quiz = {
    ...lecture,
    flashcards,
    updatedAt: Date.now(),
  };

  list[existingIdx] = updatedLecture;
  await AsyncStorage.setItem(getStorageKey('lectures'), JSON.stringify(list));
  await enqueueSync('upsert_lecture', updatedLecture);
  return updatedLecture;
}

export async function addLectureAttachmentLocalAndSync(
  lectureId: string,
  attachment: LectureAttachment
): Promise<Quiz | null> {
  const list = await getLocalLectures();
  const existingIdx = list.findIndex(l => l.id === lectureId);
  if (existingIdx === -1) return null;

  const lecture = list[existingIdx];
  const attachments = [attachment, ...(lecture.attachments || [])];
  const updatedLecture: Quiz = {
    ...lecture,
    attachments,
    updatedAt: Date.now(),
  };

  list[existingIdx] = updatedLecture;
  await AsyncStorage.setItem(getStorageKey('lectures'), JSON.stringify(list));
  await enqueueSync('upsert_lecture', updatedLecture);
  return updatedLecture;
}

export async function deleteLectureAttachmentLocalAndSync(
  lectureId: string,
  attachmentId: string
): Promise<Quiz | null> {
  const list = await getLocalLectures();
  const existingIdx = list.findIndex(l => l.id === lectureId);
  if (existingIdx === -1) return null;

  const lecture = list[existingIdx];
  const attachments = (lecture.attachments || []).filter(a => a.id !== attachmentId);
  const updatedLecture: Quiz = {
    ...lecture,
    attachments,
    updatedAt: Date.now(),
  };

  list[existingIdx] = updatedLecture;
  await AsyncStorage.setItem(getStorageKey('lectures'), JSON.stringify(list));
  await enqueueSync('upsert_lecture', updatedLecture);
  return updatedLecture;
}

export async function getLocalAttempts(quizId?: string): Promise<QuizAttempt[]> {
  try {
    const raw = await AsyncStorage.getItem(getStorageKey('attempts'));
    const list: QuizAttempt[] = raw ? JSON.parse(raw) : [];
    if (quizId) {
      return list.filter(a => a.quizId === quizId);
    }
    return list;
  } catch {
    return [];
  }
}

export async function saveAttemptLocalAndSync(
  attempt: QuizAttempt,
  questions?: Question[]
): Promise<void> {
  const list = await getLocalAttempts();
  list.unshift(attempt);
  await AsyncStorage.setItem(getStorageKey('attempts'), JSON.stringify(list));
  await enqueueSync('insert_attempt', attempt);

  // Automatically log missed questions to user's mistakes bank table & sync to Supabase
  if (questions && attempt.missedQuestionIds && attempt.missedQuestionIds.length > 0) {
    await logMistakesToBank(attempt.quizId, questions, attempt.missedQuestionIds);
  }
}

export async function logMistakesToBank(
  quizId: string,
  questions: Question[],
  missedIds: string[]
): Promise<void> {
  if (missedIds.length === 0) return;
  const currentMistakes = await getLocalMistakes();
  const mistakeMap = new Map(currentMistakes.map(m => [m.question_id, m]));

  for (const qId of missedIds) {
    const q = questions.find(item => item.id === qId);
    if (!q) continue;

    const mistakeObj = {
      id: `mistake-${qId}-${Date.now()}`,
      quiz_id: quizId,
      question_id: qId,
      question_data: q,
      correct_index: q.correct_index,
    };

    mistakeMap.set(qId, mistakeObj);
    await enqueueSync('upsert_mistake', mistakeObj);
  }

  await AsyncStorage.setItem(
    getStorageKey('mistakes'),
    JSON.stringify(Array.from(mistakeMap.values()))
  );
}

export async function removeMistakeFromBank(questionId: string): Promise<void> {
  const currentMistakes = await getLocalMistakes();
  const filtered = currentMistakes.filter(m => m.question_id !== questionId);
  await AsyncStorage.setItem(getStorageKey('mistakes'), JSON.stringify(filtered));
  await enqueueSync('delete_mistake', { id: `mistake-${questionId}` });
}

export async function getLocalMistakes(): Promise<any[]> {
  try {
    const raw = await AsyncStorage.getItem(getStorageKey('mistakes'));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Calculates exact metrics for a course: total quizzes, total questions, and avg mastery percentage.
 */
export async function getSubjectStats(subjectId: string): Promise<{
  totalQuizzes: number;
  totalQuestions: number;
  attemptsCount: number;
  avgMastery: number;
}> {
  const quizzes = await getLocalLectures(subjectId);
  const totalQuestions = quizzes.reduce((sum, q) => sum + (q.questions ? q.questions.length : 0), 0);
  const allAttempts = await getLocalAttempts();
  const subjectAttempts = allAttempts.filter(a => quizzes.some(q => q.id === a.quizId));

  const avgMastery = subjectAttempts.length > 0
    ? Math.round(subjectAttempts.reduce((sum, a) => sum + (a.accuracy || 0), 0) / subjectAttempts.length)
    : 0;

  return {
    totalQuizzes: quizzes.length,
    totalQuestions,
    attemptsCount: subjectAttempts.length,
    avgMastery,
  };
}

// ----------------------------------------------------
// MISTAKES BANK QUERIES
// ----------------------------------------------------
export async function getMistakesForLecture(lectureId: string): Promise<Question[]> {
  const lecture = await getLectureById(lectureId);
  if (!lecture) return [];

  const attempts = await getLocalAttempts(lectureId);
  if (attempts.length === 0) return [];

  const missedIds = new Set<string>();
  attempts.forEach(att => {
    att.missedQuestionIds.forEach(id => missedIds.add(id));
  });

  return lecture.questions.filter(q => missedIds.has(q.id));
}

export async function getMistakesForCourse(courseId: string): Promise<{ lectureTitle: string; question: Question }[]> {
  const lectures = await getLocalLectures(courseId);
  const attempts = await getLocalAttempts();

  const missedMap = new Set<string>();
  attempts.forEach(att => {
    att.missedQuestionIds.forEach(id => missedMap.add(id));
  });

  const results: { lectureTitle: string; question: Question }[] = [];
  lectures.forEach(lec => {
    lec.questions.forEach(q => {
      if (missedMap.has(q.id)) {
        results.push({ lectureTitle: lec.title, question: q });
      }
    });
  });

  return results;
}

export async function getTotalMistakesCount(): Promise<number> {
  const attempts = await getLocalAttempts();
  const missed = new Set<string>();
  attempts.forEach(att => {
    att.missedQuestionIds.forEach(id => missed.add(id));
  });
  return missed.size;
}

// ----------------------------------------------------
// NETWORK LISTENER INITIALIZATION
// ----------------------------------------------------
export function initializeNetworkSync(): () => void {
  const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
    const connected = Boolean(state.isConnected && state.isInternetReachable !== false);
    const wasOffline = !isOnline;
    isOnline = connected;

    if (connected && wasOffline) {
      flushSyncQueue().catch(() => { });
    }

    getSyncQueue().then(queue => {
      notifySyncListeners(queue.length);
    });
  });

  return unsubscribe;
}
