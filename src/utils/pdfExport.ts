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

const CAPTURE_ROOT_ATTR = 'data-pdf-capture-root';
const UNSUPPORTED_COLOR_START_RE = /\b(?:oklab|oklch|lab|lch|color-mix|color)\(/gi;

const COLOR_PROPERTIES: readonly string[] = [
  'color',
  'background-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'text-decoration-color',
  'column-rule-color',
  'caret-color',
  'accent-color',
  '-webkit-text-stroke-color',
  '-webkit-text-fill-color',
  'fill',
  'stroke',
  'box-shadow',
  'text-shadow',
  'background-image',
];

/**
 * Pure helper detecting modern CSS color functions unsupported by html2canvas 1.x.
 */
export function hasUnsupportedColorFunction(value: string): boolean {
  if (!value) return false;
  UNSUPPORTED_COLOR_START_RE.lastIndex = 0;
  return UNSUPPORTED_COLOR_START_RE.test(value);
}

/**
 * Pure helper replacing balanced modern CSS color calls (including nested expressions
 * like `color-mix(in srgb, oklch(...) 50%, transparent)`) via a caller-supplied resolver.
 */
export function replaceUnsupportedColors(
  value: string,
  resolver: (token: string) => string | null,
): string {
  if (!hasUnsupportedColorFunction(value)) return value;

  let out = '';
  let cursor = 0;

  while (cursor < value.length) {
    UNSUPPORTED_COLOR_START_RE.lastIndex = cursor;
    const match = UNSUPPORTED_COLOR_START_RE.exec(value);
    if (!match) {
      out += value.slice(cursor);
      break;
    }

    const start = match.index;
    const openParenIdx = start + match[0].length - 1;
    let depth = 1;
    let end = openParenIdx + 1;

    while (end < value.length && depth > 0) {
      const ch = value[end];
      if (ch === '(') depth += 1;
      else if (ch === ')') depth -= 1;
      end += 1;
    }

    if (depth !== 0) {
      out += value.slice(cursor);
      break;
    }

    const token = value.slice(start, end);
    const resolved = resolver(token);
    out += value.slice(cursor, start) + (resolved ?? token);
    cursor = end;
  }

  return out;
}

function createCanvasColorResolver(doc: Document): (token: string) => string | null {
  const hostDoc = typeof document !== 'undefined' ? document : doc;
  const canvas = hostDoc.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const cache = new Map<string, string | null>();

  if (!ctx) return () => null;

  const isAcceptedColor = (token: string): boolean => {
    ctx.fillStyle = '#010203';
    ctx.fillStyle = token;
    const first = String(ctx.fillStyle);
    ctx.fillStyle = '#fefdfc';
    ctx.fillStyle = token;
    const second = String(ctx.fillStyle);
    return first === second;
  };

  return (token: string): string | null => {
    if (cache.has(token)) return cache.get(token) ?? null;

    let normalized: string | null = null;
    try {
      if (isAcceptedColor(token)) {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = token;
        ctx.fillRect(0, 0, 1, 1);
        const data = ctx.getImageData(0, 0, 1, 1).data;
        const r = data[0] ?? 0;
        const g = data[1] ?? 0;
        const b = data[2] ?? 0;
        const a = data[3] ?? 255;
        if (a === 0) {
          normalized = 'rgba(0, 0, 0, 0)';
        } else if (a === 255) {
          normalized = `rgb(${r}, ${g}, ${b})`;
        } else {
          normalized = `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
        }
      }
    } catch {
      normalized = null;
    }

    cache.set(token, normalized);
    return normalized;
  };
}

function normalizeElementStyles(
  el: HTMLElement | SVGElement,
  view: Window,
  resolveColor: (token: string) => string | null,
): void {
  const computed = view.getComputedStyle(el);
  const pendingWrites: Array<readonly [string, string]> = [];

  for (const prop of COLOR_PROPERTIES) {
    const raw = computed.getPropertyValue(prop);
    if (!raw || !hasUnsupportedColorFunction(raw)) continue;
    const normalized = replaceUnsupportedColors(raw, resolveColor);
    if (normalized !== raw && !hasUnsupportedColorFunction(normalized)) {
      pendingWrites.push([prop, normalized]);
    } else if (prop === 'box-shadow' || prop === 'text-shadow' || prop === 'background-image') {
      pendingWrites.push([prop, 'none']);
    } else if (prop === 'color' || prop === '-webkit-text-fill-color' || prop === 'caret-color') {
      pendingWrites.push([prop, '#141413']);
    } else {
      pendingWrites.push([prop, 'rgba(0, 0, 0, 0)']);
    }
  }

  for (const [prop, value] of pendingWrites) {
    el.style.setProperty(prop, value, 'important');
  }
}

/**
 * Runs inside html2canvas's `onclone` callback to replace modern CSS color functions
 * (`lab`, `lch`, `oklch`, `oklab`, `color-mix`, `color`) with rgb()/rgba() and enforce
 * explicit light paper defaults so dark-mode workspace colors never leak into exported PDFs.
 */
export function normalizeClonedColorsForPdf(
  clonedDoc: Document,
  targetElement?: HTMLElement,
): void {
  const view = clonedDoc.defaultView ?? (typeof window !== 'undefined' ? window : null);
  if (!view) return;

  const rootHtml = clonedDoc.documentElement;
  const body = clonedDoc.body;
  rootHtml.dataset.theme = 'light';
  rootHtml.style.setProperty('color-scheme', 'light', 'important');
  rootHtml.style.setProperty('background-color', '#FFFFFF', 'important');
  rootHtml.style.setProperty('color', '#141413', 'important');
  if (body) {
    body.style.setProperty('color-scheme', 'light', 'important');
    body.style.setProperty('background-color', '#FFFFFF', 'important');
    body.style.setProperty('color', '#141413', 'important');
  }

  const markedSheet = clonedDoc.querySelector<HTMLElement>(`[${CAPTURE_ROOT_ATTR}="true"]`);
  const captureRoot = targetElement ?? markedSheet ?? body;

  if (!captureRoot) return;

  const sheetEl = markedSheet ?? captureRoot;
  sheetEl.style.setProperty('background-color', '#FFFFFF', 'important');
  sheetEl.style.setProperty('color', '#141413', 'important');
  sheetEl.style.setProperty('box-shadow', 'none', 'important');
  sheetEl.style.setProperty('border', 'none', 'important');
  sheetEl.style.setProperty('border-radius', '0', 'important');

  const resolveColor = createCanvasColorResolver(clonedDoc);
  const visited = new Set<Element>();
  const queue: Array<HTMLElement | SVGElement> = [];

  const enqueue = (node: Element | null): void => {
    if (!node || visited.has(node)) return;
    if (node instanceof view.HTMLElement || node instanceof view.SVGElement) {
      visited.add(node);
      queue.push(node);
    }
  };

  let ancestor: Element | null = captureRoot;
  while (ancestor) {
    enqueue(ancestor);
    ancestor = ancestor.parentElement;
  }

  for (const desc of captureRoot.querySelectorAll('*')) {
    enqueue(desc);
  }

  for (const el of queue) {
    normalizeElementStyles(el, view, resolveColor);
  }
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
  const hadMarker = element.hasAttribute(CAPTURE_ROOT_ATTR);
  element.setAttribute(CAPTURE_ROOT_ATTR, 'true');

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
          onclone: (clonedDoc, clonedEl) => {
            normalizeClonedColorsForPdf(clonedDoc, clonedEl);
          },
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
  } finally {
    if (!hadMarker) {
      element.removeAttribute(CAPTURE_ROOT_ATTR);
    }
  }
}
