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

/**
 * Extracts raw text cleanly from a client-side PDF file across all pages.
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

    let lastY: number | null = null;
    let pageString = '';

    for (const item of content.items) {
      if ('str' in item) {
        const str = item.str;
        if (!str) continue;

        // Add newline if vertical position shifted significantly
        if (lastY !== null && Math.abs(item.transform[5] - lastY) > 8) {
          pageString += '\n';
        } else if (pageString.length > 0 && !pageString.endsWith(' ') && !pageString.endsWith('\n')) {
          pageString += ' ';
        }

        pageString += str;
        lastY = item.transform[5];

        if (item.hasEOL) {
          pageString += '\n';
        }
      }
    }

    const trimmed = pageString.trim();
    if (trimmed) {
      pageTexts.push(`--- [صفحة ${pageNum}] ---\n${trimmed}`);
    }
  }

  const fullText = pageTexts.join('\n\n');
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
