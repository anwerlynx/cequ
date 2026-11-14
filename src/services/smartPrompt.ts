import { PromptConfig, Question, Quiz } from '../types/quiz';

export interface ParseResult {
  success: boolean;
  data?: {
    title: string;
    lecture_summary: string;
    questions: Question[];
  };
  error?: string;
}

export function generateSmartPrompt(config: PromptConfig, subjectTitle?: string): string {
  const isArabic = config.language === 'ar';
  
  if (isArabic) {
    return `أنت أستاذ جامعي ومصمم اختبارات تعليمية ذكي متخصص في مجال [${subjectTitle || 'المادة الدراسية'}].

المهمة المطلوبة:
سأزودك بنص أو ملخص لمحاضرة دراسية (أو موضوع). المطلوب منك قراءته وتحليله بدقة ثم تنفيذ الخطوتين التاليتين:
1. إعداد **ملخص شامل ومنظم للمحاضرة** يتضمن المفاهيم الأساسية، المصطلحات، والنقاط الجوهرية.
2. إنشاء اختبار تفاعلي يتكون من **${config.numQuestions} أسئلة اختيار من متعدد (MCQ)** بمستوى صعوبة **[${config.difficulty === 'easy' ? 'سهل' : config.difficulty === 'hard' ? 'متقدم/صعب' : 'متوسط'}]** باللغة العربية.

⚠️ قواعد وشروط الإخراج الصارمة (STRICT JSON ONLY):
- يجب أن تكون الإجابة بصيغة JSON نظيفة فقط، محاطة بكتلة كود \`\`\`json ... \`\`\`.
- كل سؤال يجب أن يحتوي على 4 خيارات واضحة وغير مكررة.
- تحديد \`correct_index\` كرقم صحيح يمثل مؤشر الإجابة الصحيحة بدءاً من الصفر (0 للخيار الأول، 1 للثاني، 2 للثالث، 3 للرابع).
${config.includeExplanations ? '- كتابة تفسير علمي دقيق وواضح لسبب صحة الخيار في حقل `explanation`.' : '- ضع حقل `explanation` كنص موجز.'}
- تجنب تماماً أي نصوص ترحيبية أو حوارية خارج كتلة الـ JSON.

الصيغة المطلوبة (Schema):
\`\`\`json
{
  "quiz_title": "عنوان موجز وشيق للاختبار أو المحاضرة",
  "lecture_summary": "ملخص شامل ومنسق للمحاضرة (استخدم التنسيق النقطي والعناوين الفرعية)",
  "questions": [
    {
      "question_text": "نص السؤال التعليمي الدقيق؟",
      "options": [
        "الخيار أ",
        "الخيار ب",
        "الخيار ج",
        "الخيار د"
      ],
      "correct_index": 0,
      "explanation": "شرح علمي يوضح سبب صحة هذا الخيار واستبعاد الخيارات الأخرى."
    }
  ]
}
\`\`\`

---
نص المحاضرة أو الموضوع المراد تلخيصه وتوليد الاختبار منه:
[ألصق نص أو محتوى المحاضرة هنا]`;
  }

  // English Prompt
  return `You are an expert university professor and pedagogical assessment designer specializing in [${subjectTitle || 'Subject Area'}].

Your Task:
I will provide you with lecture notes or study material. Please analyze it thoroughly and perform these two actions:
1. Provide a **comprehensive, structured lecture summary** covering key concepts, technical terminology, and core takeaways.
2. Generate an assessment of **${config.numQuestions} multiple-choice questions (MCQs)** at **[${config.difficulty.toUpperCase()}]** difficulty level in English.

⚠️ STRICT OUTPUT RULES (JSON ONLY):
- Output MUST be valid JSON wrapped in a single \`\`\`json ... \`\`\` code block.
- Each question must have exactly 4 plausible, distinct options.
- \`correct_index\` must be an integer (0 for Option A, 1 for Option B, 2 for Option C, 3 for Option D).
${config.includeExplanations ? '- Provide a clear, educational rationale in the `explanation` field explaining why the answer is correct.' : '- Provide a concise note in the `explanation` field.'}
- Do NOT include conversational preamble or markdown chatter outside the JSON code block.

Required JSON Schema:
\`\`\`json
{
  "quiz_title": "Concise & Engaging Title for the Lecture/Quiz",
  "lecture_summary": "Comprehensive markdown summary with bullet points and key takeaways",
  "questions": [
    {
      "question_text": "Clear, concept-driven question text?",
      "options": [
        "Option A",
        "Option B",
        "Option C",
        "Option D"
      ],
      "correct_index": 0,
      "explanation": "Detailed explanation clarifying why this choice is correct."
    }
  ]
}
\`\`\`

---
Lecture Material / Study Content:
[Paste your lecture notes or topic text here]`;
}

