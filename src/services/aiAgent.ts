import { PromptConfig, Question, Flashcard } from '../types/quiz';
import { parseAIQuizResponse } from './smartPrompt';

export type AIProvider = 'gemini' | 'groq';

export interface AIAgentConfig {
  provider: AIProvider;
  apiKey: string;
  verified?: boolean;
}

const STORAGE_KEY = 'cequ_ai_agent_config';

export const GEMINI_FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'gemini-1.5-flash',
];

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

function isFallbackEligibleError(status: number, message: string): boolean {
  if (isAuthError(status, message)) return false;
  const lower = message.toLowerCase();
  return (
    status === 503 ||
    status === 429 ||
    status === 404 ||
    status === 500 ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('unavailable') ||
    lower.includes('resource has been exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('quota') ||
    lower.includes('no longer available') ||
    lower.includes('not found') ||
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
 * Minimal connection test for Gemini (using x-goog-api-key header) or Groq.
 */
export async function testAIConnection(
  provider: AIProvider,
  apiKey: string
): Promise<{ ok: boolean; messageAr: string; rawError?: string }> {
  const cleanKey = apiKey.replace(/[\r\n\s]+/g, '').trim();
  if (!cleanKey) {
    return {
      ok: false,
      messageAr: 'يرجى لصق مفتاح API أولاً.',
    };
  }

  try {
    if (provider === 'gemini') {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
        method: 'GET',
        headers: {
          'x-goog-api-key': cleanKey,
        },
      });
      if (res.ok) {
        return { ok: true, messageAr: 'المفتاح شغال ✅' };
      }
      const errJson = await res.json().catch(() => ({}));
      const rawMsg = errJson.error?.message || `HTTP ${res.status}: ${res.statusText}`;
      return {
        ok: false,
        messageAr: 'المفتاح مش صالح: اعمل مفتاح جديد من Google AI Studio والصقه هنا',
        rawError: rawMsg,
      };
    } else {
      const res = await fetch('https://api.groq.com/openai/v1/models', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${cleanKey}`,
        },
      });
      if (res.ok) {
        return { ok: true, messageAr: 'المفتاح شغال ✅' };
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
    const rawMsg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      messageAr: 'تعذر الاتصال بالخادم. تأكد من الإنترنت وحاول مرة أخرى.',
      rawError: rawMsg,
    };
  }
}

/**
 * Calls Gemini with automatic 1.5s exponential backoff retry and sequential model fallback.
 */
async function executeGeminiWithFallback(apiKey: string, fullPrompt: string): Promise<string> {
  let lastError = '';

  for (let i = 0; i < GEMINI_FALLBACK_MODELS.length; i++) {
    const model = GEMINI_FALLBACK_MODELS[i];

    let result = await callSingleGeminiModel(model, apiKey, fullPrompt);

    if (!result.ok && result.error) {
      if (isAuthError(result.status, result.error)) {
        throw new AIAuthError(
          'المفتاح مش صالح: اعمل مفتاح جديد من Google AI Studio والصقه هنا',
          result.error
        );
      }

      if (isFallbackEligibleError(result.status, result.error)) {
        console.warn(`[Gemini Fallback] Model ${model} returned (${result.error}). Retrying in 1.5s...`);
        await sleep(1500);
        result = await callSingleGeminiModel(model, apiKey, fullPrompt);
        if (!result.ok && result.error && isAuthError(result.status, result.error)) {
          throw new AIAuthError(
            'المفتاح مش صالح: اعمل مفتاح جديد من Google AI Studio والصقه هنا',
            result.error
          );
        }
      }
    }

    if (result.ok && result.text) {
      return result.text;
    }

    lastError = result.error || 'Unknown error';
  }

  throw new Error(`تعذر الاتصال بنماذج Gemini المتاحة حالياً. (${lastError})`);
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
}

export async function analyzeLectureWithAI(
  lectureText: string,
  config: PromptConfig,
  subjectTitle: string,
  lectureTitle?: string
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
  const diffStr = config.difficulty === 'easy' ? 'Easy / Foundational' : config.difficulty === 'hard' ? 'Hard / Advanced' : 'Medium / Standard';

  const systemPrompt = `You are a distinguished university professor and pedagogical assessment designer.
Analyze the following lecture notes for the course "${subjectTitle}" (Topic: "${targetTitle}").
Language: ${isArabic ? 'Arabic' : 'English'}.
Difficulty: ${diffStr}.
MCQs Count: ${config.numQuestions}.

Return a STRICT JSON object with these EXACT keys:
{
  "quiz_title": "${targetTitle}",
  "lecture_summary": "Comprehensive structured summary in markdown with bullet points and subheadings",
  "questions": [
    {
      "question_text": "Question text?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct_index": 0,
      "explanation": "Clear explanation of why this answer is correct"
    }
  ],
  "flashcards": [
    {
      "front": "Core concept, prompt, or technical question",
      "back": "Concise, precise explanation or definition",
      "term_en": "Optional technical English term"
    }
  ]
}

- Every question must have exactly 4 non-empty options.
- correct_index must be an integer from 0 to 3.
- Generate 8 to 12 high-yield flashcards in the "flashcards" array for Spaced Repetition (SM-2).
- Output ONLY valid JSON matching this schema.`;

  const fullPrompt = `${systemPrompt}\n\n--- LECTURE CONTENT ---\n${lectureText}`;

  let rawOutput = '';

  if (aiConfig.provider === 'gemini') {
    rawOutput = await executeGeminiWithFallback(aiConfig.apiKey, fullPrompt);
  } else {
    // Groq API
    const url = 'https://api.groq.com/openai/v1/chat/completions';
    const payload = {
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content: 'You are an educational AI assistant that outputs structured lecture summaries and MCQs strictly in valid JSON format.'
        },
        {
          role: 'user',
          content: fullPrompt
        }
      ],
      response_format: { type: 'json_object' }
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${aiConfig.apiKey}`
      },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg = errJson.error?.message || `HTTP ${res.status}: ${res.statusText}`;
      throw new Error(`خطأ في Groq API: ${msg}`);
    }

    const data = await res.json();
    rawOutput = data.choices?.[0]?.message?.content || '';
  }

  if (!rawOutput) {
    throw new Error('لم يقم نموذج الذكاء الاصطناعي بإرجاع أي بيانات.');
  }

  const parseResult = parseAIQuizResponse(rawOutput);
  if (!parseResult.success || !parseResult.data) {
    throw new Error(parseResult.error || 'فشل في تحليل هيكل الاختبار المستخرج من الذكاء الاصطناعي.');
  }

  return parseResult.data;
}
