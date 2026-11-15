import { PromptConfig, Question, Flashcard } from '../types/quiz';
import { generateFlashcardsFromQuestions } from './spacedRepetition';

export interface ParseResult {
  success: boolean;
  data?: {
    title: string;
    lecture_summary: string;
    questions: Question[];
    flashcards?: Flashcard[];
  };
  error?: string;
}

export function generateSmartPrompt(config: PromptConfig, subjectTitle?: string): string {
  const isArabic = config.language === 'ar';

  if (isArabic) {
    return `أنت أستاذ جامعي ومصمم اختبارات ذكي متخصص في [${subjectTitle || 'المادة الدراسية'}].

المهمة:
حلل محتوى المحاضرة وقدم:
1. ملخصاً علمياً شاملاً ومنسقاً للمحاضرة بنقاط واضحة.
2. اختباراً تفاعلياً من ${config.numQuestions} أسئلة MCQ بمستوى صعوبة [${config.difficulty === 'easy' ? 'سهل' : config.difficulty === 'hard' ? 'صعب' : 'متوسط'}].

قواعد الإخراج (STRICT JSON ONLY):
- الرد يجب أن يكون فقط كتلة JSON محاطة بـ \`\`\`json ... \`\`\`
- كل سؤال يحتوي 4 خيارات واضحة.
- تحديد \`correct_index\` كرقم بين 0 و 3.
- شرح علمي في حقل \`explanation\`.

الصيغة المطلوبة (JSON Schema):
\`\`\`json
{
  "quiz_title": "عنوان المحاضرة أو الاختبار",
  "lecture_summary": "ملخص تفصيلي للمحاضرة بالتنسيق النقطي والعناوين",
  "questions": [
    {
      "question_text": "نص السؤال الدقيق؟",
      "options": ["خيار 1", "خيار 2", "خيار 3", "خيار 4"],
      "correct_index": 0,
      "explanation": "شرح علمي يوضح سبب صحة هذا الخيار واستبعاد الخيارات الأخرى."
    }
  ]
}
\`\`\``;
  }

  return `You are an expert professor and assessment designer specializing in [${subjectTitle || 'Subject Area'}].

Your Task:
Analyze the lecture notes and provide:
1. A structured markdown summary with bullet takeaways.
2. An assessment of ${config.numQuestions} MCQs at [${config.difficulty.toUpperCase()}] difficulty level.

Strict Output Rules (JSON ONLY):
- Response MUST be valid JSON wrapped in \`\`\`json ... \`\`\`.
- Exactly 4 distinct options per question.
- \`correct_index\` must be an integer (0, 1, 2, or 3).
- Educational explanation in the \`explanation\` field.

Schema:
\`\`\`json
{
  "quiz_title": "Lecture Title",
  "lecture_summary": "Comprehensive markdown summary...",
  "questions": [
    {
      "question_text": "Question text?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct_index": 0,
      "explanation": "Why this answer is correct..."
    }
  ]
}
\`\`\``;
}

export function parseSmartQuizJSON(rawInput: string): ParseResult {
  if (!rawInput || !rawInput.trim()) {
    return { success: false, error: 'النص المدخل فارغ' };
  }

  let cleaned = rawInput.trim();

  // Strip Markdown code blocks ```json ... ``` or ``` ... ```
  const codeBlockRegex = /```(?:json)?\s*([\s\S]*?)\s*```/i;
  const match = cleaned.match(codeBlockRegex);
  if (match && match[1]) {
    cleaned = match[1].trim();
  }

  // If still not matching JSON braces, find first { and last }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.substring(firstBrace, lastBrace + 1);
  }

  let parsed: any;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      error: `فشل قراءة صيغة JSON: ${msg}. تأكد من نسخ الكتلة البرمجية كاملة.`,
    };
  }

  // Validate fields
  const title = parsed.quiz_title || parsed.title || 'محاضرة بدون عنوان';
  const lecture_summary =
    parsed.lecture_summary || parsed.summary || parsed.notes || 'لا يوجد ملخص متاح.';
  const rawQuestions = parsed.questions || parsed.quiz || [];

  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return {
      success: false,
      error: 'لم يتم العثور على قائمة أسئلة (questions) صالحة داخل كود الـ JSON.',
    };
  }

  const validQuestions: Question[] = [];
  for (let i = 0; i < rawQuestions.length; i++) {
    const q = rawQuestions[i];
    const text = q.question_text || q.question || q.text || '';
    const options = Array.isArray(q.options) ? q.options.map(String) : [];
    let correctIdx = typeof q.correct_index === 'number' ? q.correct_index : 0;

    // Bounds check
    if (correctIdx < 0 || correctIdx >= options.length) {
      correctIdx = 0;
    }

    if (text && options.length >= 2) {
      validQuestions.push({
        id: q.id || `q-${Date.now()}-${i}`,
        question_text: text,
        options,
        correct_index: correctIdx,
        explanation: q.explanation || q.reason || 'إجابة صحيحة.',
      });
    }
  }

  if (validQuestions.length === 0) {
    return {
      success: false,
      error: 'لا يحتوي الـ JSON على أي أسئلة صالحة بخيارات صحيحة.',
    };
  }

  // Parse or synthesize flashcards
  let flashcards: Flashcard[] = [];
  if (Array.isArray(parsed.flashcards) && parsed.flashcards.length > 0) {
    flashcards = parsed.flashcards.map((fc: any, idx: number) => ({
      id: fc.id || `fc-${Date.now()}-${idx}`,
      front: String(fc.front || fc.question || fc.term || ''),
      back: String(fc.back || fc.answer || fc.definition || ''),
      term_en: fc.term_en ? String(fc.term_en) : undefined,
      easeFactor: typeof fc.easeFactor === 'number' ? fc.easeFactor : 2.5,
      interval: typeof fc.interval === 'number' ? fc.interval : 0,
      repetitions: typeof fc.repetitions === 'number' ? fc.repetitions : 0,
      nextReviewDate: typeof fc.nextReviewDate === 'number' ? fc.nextReviewDate : Date.now(),
    })).filter((fc: Flashcard) => fc.front.trim() && fc.back.trim());
  }

  if (flashcards.length === 0) {
    flashcards = generateFlashcardsFromQuestions(validQuestions);
  }

  return {
    success: true,
    data: {
      title,
      lecture_summary,
      questions: validQuestions,
      flashcards,
    },
  };
}