/**
 * Robust JSON Parser that extracts and validates the AI output
 */
export function parseAIQuizResponse(rawText: string): ParseResult {
  if (!rawText || !rawText.trim()) {
    return { success: false, error: 'Input is empty. Please paste the AI response.' };
  }

  let jsonString = rawText.trim();

  // 1. Try extracting content inside ```json ... ``` or ``` ... ```
  const codeBlockMatch = jsonString.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (codeBlockMatch && codeBlockMatch[1]) {
    jsonString = codeBlockMatch[1].trim();
  } else {
    // 2. Try finding the outermost balanced { ... } object
    const firstBrace = jsonString.indexOf('{');
    const lastBrace = jsonString.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      jsonString = jsonString.substring(firstBrace, lastBrace + 1);
    }
  }

  // 3. Clean common AI JSON quirks (trailing commas before } or ])
  const sanitized = jsonString
    .replace(/,\s*([}\]])/g, '$1') // remove trailing commas
    .replace(/^\uFEFF/, ''); // strip BOM

  let parsed: any;
  try {
    parsed = JSON.parse(sanitized);
  } catch (err: any) {
    return {
      success: false,
      error: `Failed to parse JSON. Please make sure the AI response contains valid JSON. (Details: ${err.message || 'SyntaxError'})`
    };
  }

  // 4. Validate schema
  if (!parsed || typeof parsed !== 'object') {
    return { success: false, error: 'Parsed output is not an object.' };
  }

  const title = (parsed.quiz_title || parsed.title || 'Untitled AI Quiz').toString().trim();
  const lecture_summary = (parsed.lecture_summary || parsed.summary || parsed.notes || 'No lecture summary provided.').toString().trim();
  const rawQuestions = parsed.questions || parsed.quiz || parsed.mcqs;

  if (!Array.isArray(rawQuestions) || rawQuestions.length === 0) {
    return { success: false, error: 'JSON does not contain a "questions" array, or the array is empty.' };
  }

  const validatedQuestions: Question[] = [];

  for (let i = 0; i < rawQuestions.length; i++) {
    const q = rawQuestions[i];
    if (!q || typeof q !== 'object') continue;

    const question_text = (q.question_text || q.question || q.prompt || '').toString().trim();
    if (!question_text) {
      return { success: false, error: `Question #${i + 1} is missing "question_text".` };
    }

    let options: string[] = [];
    if (Array.isArray(q.options)) {
      options = q.options.map((opt: any) => opt.toString().trim()).filter(Boolean);
    } else if (typeof q.options === 'object' && q.options !== null) {
      // Handles { "A": "...", "B": "...", "C": "...", "D": "..." }
      options = Object.values(q.options).map((opt: any) => opt.toString().trim()).filter(Boolean);
    }

    if (options.length < 2) {
      return { success: false, error: `Question #${i + 1} ("${question_text.slice(0, 30)}...") has fewer than 2 options.` };
    }

    // Determine correct_index
    let correct_index = 0;
    if (typeof q.correct_index === 'number') {
      correct_index = Math.floor(q.correct_index);
    } else if (typeof q.correct_answer === 'string') {
      const char = q.correct_answer.trim().toUpperCase();
      if (char === 'A' || char === '1') correct_index = 0;
      else if (char === 'B' || char === '2') correct_index = 1;
      else if (char === 'C' || char === '3') correct_index = 2;
      else if (char === 'D' || char === '4') correct_index = 3;
      else {
        const found = options.findIndex(opt => opt.toLowerCase() === q.correct_answer.toLowerCase().trim());
        if (found !== -1) correct_index = found;
      }
    } else if (typeof q.answer === 'number') {
      correct_index = q.answer;
    }

    // Ensure in bounds
    if (correct_index < 0 || correct_index >= options.length) {
      correct_index = 0;
    }

    const explanation = (q.explanation || q.reason || q.rationale || 'No explanation provided.').toString().trim();

    validatedQuestions.push({
      id: 'q-' + Date.now().toString(36) + '-' + (i + 1) + '-' + Math.random().toString(36).substring(2, 5),
      question_text,
      options,
      correct_index,
      explanation
    });
  }

  if (validatedQuestions.length === 0) {
    return { success: false, error: 'Could not extract any valid questions from the provided input.' };
  }

  return {
    success: true,
    data: {
      title,
      lecture_summary,
      questions: validatedQuestions
    }
  };
}
