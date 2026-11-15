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

const SUBJECTS_KEY = 'smartquiz_subjects_v1';
const QUIZZES_KEY = 'smartquiz_quizzes_v1';
const ATTEMPTS_KEY = 'smartquiz_attempts_v1';
const TASKS_KEY = 'smartquiz_tasks_v1';

const INITIAL_TASKS: StudyTask[] = [
  {
    id: 'task-1',
    day: 'Sun',
    subjectId: 'subj-ai-101',
    quizId: 'quiz-ai-01',
    title: 'مراجعة شبكات الأعصاب والتغذية الراجعة (Neural Networks)',
    targetQuestions: 5,
    completed: true,
    timeEstimatedMinutes: 15,
  },
  {
    id: 'task-2',
    day: 'Mon',
    subjectId: 'subj-os-201',
    quizId: 'quiz-os-01',
    title: 'نظم التشغيل: العمليات والجدولة والتزامن (OS Concurrency)',
    targetQuestions: 5,
    completed: true,
    timeEstimatedMinutes: 15,
  },
  {
    id: 'task-3',
    day: 'Tue',
    subjectId: 'subj-iot-301',
    title: 'بروتوكولات إنترنت الأشياء وقراءة المستشعرات (IoT & Sensors)',
    targetQuestions: 10,
    completed: false,
    timeEstimatedMinutes: 20,
  },
  {
    id: 'task-4',
    day: 'Wed',
    subjectId: 'subj-ai-101',
    quizId: 'quiz-ai-01',
    title: 'مراجعة الأسئلة الخاطئة في الذكاء الاصطناعي (Mistakes Review)',
    targetQuestions: 5,
    completed: false,
    timeEstimatedMinutes: 10,
  },
  {
    id: 'task-5',
    day: 'Thu',
    subjectId: 'subj-os-201',
    title: 'مراجعة شاملة لآليات الذاكرة الافتراضية (Virtual Memory)',
    targetQuestions: 10,
    completed: false,
    timeEstimatedMinutes: 25,
  },
];

const INITIAL_SUBJECTS: Subject[] = [
  {
    id: 'subj-ai-101',
    title: 'Artificial Intelligence & ML',
    description: 'Foundations of Neural Networks, Deep Learning, Gradient Descent, and Model Architectures.',
    color: '#4F46E5', // Indigo
    icon: 'Brain',
    createdAt: Date.now() - 86400000 * 4,
    updatedAt: Date.now() - 86400000 * 2,
  },
  {
    id: 'subj-os-201',
    title: 'Operating Systems & Concurrency',
    description: 'Process scheduling, virtual memory, synchronization primitives, deadlocks, and IPC.',
    color: '#0D9488', // Teal
    icon: 'Layers',
    createdAt: Date.now() - 86400000 * 3,
    updatedAt: Date.now() - 86400000 * 1,
  },
  {
    id: 'subj-iot-301',
    title: 'Internet of Things (IoT) & Embedded',
    description: 'Microcontrollers, MQTT/CoAP protocols, sensor data acquisition, and edge computing.',
    color: '#D97706', // Amber
    icon: 'Cpu',
    createdAt: Date.now() - 86400000 * 2,
    updatedAt: Date.now() - 86400000 * 1,
  },
];

