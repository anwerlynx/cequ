import { PromptConfig, Question, Flashcard } from '../types/quiz';
import { parseAIQuizResponse } from './smartPrompt';

export type AIProvider = 'gemini' | 'groq';

export interface AIAgentConfig {
  provider: AIProvider;
  apiKey: string;
  verified?: boolean;
}

const STORAGE_KEY = 'cequ_ai_agent_config';

// Session-scoped memory of the last working Gemini model & key
let sessionWorkingGeminiKey: string | null = null;
let sessionWorkingGeminiModel: string | null = null;

export function getSessionWorkingGeminiModel(): string | null {
  return sessionWorkingGeminiModel;
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function isAuthError(status: number, message: string): boolean {
  const lower = message.toLowerCase();
  return (
    status === 401 ||
    status === 403 ||
    (status === 400 &&
      (lower.includes('api_key_invalid') ||
        lower.includes('api key not valid') ||
        lower.includes('invalid api key') ||
        lower.includes('unauthenticated'))) ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid')
  );
}

function isNotFoundError(status: number, message: string): boolean {
  const lower = message.toLowerCase();
  return (
    status === 404 ||
    lower.includes('not found') ||
    lower.includes('not_found') ||
    lower.includes('is not supported for generatecontent')
  );
}

function isTransientError(status: number, message: string): boolean {
  if (isAuthError(status, message) || isNotFoundError(status, message)) return false;
  const lower = message.toLowerCase();
  return (
    status === 503 ||
    status === 429 ||
    status === 500 ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('unavailable') ||
    lower.includes('resource has been exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('quota') ||
    lower.includes('503') ||
    lower.includes('429')
  );
}

export class AIAuthError extends Error {
  rawError: string;
  constructor(messageAr: string, rawError: string) {
    super(messageAr);
    this.rawError = rawError;
  }
}

export class AIRuntimeError extends Error {
  rawError: string;
  constructor(messageAr: string, rawError: string) {
    super(messageAr);
    this.rawError = rawError;
  }
}

interface GeminiModelEntry {
  name?: string;
  supportedGenerationMethods?: string[];
}

function parseGeminiVersionScore(id: string): number {
  const match = id.match(/gemini-(\d+)(?:\.(\d+))?/i);
  if (!match) return 0;
  const major = parseInt(match[1], 10) || 0;
  const minor = parseInt(match[2] || '0', 10) || 0;
  return major * 100 + minor;
}

function scoreGeminiModel(id: string): number {
  const lower = id.toLowerCase();
  // Exclude non-text/specialized models from primary selection
  if (
    !lower.includes('gemini') ||
    lower.includes('embedding') ||
    lower.includes('imagen') ||
    lower.includes('veo') ||
    lower.includes('tts') ||
    lower.includes('robotics') ||
    lower.includes('aqa')
  ) {
    return -1;
  }

  let score = 0;

  // 1. Flash before Pro (free-tier quota priority)
  if (lower.includes('flash')) {
    score += 100000;
  } else if (lower.includes('pro')) {
    score += 50000;
  } else {
    score += 10000;
  }

  // 2. Stable before preview / experimental
  const isPreview = /preview|exp|experimental/i.test(lower);
  if (!isPreview) {
    score += 10000;
  }

  // 3. Newest version first
  score += parseGeminiVersionScore(lower) * 10;

  // 4. Slight preference for standard flash over flash-lite / 8b when same version
  if (lower.includes('flash') && !lower.includes('lite') && !lower.includes('8b')) {
    score += 2;
  }

  return score;
}

/**
 * Calls Gemini ListModels with x-goog-api-key, filters to models supporting generateContent,
 * and returns an ordered fallback list: newest stable Flash -> preview Flash -> Pro.
 */
export async function fetchAvailableGeminiModels(apiKey: string): Promise<string[]> {
  const cleanKey = apiKey.replace(/[\r\n\s]+/g, '').trim();
  if (!cleanKey) {
    throw new AIAuthError('يرجى لصق مفتاح Gemini API أولاً.', 'Empty API key');
  }

  let res: Response;
  try {
    res = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
      method: 'GET',
      headers: {
        'x-goog-api-key': cleanKey,
      },
    });
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    throw new AIRuntimeError(
      'تعذر الاتصال بخادم Google Gemini لجلب النماذج المتاحة. تأكد من اتصالك بالإنترنت.',
      rawMsg
    );
  }

  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    const rawMsg = errJson.error?.message || `HTTP ${res.status}: ${res.statusText}`;
    if (isAuthError(res.status, rawMsg)) {
      throw new AIAuthError(
        'المفتاح مش صالح: اعمل مفتاح جديد من Google AI Studio والصقه هنا',
        rawMsg
      );
    }
    throw new AIRuntimeError(
      'فشل جلب قائمة النماذج المتاحة من Google Gemini.',
      rawMsg
    );
  }

  const data = await res.json().catch(() => ({}));
  const models: GeminiModelEntry[] = Array.isArray(data.models) ? data.models : [];

  const eligible = models
    .filter(
      m =>
        typeof m.name === 'string' &&
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes('generateContent')
    )
    .map(m => m.name!.replace(/^models\//, ''))
    .filter(id => scoreGeminiModel(id) >= 0);

  if (eligible.length === 0) {
    throw new AIRuntimeError(
      'لا توجد نماذج Gemini متاحة تدعم توليد المحتوى (generateContent) لهذا المفتاح.',
      JSON.stringify({ totalModelsReturned: models.length })
    );
  }

  eligible.sort((a, b) => scoreGeminiModel(b) - scoreGeminiModel(a));

  // If a model already worked in this session for this key, prioritize it first
  if (sessionWorkingGeminiKey === cleanKey && sessionWorkingGeminiModel) {
    const idx = eligible.indexOf(sessionWorkingGeminiModel);
    if (idx > 0) {
      eligible.splice(idx, 1);
      eligible.unshift(sessionWorkingGeminiModel);
    }
  }

  return eligible;
}

async function callSingleGeminiModel(
  model: string,
  apiKey: string,
  fullPrompt: string
): Promise<{ ok: boolean; status: number; text?: string; error?: string }> {
  const cleanKey = apiKey.replace(/[\r\n\s]+/g, '').trim();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const payload = {
    contents: [
      {
        parts: [{ text: fullPrompt }],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
    },
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg = errJson.error?.message || `HTTP ${res.status}: ${res.statusText}`;
      return { ok: false, status: res.status, error: msg };
    }

    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!text) {
      return { ok: false, status: 200, error: 'Empty response returned from model' };
    }
    return { ok: true, status: 200, text };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { ok: false, status: 0, error: msg };
  }
}

