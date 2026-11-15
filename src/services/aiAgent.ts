import { PromptConfig, Question, Flashcard } from '../types/quiz';
import { parseAIQuizResponse } from './smartPrompt';

export type AIProvider = 'gemini' | 'groq';

export interface AIAgentConfig {
  provider: AIProvider;
  apiKey: string;
}

const STORAGE_KEY = 'cequ_ai_agent_config';

/**
 * Ordered fallback chain for Gemini models:
 * If primary experiences high demand (503), rate limits (429), or unavailability,
 * the service retries once and falls back down the chain.
 */
export const GEMINI_FALLBACK_MODELS = [
  'gemini-3.8-flash',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'gemini-2.5-flash',
  'gemini-1.5-flash',
];

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function isFallbackEligibleError(status: number, message: string): boolean {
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

async function callSingleGeminiModel(
  model: string,
  apiKey: string,
  fullPrompt: string
): Promise<{ ok: boolean; status: number; text?: string; error?: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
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
      headers: { 'Content-Type': 'application/json' },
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
 * Calls Gemini with automatic 1.5s exponential backoff retry and sequential model fallback.
 */
async function executeGeminiWithFallback(apiKey: string, fullPrompt: string): Promise<string> {
  let lastError = '';

  for (let i = 0; i < GEMINI_FALLBACK_MODELS.length; i++) {
    const model = GEMINI_FALLBACK_MODELS[i];

    // Attempt 1 for this model
    let result = await callSingleGeminiModel(model, apiKey, fullPrompt);

    if (!result.ok && result.error) {
      // If API key itself is completely invalid, abort immediately to alert user
      if (
        result.status === 400 &&
        (result.error.includes('API_KEY_INVALID') || result.error.includes('API key not valid'))
      ) {
        throw new Error(`مفتاح Gemini API غير صالح: ${result.error}`);
      }

      // Check if error is due to high demand, rate limiting, or availability
      if (isFallbackEligibleError(result.status, result.error)) {
        console.warn(`[Gemini Fallback] Model ${model} returned (${result.error}). Retrying in 1.5s...`);
        await sleep(1500);

        // Attempt 2: retry once after 1.5 seconds
        result = await callSingleGeminiModel(model, apiKey, fullPrompt);
      }
    }

    // Success check
    if (result.ok && result.text) {
      if (i > 0) {
        console.info(`[Gemini Fallback] Successfully served request using fallback model: ${model}`);
      }
      return result.text;
    }

    lastError = result.error || 'Unknown error';
    console.warn(`[Gemini Fallback] Model ${model} failed after retry (${lastError}). Failing over to next model...`);
  }

  throw new Error(`تعذر الاتصال بكافة نماذج Gemini المتاحة. آخر خطأ: ${lastError}`);
}

export function getAIConfig(): AIAgentConfig {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed.apiKey === 'string') {
        return {
          provider: parsed.provider === 'groq' ? 'groq' : 'gemini',
          apiKey: parsed.apiKey.trim(),
        };
      }
    }
  } catch {}
  return { provider: 'gemini', apiKey: '' };
}

export function saveAIConfig(config: AIAgentConfig): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    provider: config.provider,
    apiKey: config.apiKey.trim(),
  }));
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