const INITIAL_QUIZZES: Quiz[] = [
  {
    id: 'quiz-ai-01',
    subjectId: 'subj-ai-101',
    title: 'Neural Networks & Optimization Fundamentals',
    difficulty: 'medium',
    language: 'en',
    lecture_summary: `### Core Lecture Summary: Artificial Intelligence & Deep Learning
This lecture covered foundational concepts of multi-layer perceptrons (MLPs), backpropagation, and optimization algorithms:
1. **Perceptrons and Non-linearity:** Linear layers alone cannot approximate non-linear decision boundaries (e.g., XOR problem). Activation functions like ReLU, GELU, and Sigmoid introduce non-linearity.
2. **Backpropagation:** Computed via the chain rule of calculus to calculate gradients of the loss function with respect to every weight parameter.
3. **Loss Functions:** Cross-Entropy is standard for multi-class classification, while Mean Squared Error (MSE) is common for regression tasks.
4. **Optimizers:** Stochastic Gradient Descent (SGD) with momentum accelerates convergence across flat ravines, while Adam dynamically adjusts per-parameter learning rates using first and second moment estimates.
5. **Regularization:** Techniques such as Dropout (randomly zeroing neuron activations during training) and Weight Decay (L2 penalty) prevent overfitting.`,
    createdAt: Date.now() - 86400000 * 2,
    updatedAt: Date.now() - 86400000 * 2,
    questions: [
      {
        id: 'q-ai-1',
        question_text: 'Why are non-linear activation functions essential in deep neural networks?',
        options: [
          'They speed up hardware floating-point matrix multiplication.',
          'Without them, stacked linear layers collapse into a single linear transformation.',
          'They eliminate the need for backpropagation and gradient descent.',
          'They ensure that loss functions always converge to the global minimum.'
        ],
        correct_index: 1,
        explanation: 'Without non-linear activation functions (like ReLU or Sigmoid), composition of any number of linear transformations remains strictly linear: W2 * (W1 * x) = (W2 * W1) * x = W_combined * x.'
      },
      {
        id: 'q-ai-2',
        question_text: 'Which mathematical theorem or principle enables backpropagation to calculate gradients across deep layers?',
        options: [
          'Bayes Theorem of conditional probability',
          'The Taylor Series Expansion',
          'The Calculus Chain Rule',
          'The Central Limit Theorem'
        ],
        correct_index: 2,
        explanation: 'Backpropagation relies directly on the calculus chain rule to compute partial derivatives of the loss with respect to upstream weights by multiplying local gradients backwards from output to input.'
      },
      {
        id: 'q-ai-3',
        question_text: 'What distinguishes the Adam optimizer from basic Stochastic Gradient Descent (SGD)?',
        options: [
          'Adam does not require backpropagation or loss computation.',
          'Adam computes adaptive learning rates for each parameter using 1st and 2nd moment estimates.',
          'Adam exclusively works for convex quadratic loss landscapes.',
          'Adam guarantees reaching a zero loss in a fixed number of epochs.'
        ],
        correct_index: 1,
        explanation: 'Adam (Adaptive Moment Estimation) maintains exponential moving averages of both the past gradients (1st moment, mean) and the uncentered variance (2nd moment) to adapt learning rates individually per weight.'
      },
      {
        id: 'q-ai-4',
        question_text: 'What is the primary role of Dropout during neural network training?',
        options: [
          'To reduce model overfitting by breaking co-adaptations between neurons.',
          'To prevent vanishing gradients in extremely deep recurrent networks.',
          'To compress the model weights for edge deployment.',
          'To increase the training batch size without using extra GPU VRAM.'
        ],
        correct_index: 0,
        explanation: 'Dropout randomly deactivates a subset of neurons at each iteration during training with probability p. This forces neurons to learn robust features independently, preventing excessive co-adaptation and overfitting.'
      },
      {
        id: 'q-ai-5',
        question_text: 'Which loss function is mathematically best-suited for multi-class classification with softmax outputs?',
        options: [
          'Mean Absolute Error (L1 Loss)',
          'Categorical Cross-Entropy Loss',
          'Hinge Loss (SVM Margin)',
          'Huber Loss'
        ],
        correct_index: 1,
        explanation: 'Categorical Cross-Entropy measures the distance between the predicted probability distribution (via Softmax) and the true one-hot distribution, penalizing confident incorrect predictions exponentially.'
      }
    ]
  },
  {
    id: 'quiz-os-01',
    subjectId: 'subj-os-201',
    title: 'أنظمة التشغيل: العمليات والجدولة والتزامن',
    difficulty: 'medium',
    language: 'ar',
    lecture_summary: `### ملخص محاضرة نظم التشغيل: إدارة العمليات والتزامن
ركزت هذه المحاضرة على بنية العمليات وطرق جدولتها والتعامل مع مشاكل التزامن في المعالجات متعددة الأنوية:
1. **كتلة التحكم بالعملية (PCB):** تحتوي على حالة العملية (Process State)، وعداد البرنامج (Program Counter)، وسجلات المعالج، وحدود الذاكرة، وقائمة الملفات المفتوحة.
2. **خوارزميات الجدولة:**
   - **First-Come, First-Served (FCFS):** بسيطة لكنها تعاني من ظاهرة القافلة (Convoy Effect).
   - **Shortest Job First (SJF):** الأمثل في تقليل متوسط وقت الانتظار لكن يصعب التنبؤ بمدة التشغيل بدقة.
   - **Round Robin (RR):** تعتمد على حيز زمني (Time Quantum) عادل وتناسب الأنظمة التفاعلية.
3. **القسم الحرج والتزامن (Critical Section):** يتطلب حل القسم الحرج ثلاثة شروط رئيسية: الاستبعاد المتبادل (Mutual Exclusion)، والتقدم (Progress)، والانتظار المحدود (Bounded Waiting).
4. **المسارب (Threads):** تشترك في مساحة الذاكرة وكود البرنامج وملفات النظام، مما يجعل التبديل بينها (Context Switch) أخف بكثير من التبديل بين العمليات الكاملة.`,
    createdAt: Date.now() - 86400000 * 1,
    updatedAt: Date.now() - 86400000 * 1,
    questions: [
      {
        id: 'q-os-1',
        question_text: 'ما هو المكون الذي يخزن حالة العملية وسجلات المعالج وحدود الذاكرة داخل نظام التشغيل؟',
        options: [
          'كتلة التحكم بالعملية (PCB - Process Control Block)',
          'جدول توجيه الذاكرة التخيلية (Page Table)',
          'مخزن الإدخال والإخراج المؤقت (I/O Buffer Cache)',
          'سجل التوجيه العام (Program Counter Registry)'
        ],
        correct_index: 0,
        explanation: 'كتلة التحكم بالعملية (PCB) هي بنية بيانات مركزية في نواة نظام التشغيل تخزن كافة المعلومات الخاصة بالعملية: حالتها، عداد البرنامج، السجلات، ومعلومات الذاكرة والملفات.'
      },
      {
        id: 'q-os-2',
        question_text: 'أي من خوارزميات جدولة المعالج تعتبر الأفضل رياضياً في تقليل متوسط زمن الانتظار (Average Waiting Time)؟',
        options: [
          'من يأتي أولاً يخدم أولاً (FCFS)',
          'المهمة الأقصر أولاً (SJF - Shortest Job First)',
          'التناوب الدائري (Round Robin)',
          'الجدولة ذات الأولويات الصارمة بدون استباق (Non-preemptive Priority)'
        ],
        correct_index: 1,
        explanation: 'خوارزمية SJF (المهمة الأقصر أولاً) مثبّتة رياضياً بأنها تقدم أقل متوسط وقت انتظار مقارنة بجميع خوارزميات الجدولة الأخرى، على الرغم من صعوبة التنبؤ الدقيق بمدة تنفيذ كل عملية مسبقاً.'
      },
      {
        id: 'q-os-3',
        question_text: 'ما هي المشكلة الناتجة عن اختيار حيز زمني (Time Quantum) صغير جداً في خوارزمية Round Robin؟',
        options: [
          'حدوث حالة تجويع دائم (Starvation) للعمليات الطويلة.',
          'زيادة هائلة في استهلاك وقت المعالج في تبديل السياق (Context Switching Overhead).',
          'توقف المعالج تماماً وتحوله لحالة قفل مميت (Deadlock).',
          'تحول الخوارزمية تلقائياً إلى خوارزمية FCFS.'
        ],
        correct_index: 1,
        explanation: 'إذا كان الـ Time Quantum صغيراً جداً، فإن المعالج سيقضي معظم وقته في حفظ واستعادة سجلات العمليات (Context Switching) بدلاً من إنجاز العمل الفعلي، مما يقلل كفاءة النظام بشكل كبير.'
      },
      {
        id: 'q-os-4',
        question_text: 'ما الفرق الجوهري بين المسار (Thread) والعملية المستقلة (Process)؟',
        options: [
          'المسار لا يملك مكدس استدعاء خاص به (Stack) بينما العملية تملك ذلك.',
          'المسارات التابعة لنفس العملية تتشارك في مساحة الذاكرة وكود البرنامج، مما يجعل تبديل سياقها أسرع وأخف.',
          'العمليات لا يمكنها استخدام أكثر من نواة معالج واحدة بعكس المسارات.',
          'المسارات تُدار حصراً عبر العتاد بينما العمليات تُدار عبر النواة فقط.'
        ],
        correct_index: 1,
        explanation: 'المسارات (Threads) داخل العملية الواحدة تشترك في قسم البيانات (Data Section) والكود (Code Section) وموارد النظام، ويمتلك كل مسار مكدسه الخاص وسجلاته، مما يجعل تكلفة إنشائها والتبديل بينها أقل بكثير.'
      },
      {
        id: 'q-os-5',
        question_text: 'أي من الشروط التالية ليس من الشروط الثلاثة الأساسية لحل مشكلة القسم الحرج (Critical Section Problem)؟',
        options: [
          'الاستبعاد المتبادل (Mutual Exclusion)',
          'التقدم (Progress)',
          'الانتظار المحدود (Bounded Waiting)',
          'التنفيذ المتوازي المتزامن داخل نفس الذاكرة (Simultaneous Execution)'
        ],
        correct_index: 3,
        explanation: 'الشروط الثلاثة الكلاسيكية لحل مشكلة القسم الحرج هي: 1. الاستبعاد المتبادل (Mutual Exclusion)، 2. التقدم (Progress)، 3. الانتظار المحدود (Bounded Waiting). التنفيذ المتزامن داخل القسم الحرج مرفوض تماماً لأنه يسبب تضارب البيانات (Race Condition).'
      }
    ]
  }
];

