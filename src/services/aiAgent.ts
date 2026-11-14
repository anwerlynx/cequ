import { PromptConfig, Question } from '../types/quiz';
import { parseAIQuizResponse } from './smartPrompt';

export type AIProvider = 'gemini' | 'groq';

export interface AIAgentConfig {
  provider: AIProvider;
  apiKey: string;
}

const STORAGE_KEY = 'cequ_ai_agent_config';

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

  const systemPrompt = `You are a university professor and assessment designer.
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
  ]
}

- Every question must have exactly 4 non-empty options.
- correct_index must be an integer from 0 to 3.
- Output ONLY valid JSON matching this schema.`;

  const fullPrompt = `${systemPrompt}\n\n--- LECTURE CONTENT ---\n${lectureText}`;

  let rawOutput = '';

  if (aiConfig.provider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(aiConfig.apiKey)}`;
    const payload = {
      contents: [
        {
          parts: [{ text: fullPrompt }]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json'
      }
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg = errJson.error?.message || `HTTP ${res.status}: ${res.statusText}`;
      throw new Error(`خطأ في Gemini API: ${msg}`);
    }

    const data = await res.json();
    rawOutput = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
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
