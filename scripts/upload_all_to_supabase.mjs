import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://jwnmdlwxmpnhbhwrkudh.supabase.co';
const SECRET_KEY = 'sb_secret_Lg501_oMm_WUN_HMKHTAgA_nPionaaR';
const PUBLISHABLE_KEY = 'sb_publishable_SxyKnvFDfIEOc0-W9fLTNA_b0gn7HwM';

// Prefer secret key for administrative data migration, fallback to publishable
const supabase = createClient(SUPABASE_URL, SECRET_KEY, {
  auth: { persistSession: false },
});

const INITIAL_SUBJECTS = [
  {
    id: 'subj-ai-101',
    title: 'Artificial Intelligence & ML',
    description: 'Foundations of Neural Networks, Deep Learning, Gradient Descent, and Model Architectures.',
    color: '#4F46E5',
    icon_name: 'Brain',
    updated_at: new Date().toISOString(),
  },
  {
    id: 'subj-os-201',
    title: 'Operating Systems & Concurrency',
    description: 'Process scheduling, virtual memory, synchronization primitives, deadlocks, and IPC.',
    color: '#0D9488',
    icon_name: 'Layers',
    updated_at: new Date().toISOString(),
  },
  {
    id: 'subj-iot-301',
    title: 'Internet of Things (IoT) & Embedded',
    description: 'Microcontrollers, MQTT/CoAP protocols, sensor data acquisition, and edge computing.',
    color: '#D97706',
    icon_name: 'Cpu',
    updated_at: new Date().toISOString(),
  },
];

const INITIAL_QUIZZES = [
  {
    id: 'quiz-ai-01',
    course_id: 'subj-ai-101',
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
    tldr_points: [
      'Activation functions prevent multi-layer linear collapse',
      'Backpropagation relies directly on the calculus chain rule',
      'Adam uses 1st (mean) and 2nd (variance) moments for adaptive learning rates',
      'Dropout breaks co-adaptation between neurons to prevent overfitting',
      'Categorical Cross-Entropy is optimal with Softmax outputs'
    ],
    custom_notes: [
      {
        id: 'note-ai-1',
        tag: 'important',
        text: 'هام للامتحان: قانون Chain Rule لحساب المشتقات العكسية في الـ Backprop.',
        createdAt: new Date().toISOString()
      },
      {
        id: 'note-ai-2',
        tag: 'tip',
        text: 'دائماً استخدم Cross-Entropy مع Softmax وليس MSE لتفادي بطء التعلم.',
        createdAt: new Date().toISOString()
      }
    ],
    attachments: [],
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
    ],
    updated_at: new Date().toISOString(),
  },
  {
    id: 'quiz-os-01',
    course_id: 'subj-os-201',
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
    tldr_points: [
      'كتلة PCB تحتوي كافة بيانات حالة وسجلات وحدود الذاكرة للعملية',
      'خوارزمية SJF تقدم أقل متوسط وقت انتظار نظرياً',
      'حجم Time Quantum الصغير جداً في Round Robin يسبب Context Switching Overhead كارثي',
      'المسارات (Threads) تتشارك في الذاكرة وكود البرنامج',
      'شروط القسم الحرج: Mutual Exclusion, Progress, Bounded Waiting'
    ],
    custom_notes: [
      {
        id: 'note-os-1',
        tag: 'formula',
        text: 'قانون Round Robin: إذا كان Quantum = Q وكان عدد العمليات N، لا تنتظر أي عملية أكثر من (N-1) * Q.',
        createdAt: new Date().toISOString()
      },
      {
        id: 'note-os-2',
        tag: 'important',
        text: 'تريكة امتحان: SJF هي الأفضل نظرياً ولكن FCFS هي الأسهل تطبيقاً.',
        createdAt: new Date().toISOString()
      }
    ],
    attachments: [],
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
    ],
    updated_at: new Date().toISOString(),
  }
];

