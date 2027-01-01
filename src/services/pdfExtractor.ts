import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Configure pdfjs worker for client-side extraction in browser
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export interface DocumentExtractionResult {
  text: string;
  numPages: number;
  characterCount: number;
  fileName: string;
  fileType: 'pdf' | 'txt' | 'md';
}

interface TextSpan {
  str: string;
  x: number;
  y: number;
  width: number;
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const PRESENTATION_FORM_RE = /[\uFB50-\uFDFF\uFE70-\uFEFF]/;

/**
 * Checks if a Presentation-Form Arabic string is stored in visual (LTR-reversed) order
 * by inspecting common final/initial glyph positions, and reverses Arabic runs if needed,
 * then normalizes Presentation Forms to standard Unicode (NFKC).
 */
function normalizeArabicSpan(raw: string): string {
  if (!raw) return '';

  let working = raw;

  if (PRESENTATION_FORM_RE.test(raw)) {
    // Heuristic: in visual-order Presentation Forms, spaces/words or final glyphs appear at the start
    // Reverse contiguous Arabic/Presentation-Form runs if final-form glyphs appear at word starts
    // Common final-form codepoints in FE70-FEFF: e.g. 0xFE8E (Alef final), 0xFE90 (Beh final), 0xFE94 (Teh Marbuta final), 0xFEEA (Heh final), 0xFEF2 (Yeh final)
    const visualFinalAtStart = /(?:^|\s)[\uFE8E\uFE90\uFE94\uFE96\uFE9A\uFE9E\uFEA2\uFEA6\uFEAA\uFEAC\uFEAE\uFEB0\uFEB2\uFEB6\uFEBA\uFEBE\uFEC2\uFEC6\uFECA\uFECE\uFED2\uFED6\uFEDA\uFEDE\uFEE2\uFEE6\uFEEA\uFEEE\uFEF0\uFEF2\uFEFC]/;
    if (visualFinalAtStart.test(raw)) {
      working = raw.replace(/[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?:\s+[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]+)*/g, seg =>
        Array.from(seg).reverse().join('')
      );
    }
  }

  return working.normalize('NFKC');
}

function reconstructPageText(items: Array<{ str?: string; transform?: number[]; width?: number }>): string {
  const spans: TextSpan[] = [];

  for (const item of items) {
    if (typeof item.str !== 'string' || !item.str) continue;
    const normalized = normalizeArabicSpan(item.str);
    if (!normalized.trim()) continue;
    const transform = item.transform || [1, 0, 0, 1, 0, 0];
    spans.push({
      str: normalized,
      x: transform[4] || 0,
      y: transform[5] || 0,
      width: item.width || 0,
    });
  }

  if (spans.length === 0) return '';

  // Sort top-to-bottom (higher Y is higher on page in PDF coordinates)
  spans.sort((a, b) => b.y - a.y);

  // Group into visual lines (tolerance 5pt on Y)
  const lines: TextSpan[][] = [];
  for (const span of spans) {
    const lastLine = lines[lines.length - 1];
    if (lastLine && Math.abs(lastLine[0].y - span.y) <= 5) {
      lastLine.push(span);
    } else {
      lines.push([span]);
    }
  }

  const lineStrings: string[] = [];
  for (const line of lines) {
    const lineRaw = line.map(s => s.str).join(' ');
    const isRtlLine = ARABIC_CHAR_RE.test(lineRaw);

    if (isRtlLine) {
      // Sort spans right-to-left (descending X) for Arabic/RTL logical reading order
      line.sort((a, b) => b.x - a.x);
    } else {
      // Sort spans left-to-right (ascending X) for LTR lines
      line.sort((a, b) => a.x - b.x);
    }

    const joined = line
      .map(s => s.str.trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (joined) {
      lineStrings.push(joined);
    }
  }

  return lineStrings.join('\n');
}

/**
 * Extracts logical-order text cleanly from a client-side PDF file across all pages.
 */
export async function extractTextFromPDF(file: File): Promise<DocumentExtractionResult> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
  });

  const pdf = await loadingTask.promise;
  const numPages = pdf.numPages;
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageStr = reconstructPageText(
      content.items as Array<{ str?: string; transform?: number[]; width?: number }>
    );

    if (pageStr.trim()) {
      pageTexts.push(`--- [صفحة ${pageNum}] ---\n${pageStr.trim()}`);
    }
  }

  const fullText = pageTexts.join('\n\n');
  if (fullText.trim().length < 20) {
    throw new Error(
      'لم يتم العثور على نص قابل للقراءة داخل ملف الـ PDF (قد يكون ملفاً مصوراً / Scan). يرجى استخدام ملف PDF نصي أو لصق النص يدوياً.'
    );
  }

  // Detect broken/unmappable glyph encoding (high ratio of replacement chars or Private Use Area)
  const brokenChars = (fullText.match(/[\uFFFD\uE000-\uF8FF]/g) || []).length;
  if (brokenChars / Math.max(1, fullText.length) > 0.3) {
    throw new Error(
      'طبقة النص في ملف الـ PDF غير قياسية ولا يمكن تحويلها لنص عربي سليم. يرجى نسخ النص يدوياً أو استخدام نسخة نصية أخرى من الملف.'
    );
  }

  return {
    text: fullText,
    numPages,
    characterCount: fullText.length,
    fileName: file.name,
    fileType: 'pdf',
  };
}

/**
 * Reads plain text or markdown files.
 */
export async function extractTextFromTextFile(file: File): Promise<DocumentExtractionResult> {
  const text = await file.text();
  const ext = file.name.split('.').pop()?.toLowerCase();
  const fileType: 'txt' | 'md' = ext === 'md' ? 'md' : 'txt';

  return {
    text: text.trim(),
    numPages: 1,
    characterCount: text.trim().length,
    fileName: file.name,
    fileType,
  };
}

/**
 * Unified extractor supporting .pdf, .txt, and .md files
 */
export async function extractDocumentContent(file: File): Promise<DocumentExtractionResult> {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'pdf') {
    return extractTextFromPDF(file);
  }
  return extractTextFromTextFile(file);
}
