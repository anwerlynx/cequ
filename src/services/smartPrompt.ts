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
  const difficultyLabelEn =
    config.difficulty === 'easy'
      ? 'Beginner / Fundamental'
      : config.difficulty === 'hard'
      ? 'Advanced / Analytical (Testing deep conceptual mastery)'
      : 'Intermediate / Balanced';

  const outputLanguageInstruction = isArabic
    ? 'in Arabic (while preserving all essential English technical terminology, standard acronyms, and formulas accurately in parentheses)'
    : 'in academic English';

  const kwColor = (config.keywordColor || '#f59e0b').trim();
  const qType = config.questionType || 'mcq';
  const tfOptions = isArabic ? '["صح", "خطأ"]' : '["True", "False"]';

  const assessmentTypeInstruction =
    qType === 'true_false'
      ? `**${config.numQuestions} True/False questions (EXACTLY 2 options only per question)**`
      : qType === 'mixed'
      ? `**${config.numQuestions} questions mixing Multiple-Choice (MCQs) and True/False questions**`
      : `**${config.numQuestions} multiple-choice questions (MCQs)**`;

  const optionsRules =
    qType === 'true_false'
      ? `- EVERY question MUST be a True/False question with \`"question_type": "true_false"\` and EXACTLY 2 options ONLY: ${tfOptions}. NEVER output 4 options.
- \`correct_index\` must be an integer: \`0\` for ${isArabic ? '"صح"' : '"True"'} or \`1\` for ${isArabic ? '"خطأ"' : '"False"'}.`
      : qType === 'mixed'
      ? `- Include both \`"question_type": "mcq"\` and \`"question_type": "true_false"\` questions.
- For \`"mcq"\` questions: feature exactly 4 plausible, distinct options of similar length and \`correct_index\` from 0 to 3.
- For \`"true_false"\` questions: feature EXACTLY 2 options ONLY (${tfOptions}) and \`correct_index\` 0 or 1. NEVER output 4 options for True/False.`
      : `- Each question must include \`"question_type": "mcq"\` and feature exactly 4 plausible, distinct, and non-trivial options of similar length (correct option must NOT consistently be the longest).
- \`correct_index\` must be an integer (0 for Option A, 1 for Option B, 2 for Option C, 3 for Option D).`;

  const schemaQuestions =
    qType === 'true_false'
      ? `    {
      "question_type": "true_false",
      "question_text": "${isArabic ? 'عبارة واضحة ومحددة لاختبار الفهم (صح أم خطأ)؟' : 'Clear, unambiguous statement testing conceptual accuracy (True or False).'}",
      "options": ${tfOptions},
      "correct_index": 0,
      "explanation": "Detailed pedagogical explanation clarifying why this statement is true or false.",
      "keyword_hint": {
        "question_keyword": "distinctive word from question",
        "answer_keyword": "${isArabic ? 'صح' : 'True'}",
        "link_ar": "جسر عربي قصير يربطهما",
        "color": "${kwColor}"
      }
    }`
      : `    {
      "question_type": "mcq",
      "question_text": "Clear, concept-driven question text testing understanding?",
      "options": [
        "Option A",
        "Option B",
        "Option C",
        "Option D"
      ],
      "correct_index": 0,
      "explanation": "Detailed pedagogical explanation clarifying why this choice is correct and addressing misconceptions.",
      "keyword_hint": {
        "question_keyword": "distinctive word from question",
        "answer_keyword": "distinctive word from correct option",
        "link_ar": "جسر عربي قصير يربطهما",
        "color": "${kwColor}"
      }
    }${
      qType === 'mixed'
        ? `,
    {
      "question_type": "true_false",
      "question_text": "Clear True/False statement testing understanding.",
      "options": ${tfOptions},
      "correct_index": 1,
      "explanation": "Clear explanation of why the statement is true or false.",
      "keyword_hint": {
        "question_keyword": "distinctive word from question",
        "answer_keyword": "${isArabic ? 'خطأ' : 'False'}",
        "link_ar": "جسر عربي قصير يربطهما",
        "color": "${kwColor}"
      }
    }`
        : ''
    }`;

  // Base prompt structure is standardized in English for maximum AI model adherence and valid JSON formatting
  return `You are a distinguished university professor and assessment designer specializing in [${subjectTitle || 'Subject Area'}].

Your Task:
I will provide you with lecture notes, slides, or textbook excerpts. Please analyze the material thoroughly and execute the following three steps:
1. Formulate a **comprehensive, structured lecture summary (Markdown)** ${outputLanguageInstruction}:
   - Organize content under clear hierarchical headers (## and ###).
   - Use bullet points (- or *) for core concepts, mechanisms, and key takeaways.
   - Retain technical terminology, standard acronyms, and formulas accurately.
   - Highlight high-yield exam insights using blockquotes (> Key takeaway: ...).
2. Generate a high-quality pedagogical assessment of ${assessmentTypeInstruction} at **[${difficultyLabelEn}]** difficulty level ${outputLanguageInstruction}.
3. Formulate **8 to 12 high-yield, bilingual/technical flashcards** capturing core terminology, definitions, formulas, and relationships for Spaced Repetition (SM-2):
   - Each card features \`front\` (concept, prompt, or term ${isArabic ? 'in Arabic or English' : ''}), \`back\` (concise, high-yield explanation or definition ${isArabic ? 'in Arabic' : ''}), and optional \`term_en\` (the corresponding technical English term).

⚠️ STRICT OUTPUT RULES (VALID JSON ONLY):
- Output MUST be strictly valid JSON enclosed within a single \`\`\`json ... \`\`\` code block.
${optionsRules}
- For EVERY question, include a \`keyword_hint\` object for rapid memorization (بصمجة):
  - \`question_keyword\`: one distinctive word or short phrase copied VERBATIM from \`question_text\`.
  - \`answer_keyword\`: one distinctive word or short phrase copied VERBATIM from the correct option.
  - \`link_ar\`: a very short Arabic bridge (3–6 words) linking them (e.g. "ماتلاب يعني ThingSpeak").
  - \`color\`: "${kwColor}" (hex color code used to highlight this keyword pair in the UI).
${config.includeExplanations ? '- Provide a thorough pedagogical rationale in the `explanation` field clarifying why the correct choice is valid and addressing common student misconceptions.' : '- Provide a concise rationale in the `explanation` field.'}
- Do NOT output any conversational preamble, greetings, or markdown chatter outside the JSON code block.

Required JSON Schema:
\`\`\`json
{
  "quiz_title": "Concise & Engaging Lecture Title",
  "lecture_summary": "Comprehensive structured Markdown summary featuring subheadings, bullet points, and key takeaways",
  "questions": [
${schemaQuestions}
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

    const rawType = (q.question_type || q.type || '').toString().trim().toLowerCase();
    const isExplicitTF = rawType === 'true_false' || rawType === 'tf' || rawType === 'boolean' || rawType === 'true/false';

    let options: string[] = [];
    if (Array.isArray(q.options)) {
      options = q.options.map((opt: any) => opt.toString().trim()).filter(Boolean);
    } else if (typeof q.options === 'object' && q.options !== null) {
      // Handles { "A": "...", "B": "...", "C": "...", "D": "..." }
      options = Object.values(q.options).map((opt: any) => opt.toString().trim()).filter(Boolean);
    }

    if (options.length === 0 && isExplicitTF) {
      const hasArabic = /[\u0600-\u06FF]/.test(question_text);
      options = hasArabic ? ['صح', 'خطأ'] : ['True', 'False'];
    }

    if (isExplicitTF && options.length > 2) {
      options = options.slice(0, 2);
    }

    if (options.length < 2) {
      return { success: false, error: `Question #${i + 1} ("${question_text.slice(0, 30)}...") has fewer than 2 options.` };
    }

    const question_type: 'mcq' | 'true_false' =
      isExplicitTF || options.length === 2 ? 'true_false' : 'mcq';

    // Determine correct_index
    let correct_index = 0;
    if (typeof q.correct_index === 'number') {
      correct_index = Math.floor(q.correct_index);
    } else if (typeof q.correct_answer === 'boolean') {
      correct_index = q.correct_answer ? 0 : 1;
    } else if (typeof q.correct_answer === 'string') {
      const char = q.correct_answer.trim().toUpperCase();
      if (char === 'A' || char === '1' || char === 'TRUE' || char === 'T' || char === 'صح' || char === 'صواب') correct_index = 0;
      else if (char === 'B' || char === '2' || char === 'FALSE' || char === 'F' || char === 'خطأ' || char === 'غلط') correct_index = 1;
      else if (char === 'C' || char === '3') correct_index = 2;
      else if (char === 'D' || char === '4') correct_index = 3;
      else {
        const found = options.findIndex(opt => opt.toLowerCase() === q.correct_answer.toLowerCase().trim());
        if (found !== -1) correct_index = found;
      }
    } else if (typeof q.answer === 'number') {
      correct_index = q.answer;
    } else if (typeof q.answer === 'boolean') {
      correct_index = q.answer ? 0 : 1;
    }

    // Ensure in bounds
    if (correct_index < 0 || correct_index >= options.length) {
      correct_index = 0;
    }

    const explanation = (q.explanation || q.reason || q.rationale || 'No explanation provided.').toString().trim();

    let keyword_hint = undefined;
    if (q.keyword_hint && typeof q.keyword_hint === 'object') {
      const qk = (q.keyword_hint.question_keyword || '').toString().trim();
      const ak = (q.keyword_hint.answer_keyword || '').toString().trim();
      const link = (q.keyword_hint.link_ar || '').toString().trim();
      const color = q.keyword_hint.color ? q.keyword_hint.color.toString().trim() : undefined;
      if (qk || ak || link) {
        keyword_hint = {
          question_keyword: qk,
          answer_keyword: ak,
          link_ar: link,
          ...(color ? { color } : {}),
        };
      }
    }

    validatedQuestions.push({
      id: 'q-' + Date.now().toString(36) + '-' + (i + 1) + '-' + Math.random().toString(36).substring(2, 5),
      question_text,
      question_type,
      options,
      correct_index,
      explanation,
      ...(keyword_hint ? { keyword_hint } : {}),
      ...(q.chapter ? { chapter: q.chapter.toString().trim() } : {}),
      ...(q.topic ? { topic: q.topic.toString().trim() } : {}),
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