const INITIAL_ATTEMPTS: QuizAttempt[] = [
  {
    id: 'att-1',
    quizId: 'quiz-ai-01',
    timestamp: Date.now() - 3600000 * 5,
    totalQuestions: 5,
    score: 4,
    accuracy: 80,
    timeSpentSeconds: 142,
    userAnswers: [
      { questionId: 'q-ai-1', selectedIndex: 1, isCorrect: true },
      { questionId: 'q-ai-2', selectedIndex: 2, isCorrect: true },
      { questionId: 'q-ai-3', selectedIndex: 1, isCorrect: true },
      { questionId: 'q-ai-4', selectedIndex: 2, isCorrect: false },
      { questionId: 'q-ai-5', selectedIndex: 1, isCorrect: true },
    ],
    missedQuestionIds: ['q-ai-4']
  }
];

export const storageService = {
  clearUserData(): void {
    localStorage.removeItem(SUBJECTS_KEY);
    localStorage.removeItem(QUIZZES_KEY);
    localStorage.removeItem(ATTEMPTS_KEY);
    localStorage.removeItem(TASKS_KEY);
  },

  getSubjects(): Subject[] {
    try {
      const data = localStorage.getItem(SUBJECTS_KEY);
      if (data === null) {
        const isAuth = !!localStorage.getItem('cequ_auth_user') || Object.keys(localStorage).some(k => k.startsWith('sb-') && k.endsWith('-auth-token'));
        if (isAuth) {
          localStorage.setItem(SUBJECTS_KEY, JSON.stringify([]));
          return [];
        }
        localStorage.setItem(SUBJECTS_KEY, JSON.stringify(INITIAL_SUBJECTS));
        return INITIAL_SUBJECTS;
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
    localStorage.setItem(SUBJECTS_KEY, JSON.stringify(subjects));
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
    localStorage.setItem(SUBJECTS_KEY, JSON.stringify(subjects));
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

  deleteSubject(id: string): void {
    const subjects = this.getSubjects().filter(s => s.id !== id);
    localStorage.setItem(SUBJECTS_KEY, JSON.stringify(subjects));

    // Also cascade delete quizzes and attempts
    const quizzes = this.getQuizzes().filter(q => q.subjectId !== id);
    localStorage.setItem(QUIZZES_KEY, JSON.stringify(quizzes));

    if (isSupabaseConfigured()) {
      deleteCourseFromSupabase(id).catch(console.warn);
    }
    try {
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'course_deleted', id } }));
    } catch {}
  },

  getQuizzes(subjectId?: string): Quiz[] {
    try {
      const data = localStorage.getItem(QUIZZES_KEY);
      let quizzes: Quiz[];
      if (data === null) {
        const isAuth = !!localStorage.getItem('cequ_auth_user') || Object.keys(localStorage).some(k => k.startsWith('sb-') && k.endsWith('-auth-token'));
        if (isAuth) {
          localStorage.setItem(QUIZZES_KEY, JSON.stringify([]));
          quizzes = [];
        } else {
          localStorage.setItem(QUIZZES_KEY, JSON.stringify(INITIAL_QUIZZES));
          quizzes = INITIAL_QUIZZES;
        }
      } else {
        quizzes = JSON.parse(data);
      }
      if (subjectId) {
        return quizzes.filter(q => q.subjectId === subjectId);
      }
      return quizzes;
    } catch {
      return [];
    }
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
    localStorage.setItem(QUIZZES_KEY, JSON.stringify(quizzes));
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
    localStorage.setItem(QUIZZES_KEY, JSON.stringify(quizzes));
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
    localStorage.setItem(QUIZZES_KEY, JSON.stringify(quizzes));

    // Cascade delete attempts for this quiz
    const attempts = this.getAttempts().filter(a => a.quizId !== id);
    localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts));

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
      const data = localStorage.getItem(ATTEMPTS_KEY);
      let attempts: QuizAttempt[];
      if (!data) {
        localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(INITIAL_ATTEMPTS));
        attempts = INITIAL_ATTEMPTS;
      } else {
        attempts = JSON.parse(data);
      }
      if (quizId) {
        return attempts.filter(a => a.quizId === quizId).sort((a, b) => b.timestamp - a.timestamp);
      }
      return attempts.sort((a, b) => b.timestamp - a.timestamp);
    } catch {
      return INITIAL_ATTEMPTS;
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
    localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts));
    if (isSupabaseConfigured()) {
      insertAttemptInSupabase(newAttempt).catch(console.warn);
    }
    try {
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'attempt', id: newAttempt.id } }));
    } catch {}
    return newAttempt;
  },

  getSubjectStats(subjectId: string): { totalQuizzes: number; totalQuestions: number; avgMastery: number; lastScore: number | null } {
    const quizzes = this.getQuizzes(subjectId);
    const totalQuizzes = quizzes.length;
    const totalQuestions = quizzes.reduce((sum, q) => sum + (q.questions ? q.questions.length : 0), 0);

    const quizIds = new Set(quizzes.map(q => q.id));
    const attempts = this.getAttempts().filter(a => quizIds.has(a.quizId));

    if (attempts.length === 0) {
      return { totalQuizzes, totalQuestions, avgMastery: 0, lastScore: null };
    }

    const latestAttemptsByQuiz = new Map<string, QuizAttempt>();
    for (const att of attempts) {
      if (!latestAttemptsByQuiz.has(att.quizId) || latestAttemptsByQuiz.get(att.quizId)!.timestamp < att.timestamp) {
        latestAttemptsByQuiz.set(att.quizId, att);
      }
    }

    const latestList = Array.from(latestAttemptsByQuiz.values());
    const avgMastery = Math.round(latestList.reduce((acc, a) => acc + a.accuracy, 0) / latestList.length);
    const lastScore = attempts[0].accuracy;

    return { totalQuizzes, totalQuestions, avgMastery, lastScore };
  },

  getStudyTasks(): StudyTask[] {
    try {
      const data = localStorage.getItem(TASKS_KEY);
      if (!data) {
        localStorage.setItem(TASKS_KEY, JSON.stringify(INITIAL_TASKS));
        return INITIAL_TASKS;
      }
      return JSON.parse(data);
    } catch {
      return INITIAL_TASKS;
    }
  },

  toggleStudyTask(taskId: string): StudyTask[] {
    const tasks = this.getStudyTasks().map(t =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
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
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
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
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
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
        localStorage.setItem(SUBJECTS_KEY, JSON.stringify(remoteCourses));
        subCount = remoteCourses.length;
      }

      if (remoteLectures !== null) {
        localStorage.setItem(QUIZZES_KEY, JSON.stringify(remoteLectures));
        quizCount = remoteLectures.length;
      }

      if (remoteAttempts !== null) {
        localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(remoteAttempts));
        attCount = remoteAttempts.length;
      }

      if (remoteTasks !== null) {
        localStorage.setItem(TASKS_KEY, JSON.stringify(remoteTasks));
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

    localStorage.setItem(TASKS_KEY, JSON.stringify(newTasks));
    if (isSupabaseConfigured()) {
      newTasks.forEach(t => upsertTaskInSupabase(t).catch(console.warn));
    }
    try {
      window.dispatchEvent(new CustomEvent('cequ_data_changed', { detail: { type: 'tasks_plan_generated' } }));
    } catch {}
    return newTasks;
  }
};
