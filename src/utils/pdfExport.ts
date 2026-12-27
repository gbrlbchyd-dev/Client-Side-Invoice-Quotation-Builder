import type { Html2PdfFactory } from 'html2pdf.js';
import type { DocumentModel, PaperSize } from '../types/document';
import { sanitizeFilename } from './formatting';

const DYNAMIC_PAGE_STYLE_ID = 'dynamic-page-size';

export interface PdfDownloadResult {
  ok: boolean;
  filename?: string;
  error?: string;
}

/**
 * Pure helper generating the `@page` CSS rule matching ISO 216 A4 or US Letter geometry.
 */
export function buildPageSizeCss(paperSize: PaperSize): string {
  if (paperSize === 'LETTER') {
    return '@page { size: letter portrait; margin: 0.5in; }';
  }
  return '@page { size: A4 portrait; margin: 12mm; }';
}

/**
 * Pure helper generating a safe, descriptive PDF filename from document metadata.
 */
export function buildPdfFilename(
  doc: Pick<DocumentModel, 'documentNumber' | 'client' | 'mode'>,
): string {
  const numberPart = doc.documentNumber.trim() || (doc.mode === 'invoice' ? 'INV-0001' : 'QT-0001');
  const clientPart = (doc.client.company || doc.client.name).trim();
  const raw = clientPart ? `${numberPart}-${clientPart}` : numberPart;
  return `${sanitizeFilename(raw, numberPart)}.pdf`;
}

/**
 * Injects or updates the dynamic `@page` size rule immediately prior to printing.
 */
export function syncPageSizeStyle(paperSize: PaperSize): void {
  if (typeof document === 'undefined') return;
  let styleEl = document.getElementById(DYNAMIC_PAGE_STYLE_ID) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = DYNAMIC_PAGE_STYLE_ID;
    styleEl.media = 'print';
    document.head.append(styleEl);
  }
  styleEl.textContent = buildPageSizeCss(paperSize);
}

/**
 * Triggers native browser printing (`@media print` vector PDF output).
 * Temporarily sets `document.title` so "Save as PDF" suggests a clean filename.
 */
export function printDocument(
  doc: Pick<DocumentModel, 'documentNumber' | 'client' | 'mode' | 'paperSize'>,
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  syncPageSizeStyle(doc.paperSize);

  const originalTitle = document.title;
  const pdfStem = buildPdfFilename(doc).replace(/\.pdf$/i, '');
  document.title = pdfStem;

  let restored = false;
  const restore = (): void => {
    if (restored) return;
    restored = true;
    document.title = originalTitle;
    window.removeEventListener('afterprint', restore);
  };

  window.addEventListener('afterprint', restore);
  window.print();
  // Fallback restoration for browsers that skip `afterprint`.
  window.setTimeout(restore, 10_000);
}

/**
 * Optional one-click PDF file download using lazy-loaded `html2pdf.js`.
 * Note: Native Print produces sharper vector text; this fallback renders via canvas.
 */
export async function downloadDocumentPdf(
  element: HTMLElement,
  doc: Pick<DocumentModel, 'documentNumber' | 'client' | 'mode' | 'paperSize'>,
): Promise<PdfDownloadResult> {
  const filename = buildPdfFilename(doc);
  try {
    const mod = await import('html2pdf.js');
    const resolved = (mod.default ?? mod) as Html2PdfFactory;
    if (typeof resolved !== 'function') {
      throw new Error('PDF generator module did not expose a callable factory.');
    }

    const isLetter = doc.paperSize === 'LETTER';
    await resolved()
      .set({
        margin: isLetter ? [0.4, 0.4, 0.4, 0.4] : [10, 10, 10, 10],
        filename,
        image: { type: 'jpeg', quality: 0.96 },
        html2canvas: {
          scale: 2,
          useCORS: false,
          allowTaint: false,
          backgroundColor: '#ffffff',
          logging: false,
        },
        jsPDF: {
          unit: isLetter ? 'in' : 'mm',
          format: isLetter ? 'letter' : 'a4',
          orientation: 'portrait',
        },
        pagebreak: {
          mode: ['css', 'legacy'],
          avoid: ['.print-avoid-break', '.totals-keep-together', 'tr'],
        },
      })
      .from(element)
      .save(filename);

    return { ok: true, filename };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `${err.message} — use Print → Save as PDF for crisp vector output.`
          : 'Direct PDF download unavailable. Use Print → Save as PDF for crisp vector output.',
    };
  }
}