/**
 * Minimal connection test for Gemini (using ListModels + x-goog-api-key header) or Groq.
 */
export async function testAIConnection(
  provider: AIProvider,
  apiKey: string
): Promise<{ ok: boolean; messageAr: string; rawError?: string; selectedModel?: string }> {
  const cleanKey = apiKey.replace(/[\r\n\s]+/g, '').trim();
  if (!cleanKey) {
    return {
      ok: false,
      messageAr: 'يرجى لصق مفتاح API أولاً.',
    };
  }

  try {
    if (provider === 'gemini') {
      const models = await fetchAvailableGeminiModels(cleanKey);
      sessionWorkingGeminiKey = cleanKey;
      sessionWorkingGeminiModel = models[0];
      return {
        ok: true,
        messageAr: `المفتاح شغال ✅ (النموذج المختار: ${models[0]})`,
        selectedModel: models[0],
      };
    } else {
      const res = await fetch('https://api.groq.com/openai/v1/models', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${cleanKey}`,
        },
      });
      if (res.ok) {
        return {
          ok: true,
          messageAr: 'المفتاح شغال ✅',
          selectedModel: 'llama-3.3-70b-versatile',
        };
      }
      const errJson = await res.json().catch(() => ({}));
      const rawMsg = errJson.error?.message || `HTTP ${res.status}: ${res.statusText}`;
      return {
        ok: false,
        messageAr: 'المفتاح مش صالح: تأكد من مفتاح Groq وأعد لصقه هنا',
        rawError: rawMsg,
      };
    }
  } catch (err: unknown) {
    if (err instanceof AIAuthError || err instanceof AIRuntimeError) {
      return { ok: false, messageAr: err.message, rawError: err.rawError };
    }
    const rawMsg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      messageAr: 'تعذر الاتصال بالخادم. تأكد من الإنترنت وحاول مرة أخرى.',
      rawError: rawMsg,
    };
  }
}

/**
 * Calls Gemini using dynamic ListModels fallback:
 * - On NOT_FOUND, immediately falls through to the next model.
 * - On transient 429/503/500, retries once after 1.5s, then falls through.
 * - Remembers the working model for the session.
 */
async function executeGeminiWithFallback(
  apiKey: string,
  fullPrompt: string,
  onModelChange?: (model: string) => void
): Promise<{ text: string; modelUsed: string }> {
  const cleanKey = apiKey.replace(/[\r\n\s]+/g, '').trim();
  const orderedModels = await fetchAvailableGeminiModels(cleanKey);

  let lastError = '';

  for (let i = 0; i < orderedModels.length; i++) {
    const model = orderedModels[i];
    onModelChange?.(model);

    let result = await callSingleGeminiModel(model, cleanKey, fullPrompt);

    if (!result.ok && result.error) {
      if (isAuthError(result.status, result.error)) {
        throw new AIAuthError(
          'المفتاح مش صالح: اعمل مفتاح جديد من Google AI Studio والصقه هنا',
          result.error
        );
      }

      if (isNotFoundError(result.status, result.error)) {
        console.warn(`[Gemini Fallback] Model ${model} returned NOT_FOUND (${result.error}). Trying next model...`);
        lastError = result.error;
        continue;
      }

      if (isTransientError(result.status, result.error)) {
        console.warn(`[Gemini Fallback] Model ${model} returned (${result.error}). Retrying in 1.5s...`);
        await sleep(1500);
        result = await callSingleGeminiModel(model, cleanKey, fullPrompt);
        if (!result.ok && result.error && isAuthError(result.status, result.error)) {
          throw new AIAuthError(
            'المفتاح مش صالح: اعمل مفتاح جديد من Google AI Studio والصقه هنا',
            result.error
          );
        }
      }
    }

    if (result.ok && result.text) {
      sessionWorkingGeminiKey = cleanKey;
      sessionWorkingGeminiModel = model;
      return { text: result.text, modelUsed: model };
    }

    lastError = result.error || 'Unknown error';
  }

  throw new AIRuntimeError(
    'تعذر توليد الاختبار عبر جميع نماذج Gemini المتاحة حالياً.',
    lastError
  );
}

export function getAIConfig(): AIAgentConfig {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed.apiKey === 'string') {
        return {
          provider: parsed.provider === 'groq' ? 'groq' : 'gemini',
          apiKey: parsed.apiKey.replace(/[\r\n\s]+/g, '').trim(),
          verified: !!parsed.verified,
        };
      }
    }
  } catch {}
  return { provider: 'gemini', apiKey: '', verified: false };
}

export function saveAIConfig(config: AIAgentConfig): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      provider: config.provider,
      apiKey: config.apiKey.replace(/[\r\n\s]+/g, '').trim(),
      verified: !!config.verified,
    })
  );
}

export function clearAIConfig(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export interface AnalyzeResult {
  title: string;
  lecture_summary: string;
  questions: Question[];
  flashcards?: Flashcard[];
  modelUsed?: string;
}

export async function analyzeLectureWithAI(
  lectureText: string,
  config: PromptConfig,
  subjectTitle: string,
  lectureTitle?: string,
  onModelChange?: (model: string) => void
): Promise<AnalyzeResult> {
  if (!lectureText.trim()) {
    throw new Error('يرجى لصق نص أو مذكرات المحاضرة أولاً.');
  }

  const aiConfig = getAIConfig();
  if (!aiConfig.apiKey) {
    throw new Error('يرجى حفظ مفتاح API مجاني (Gemini أو Groq) للمتابعة.');
  }

  const isArabic = config.language === 'ar';
  const targetTitle = lectureTitle?.trim() || `${subjectTitle} - Lecture`;
  const diffStr =
    config.difficulty === 'easy'
      ? 'Easy / Foundational'
      : config.difficulty === 'hard'
        ? 'Hard / Advanced'
        : 'Medium / Standard';

  const qType = config.questionType || 'mcq';
  const tfOptions = isArabic ? '["صح", "خطأ"]' : '["True", "False"]';
  const typeLabel =
    qType === 'true_false'
      ? `True/False ONLY (2 options: ${tfOptions})`
      : qType === 'mixed'
      ? 'Mixed (Multiple-Choice 4 options + True/False 2 options)'
      : 'Multiple-Choice (MCQs, 4 options)';

  const optionsRule =
    qType === 'true_false'
      ? `- EVERY question MUST be True/False with "question_type": "true_false" and EXACTLY 2 options ONLY: ${tfOptions}. NEVER output 4 options.\n- correct_index must be 0 or 1.`
      : qType === 'mixed'
      ? `- Mix "question_type": "mcq" (4 options, correct_index 0-3) and "question_type": "true_false" (EXACTLY 2 options ONLY: ${tfOptions}, correct_index 0 or 1).`
      : `- Every question must have "question_type": "mcq" and exactly 4 non-empty options.\n- correct_index must be an integer from 0 to 3.`;

  const sampleSchemaQuestion =
    qType === 'true_false'
      ? `    {
      "question_type": "true_false",
      "question_text": "Statement text?",
      "options": ${tfOptions},
      "correct_index": 0,
      "explanation": "Clear explanation of why this statement is true or false"
    }`
      : `    {
      "question_type": "mcq",
      "question_text": "Question text?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct_index": 0,
      "explanation": "Clear explanation of why this answer is correct"
    }`;

  const systemPrompt = `You are a distinguished university professor and pedagogical assessment designer.
Analyze the following lecture notes for the course "${subjectTitle}" (Topic: "${targetTitle}").
Language: ${isArabic ? 'Arabic' : 'English'}.
Difficulty: ${diffStr}.
Question Type: ${typeLabel}.
Questions Count: ${config.numQuestions}.

Return a STRICT JSON object with these EXACT keys:
{
  "quiz_title": "${targetTitle}",
  "lecture_summary": "Comprehensive structured summary in markdown with bullet points and subheadings",
  "questions": [
${sampleSchemaQuestion}
  ],
  "flashcards": [
    {
      "front": "Core concept, prompt, or technical question",
      "back": "Concise, precise explanation or definition",
      "term_en": "Optional technical English term"
    }
  ]
}

${optionsRule}
- Generate 8 to 12 high-yield flashcards in the "flashcards" array for Spaced Repetition (SM-2).
- Output ONLY valid JSON matching this schema.`;

  const fullPrompt = `${systemPrompt}\n\n--- LECTURE CONTENT ---\n${lectureText}`;

  let rawOutput = '';
  let modelUsed = '';

  if (aiConfig.provider === 'gemini') {
    const res = await executeGeminiWithFallback(aiConfig.apiKey, fullPrompt, onModelChange);
    rawOutput = res.text;
    modelUsed = res.modelUsed;
  } else {
    modelUsed = 'llama-3.3-70b-versatile';
    onModelChange?.(modelUsed);
    const url = 'https://api.groq.com/openai/v1/chat/completions';
    const payload = {
      model: modelUsed,
      messages: [
        {
          role: 'system',
          content:
            'You are an educational AI assistant that outputs structured lecture summaries and MCQs strictly in valid JSON format.',
        },
        {
          role: 'user',
          content: fullPrompt,
        },
      ],
      response_format: { type: 'json_object' },
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aiConfig.apiKey}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg = errJson.error?.message || `HTTP ${res.status}: ${res.statusText}`;
      throw new AIRuntimeError(`خطأ في Groq API: ${msg}`, msg);
    }

    const data = await res.json();
    rawOutput = data.choices?.[0]?.message?.content || '';
  }

  if (!rawOutput) {
    throw new Error('لم يقم نموذج الذكاء الاصطناعي بإرجاع أي بيانات.');
  }

  const parseResult = parseAIQuizResponse(rawOutput);
  if (!parseResult.success || !parseResult.data) {
    throw new Error(
      parseResult.error || 'فشل في تحليل هيكل الاختبار المستخرج من الذكاء الاصطناعي.'
    );
  }

  return { ...parseResult.data, modelUsed };
}
