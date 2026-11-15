import AsyncStorage from '@react-native-async-storage/async-storage';
import { Flashcard, PromptConfig, Question } from '../types/quiz';
import { generateSmartPrompt, parseSmartQuizJSON } from './smartPrompt';

const GEMINI_KEY_STORAGE = '@cequ_gemini_api_key';

export const GEMINI_FALLBACK_MODELS = [
  'gemini-3.8-flash',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'gemini-2.5-flash',
  'gemini-1.5-flash',
];

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function getSavedGeminiKey(): Promise<string> {
  try {
    return (await AsyncStorage.getItem(GEMINI_KEY_STORAGE)) || '';
  } catch {
    return '';
  }
}

export async function saveGeminiKey(key: string): Promise<void> {
  await AsyncStorage.setItem(GEMINI_KEY_STORAGE, key.trim());
}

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

export async function generateQuizWithFallback(
  apiKey: string,
  lectureText: string,
  config: PromptConfig,
  subjectTitle?: string,
  onStatusUpdate?: (status: string) => void
): Promise<{
  success: boolean;
  data?: {
    title: string;
    lecture_summary: string;
    questions: Question[];
    flashcards?: Flashcard[];
  };
  error?: string;
  modelUsed?: string;
}> {
  if (!apiKey.trim()) {
    return { success: false, error: 'يرجى إدخال مفتاح Gemini API أولاً' };
  }

  const prompt = `${generateSmartPrompt(config, subjectTitle)}\n\n---\nمحتوى المحاضرة:\n${lectureText}`;
  let lastError = '';

  for (let i = 0; i < GEMINI_FALLBACK_MODELS.length; i++) {
    const model = GEMINI_FALLBACK_MODELS[i];
    onStatusUpdate?.(`جارٍ الاتصال بنموذج ${model}...`);

    // Attempt 1
    let result = await callSingleGeminiModel(model, apiKey, prompt);

    // If failed with 503/429/high demand, retry once with 1.5s backoff
    if (!result.ok && isFallbackEligibleError(result.status, result.error || '')) {
      onStatusUpdate?.(`النموذج ${model} يواجه ضغطاً عالياً. إعادة المحاولة بعد 1.5 ثانية...`);
      await sleep(1500);
      result = await callSingleGeminiModel(model, apiKey, prompt);
    }

    if (result.ok && result.text) {
      const parsed = parseSmartQuizJSON(result.text);
      if (parsed.success && parsed.data) {
        return {
          success: true,
          data: parsed.data,
          modelUsed: model,
        };
      } else {
        lastError = parsed.error || 'فشل في تحليل بنية JSON الناتجة من النموذج';
      }
    } else {
      lastError = result.error || 'خطأ غير معروف في الاتصال';
      // If eligible for fallback, proceed to next model in chain
      if (isFallbackEligibleError(result.status, result.error || '') && i < GEMINI_FALLBACK_MODELS.length - 1) {
        onStatusUpdate?.(`الانتقال التلقائي للنموذج الاحتياطي ${GEMINI_FALLBACK_MODELS[i + 1]}...`);
        continue;
      }
    }
  }

  return { success: false, error: lastError || 'تعذر توليد الاختبار بعد تجربة جميع النماذج' };
}
