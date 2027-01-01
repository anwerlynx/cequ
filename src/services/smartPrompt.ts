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

  // Base prompt structure is standardized in English for maximum AI model adherence and valid JSON formatting
  return `You are a distinguished university professor and assessment designer specializing in [${subjectTitle || 'Subject Area'}].

Your Task:
I will provide you with lecture notes, slides, or textbook excerpts. Please analyze the material thoroughly and execute the following three steps:
1. Formulate a **comprehensive, structured lecture summary (Markdown)** ${outputLanguageInstruction}:
   - Organize content under clear hierarchical headers (## and ###).
   - Use bullet points (- or *) for core concepts, mechanisms, and key takeaways.
   - Retain technical terminology, standard acronyms, and formulas accurately.
   - Highlight high-yield exam insights using blockquotes (> Key takeaway: ...).
2. Generate a high-quality pedagogical assessment of **${config.numQuestions} multiple-choice questions (MCQs)** at **[${difficultyLabelEn}]** difficulty level ${outputLanguageInstruction}.
3. Formulate **8 to 12 high-yield, bilingual/technical flashcards** capturing core terminology, definitions, formulas, and relationships for Spaced Repetition (SM-2):
   - Each card features \`front\` (concept, prompt, or term ${isArabic ? 'in Arabic or English' : ''}), \`back\` (concise, high-yield explanation or definition ${isArabic ? 'in Arabic' : ''}), and optional \`term_en\` (the corresponding technical English term).

⚠️ STRICT OUTPUT RULES (VALID JSON ONLY):
- Output MUST be strictly valid JSON enclosed within a single \`\`\`json ... \`\`\` code block.
- Each question must feature exactly 4 plausible, distinct, and non-trivial options of similar length (correct option must NOT consistently be the longest).
- \`correct_index\` must be an integer (0 for Option A, 1 for Option B, 2 for Option C, 3 for Option D).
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
    {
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