const INITIAL_ATTEMPTS = [
  {
    id: 'att-1',
    quiz_id: 'quiz-ai-01',
    timestamp: Date.now() - 3600000 * 5,
    total_questions: 5,
    score: 4,
    accuracy: 80,
    time_spent_seconds: 142,
    user_answers: [
      { questionId: 'q-ai-1', selectedIndex: 1, isCorrect: true },
      { questionId: 'q-ai-2', selectedIndex: 2, isCorrect: true },
      { questionId: 'q-ai-3', selectedIndex: 1, isCorrect: true },
      { questionId: 'q-ai-4', selectedIndex: 2, isCorrect: false },
      { questionId: 'q-ai-5', selectedIndex: 1, isCorrect: true }
    ],
    missed_question_ids: ['q-ai-4']
  }
];

const INITIAL_TASKS = [
  {
    id: 'task-1',
    day: 'Sun',
    subject_id: 'subj-ai-101',
    quiz_id: 'quiz-ai-01',
    title: 'مراجعة شبكات الأعصاب والتغذية الراجعة (Neural Networks)',
    target_questions: 5,
    completed: true,
    time_estimated_minutes: 15,
  },
  {
    id: 'task-2',
    day: 'Mon',
    subject_id: 'subj-os-201',
    quiz_id: 'quiz-os-01',
    title: 'نظم التشغيل: العمليات والجدولة والتزامن (OS Concurrency)',
    target_questions: 5,
    completed: true,
    time_estimated_minutes: 15,
  },
  {
    id: 'task-3',
    day: 'Tue',
    subject_id: 'subj-iot-301',
    quiz_id: null,
    title: 'بروتوكولات إنترنت الأشياء وقراءة المستشعرات (IoT & Sensors)',
    target_questions: 10,
    completed: false,
    time_estimated_minutes: 20,
  },
  {
    id: 'task-4',
    day: 'Wed',
    subject_id: 'subj-ai-101',
    quiz_id: 'quiz-ai-01',
    title: 'مراجعة الأسئلة الخاطئة في الذكاء الاصطناعي (Mistakes Review)',
    target_questions: 5,
    completed: false,
    time_estimated_minutes: 10,
  },
  {
    id: 'task-5',
    day: 'Thu',
    subject_id: 'subj-os-201',
    quiz_id: null,
    title: 'مراجعة شاملة لآليات الذاكرة الافتراضية (Virtual Memory)',
    target_questions: 10,
    completed: false,
    time_estimated_minutes: 25,
  },
];

async function runUpload() {
  console.log('🚀 Starting Supabase Data Upload...');
  console.log(`Endpoint: ${SUPABASE_URL}`);

  // 1. Upload Courses
  console.log('\n[1/4] Upserting Courses (المواد الدراسية)...');
  const { data: cData, error: cErr } = await supabase.from('courses').upsert(INITIAL_SUBJECTS);
  if (cErr) {
    console.error('❌ Failed to upsert courses:', cErr.message);
  } else {
    console.log(`✅ Upserted ${INITIAL_SUBJECTS.length} courses successfully!`);
  }

  // 2. Upload Lectures
  console.log('\n[2/4] Upserting Lectures (المحاضرات والملخصات والأسئلة)...');
  const { data: lData, error: lErr } = await supabase.from('lectures').upsert(INITIAL_QUIZZES);
  if (lErr) {
    console.error('❌ Failed to upsert lectures:', lErr.message);
  } else {
    console.log(`✅ Upserted ${INITIAL_QUIZZES.length} lectures successfully!`);
  }

  // 3. Upload Attempts
  console.log('\n[3/4] Upserting Quiz Attempts (سجل الاختبارات والإجابات)...');
  const { data: aData, error: aErr } = await supabase.from('quiz_attempts').upsert(INITIAL_ATTEMPTS);
  if (aErr) {
    console.error('❌ Failed to upsert attempts:', aErr.message);
  } else {
    console.log(`✅ Upserted ${INITIAL_ATTEMPTS.length} attempts successfully!`);
  }

  // 4. Upload Study Tasks
  console.log('\n[4/4] Upserting Study Tasks (مهام الخطة الأسبوعية)...');
  const { data: tData, error: tErr } = await supabase.from('study_tasks').upsert(INITIAL_TASKS);
  if (tErr) {
    console.error('❌ Failed to upsert study tasks:', tErr.message);
  } else {
    console.log(`✅ Upserted ${INITIAL_TASKS.length} study tasks successfully!`);
  }

  console.log('\n✨ Upload process complete!');
}

runUpload().catch(console.error);
