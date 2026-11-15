import { PromptConfig, Question, Quiz, Flashcard } from '../types/quiz';

export interface ParseResult {
  success: boolean;
  data?: {
    title: string;
    lecture_summary: string;
    questions: Question[];
    flashcards: Flashcard[];
  };
  error?: string;
}

export function generateSmartPrompt(config: PromptConfig, subjectTitle?: string): string {
  const isArabic = config.language === 'ar';
  const difficultyLabelAr = config.difficulty === 'easy' ? 'سهل للمبتدئين' : config.difficulty === 'hard' ? 'متقدم وصعب (يقيس الفهم العميق والتحليل)' : 'متوسط متوازن';
  const difficultyLabelEn = config.difficulty === 'easy' ? 'Beginner / Fundamental' : config.difficulty === 'hard' ? 'Advanced / Analytical (Testing deep conceptual mastery)' : 'Intermediate / Balanced';

  if (isArabic) {
    return `أنت أستاذ جامعي ومصمم اختبارات وبطاقات استذكار تعليمية ذكية متخصص في [${subjectTitle || 'المادة الدراسية'}].

المهمة المطلوبة:
سأزودك بنص أو محتوى لمحاضرة دراسية (أو موضوع علمي). المطلوب منك قراءته وتحليله بدقة ثم تنفيذ الخطوات الثلاث التالية:
1. إعداد **ملخص شامل ومنظم للمحاضرة (Markdown)**:
   - تقسيم المحتوى إلى عناوين فرعية واضحة (## و ###).
   - استخدام النقاط المركزة (- أو *) لشرح المفاهيم الرئيسية.
   - الحفاظ على المصطلحات التقنية والإنجليزية الهامة بين قوسين مثل: (Process Control Block - PCB).
   - إبراز القوانين أو الملاحظات الهامة في صناديق ملاحظات (> ملحوظة: ...).
2. إنشاء اختبار تفاعلي دقيق يتكون من **${config.numQuestions} أسئلة اختيار من متعدد (MCQ)** بمستوى صعوبة **[${difficultyLabelAr}]** باللغة العربية.
3. إنشاء **8 إلى 12 بطاقة استذكار تعليمية عالية القيمة (Flashcards)** للمفاهيم والقوانين والمصطلحات الجوهرية لتدعيم التكرار المتباعد (Spaced Repetition):
   - كل بطاقة تحتوي على \`front\` (السؤال أو المصطلح أو المفهوم)، \`back\` (الشرح المركز أو الإجابة النموذجية أو التعريف)، و \`term_en\` (المصطلح التقني الإنجليزي المقابل).

⚠️ قواعد وشروط الإخراج الصارمة (STRICT JSON ONLY):
- يجب أن تكون الإجابة بصيغة JSON نقية فقط محاطة بكتلة كود \`\`\`json ... \`\`\`.
- كل سؤال يجب أن يحتوي على 4 خيارات واضحة، منطقية وغير مكررة.
- تحديد \`correct_index\` كرقم صحيح يمثل مؤشر الإجابة الصحيحة (0 للخيار الأول، 1 للثاني، 2 للثالث، 3 للرابع).
${config.includeExplanations ? '- كتابة تفسير علمي دقيق وشامل في حقل `explanation` يوضح سبب صحة الإجابة ولماذا تم استبعاد الخيارات الأخرى.' : '- وضع شرح موجز في حقل `explanation`.'}
- تجنب تماماً أي مقدمات ترحيبية أو تعليقات خارج كتلة الـ JSON.

الصيغة المطلوبة (JSON Schema):
\`\`\`json
{
  "quiz_title": "عنوان موجز ودقيق للمحاضرة",
  "lecture_summary": "ملخص شامل ومنسق للمحاضرة باستخدام عناوين Markdown والنقاط والمصطلحات التقنية",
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
      "explanation": "شرح علمي مفصل يوضح سبب صحة هذا الخيار واستبعاد الخيارات الأخرى."
    }
  ],
  "flashcards": [
    {
      "front": "ما هو المفهوم الأساسي أو القانون الجوهري؟",
      "back": "شرح مركز ودقيق يوضح التعريف، آلية العمل، أو الفائدة العملية.",
      "term_en": "Technical English Term"
    }
  ]
}
\`\`\`

---
محتوى أو نص المحاضرة المراد تلخيصه وتوليد الاختبار والبطاقات منه:
[ألصق نص أو مذكرات المحاضرة هنا]`;
  }

  // English Prompt
  return `You are a distinguished university professor and assessment designer specializing in [${subjectTitle || 'Subject Area'}].

Your Task:
I will provide you with lecture notes, slides, or textbook excerpts. Please analyze the material thoroughly and execute the following three steps:
1. Formulate a **comprehensive, structured lecture summary (Markdown)**:
   - Organize content under clear hierarchical headers (## and ###).
   - Use bullet points (- or *) for core concepts, mechanisms, and key takeaways.
   - Retain technical terminology, standard acronyms, and formulas accurately.
   - Highlight high-yield exam insights using blockquotes (> Key takeaway: ...).
2. Generate a high-quality pedagogical assessment of **${config.numQuestions} multiple-choice questions (MCQs)** at **[${difficultyLabelEn}]** difficulty level in academic English.
3. Formulate **8 to 12 high-yield, bilingual/technical flashcards** capturing core terminology, definitions, formulas, and relationships for Spaced Repetition (SM-2):
   - Each card features \`front\` (concept, prompt, or term), \`back\` (concise, high-yield explanation or definition), and optional \`term_en\`.

⚠️ STRICT OUTPUT RULES (VALID JSON ONLY):
- Output MUST be strictly valid JSON enclosed within a single \`\`\`json ... \`\`\` code block.
- Each question must feature exactly 4 plausible, distinct, and non-trivial options.
- \`correct_index\` must be an integer (0 for Option A, 1 for Option B, 2 for Option C, 3 for Option D).
${config.includeExplanations ? '- Provide a thorough pedagogical rationale in the `explanation` field clarifying why the correct choice is valid and addressing common student misconceptions.' : '- Provide a concise rationale in the `explanation` field.'}
- Do NOT output any conversational preamble, greetings, or markdown chatter outside the JSON code block.

Required JSON Schema:
\`\`\`json
{
  "quiz_title": "Concise & Engaging Lecture Title",
  "lecture_summary": "Comprehensive structured Markdown summary featuring subheadings, bullet points, and key takeaways",
  "questions": [
    {
      "question_text": "Clear, concept-driven question text testing understanding?",
      "options": [
        "Option A",
        "Option B",
        "Option C",
        "Option D"
      ],
      "correct_index": 0,
      "explanation": "Detailed pedagogical explanation clarifying why this choice is correct and addressing misconceptions."
    }
  ],
  "flashcards": [
    {
      "front": "What is the core mechanism of ...?",
      "back": "Concise, high-yield explanation of the principle and its operational trade-offs.",
      "term_en": "Technical Term"
    }
  ]
}
\`\`\`

---
Lecture Content / Study Material:
[Paste your lecture notes, slides text, or topic content here]`;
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

  // 5. Parse and validate Flashcards (with graceful fallback to [])
  const rawFlashcards = parsed.flashcards || parsed.cards || parsed.deck || [];
  const validatedFlashcards: Flashcard[] = [];
  if (Array.isArray(rawFlashcards)) {
    for (let i = 0; i < rawFlashcards.length; i++) {
      const fc = rawFlashcards[i];
      if (!fc || typeof fc !== 'object') continue;
      const front = (fc.front || fc.term || fc.question || fc.q || '').toString().trim();
      const back = (fc.back || fc.definition || fc.answer || fc.a || '').toString().trim();
      if (!front || !back) continue;

      validatedFlashcards.push({
        id: 'fc-' + Date.now().toString(36) + '-' + (i + 1) + '-' + Math.random().toString(36).substring(2, 5),
        front,
        back,
        term_en: fc.term_en ? fc.term_en.toString().trim() : undefined,
        easeFactor: 2.5,
        interval: 0,
        repetitions: 0,
        nextReviewDate: Date.now(),
      });
    }
  }

  return {
    success: true,
    data: {
      title,
      lecture_summary,
      questions: validatedQuestions,
      flashcards: validatedFlashcards,
    }
  };
}
