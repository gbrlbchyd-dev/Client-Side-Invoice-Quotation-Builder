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
  'border-inline-start-color',
  'border-inline-end-color',
  'border-block-start-color',
  'border-block-end-color',
  'outline-color',
  'text-decoration-color',
  'text-emphasis-color',
  'column-rule-color',
  'caret-color',
  'accent-color',
  '-webkit-text-stroke-color',
  '-webkit-text-fill-color',
  'fill',
  'stroke',
  'stop-color',
  'flood-color',
  'lighting-color',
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

const LIGHT_DARK_START_RE = /\blight-dark\(/gi;
const SUPPORTS_AT_RULE_RE = /@supports\b/gi;
const UNSUPPORTED_SUPPORTS_PRELUDE_RE = /\b(?:color\(\s*from|contrast-color\s*\()/i;

function isStyleableElement(node: unknown): node is HTMLElement | SVGElement {
  return (
    typeof node === 'object' &&
    node !== null &&
    (node as { nodeType?: unknown }).nodeType === 1 &&
    'style' in node &&
    typeof (node as { style?: { setProperty?: unknown } }).style?.setProperty === 'function'
  );
}

/**
 * Pure helper replacing balanced `light-dark(lightExpr, darkExpr)` calls with `lightExpr`
 * so cloned documents always evaluate to crisp light-mode colors.
 */
export function flattenLightDark(value: string): string {
  LIGHT_DARK_START_RE.lastIndex = 0;
  if (!LIGHT_DARK_START_RE.test(value)) return value;

  let out = '';
  let cursor = 0;

  while (cursor < value.length) {
    LIGHT_DARK_START_RE.lastIndex = cursor;
    const match = LIGHT_DARK_START_RE.exec(value);
    if (!match) {
      out += value.slice(cursor);
      break;
    }

    const start = match.index;
    const openParenIdx = start + match[0].length - 1;
    let depth = 1;
    let commaIdx = -1;
    let end = openParenIdx + 1;

    while (end < value.length && depth > 0) {
      const ch = value[end];
      if (ch === '(') depth += 1;
      else if (ch === ')') depth -= 1;
      else if (ch === ',' && depth === 1 && commaIdx === -1) commaIdx = end;
      end += 1;
    }

    if (depth !== 0 || commaIdx === -1) {
      out += value.slice(cursor);
      break;
    }

    const lightExpr = value.slice(openParenIdx + 1, commaIdx).trim();
    out += value.slice(cursor, start) + flattenLightDark(lightExpr);
    cursor = end;
  }

  return out;
}

function stripUnsupportedSupportsBlocks(cssText: string): string {
  SUPPORTS_AT_RULE_RE.lastIndex = 0;
  if (!SUPPORTS_AT_RULE_RE.test(cssText)) return cssText;

  let out = '';
  let cursor = 0;

  while (cursor < cssText.length) {
    SUPPORTS_AT_RULE_RE.lastIndex = cursor;
    const match = SUPPORTS_AT_RULE_RE.exec(cssText);
    if (!match) {
      out += cssText.slice(cursor);
      break;
    }

    const start = match.index;
    const openBraceIdx = cssText.indexOf('{', start + match[0].length);
    if (openBraceIdx === -1) {
      out += cssText.slice(cursor);
      break;
    }

    const prelude = cssText.slice(start + match[0].length, openBraceIdx);
    if (!UNSUPPORTED_SUPPORTS_PRELUDE_RE.test(prelude)) {
      out += cssText.slice(cursor, openBraceIdx + 1);
      cursor = openBraceIdx + 1;
      continue;
    }

    let depth = 1;
    let end = openBraceIdx + 1;
    while (end < cssText.length && depth > 0) {
      const ch = cssText[end];
      if (ch === '{') depth += 1;
      else if (ch === '}') depth -= 1;
      end += 1;
    }

    if (depth !== 0) {
      out += cssText.slice(cursor);
      break;
    }

    out += cssText.slice(cursor, start);
    cursor = end;
  }

  return out;
}

/**
 * Pure helper sanitizing stylesheet CSS text before html2canvas reads rules in the cloned iframe:
 * - Strips `@supports` blocks referencing relative `color(from ...)` or `contrast-color(...)`
 * - Flattens `light-dark(...)` to the light branch
 * - Converts modern color literals (`oklch`, `oklab`, `lab`, `lch`, `color-mix`, `color`) that do
 *   not reference `var(...)` into rgb()/rgba() strings via the supplied resolver.
 */
export function sanitizeStylesheetCss(
  cssText: string,
  resolver: (token: string) => string | null,
): string {
  const withoutRelativeSupports = stripUnsupportedSupportsBlocks(cssText);
  const flattened = flattenLightDark(withoutRelativeSupports);
  return replaceUnsupportedColors(flattened, (token) => {
    if (/\bvar\s*\(/i.test(token)) return null;
    return resolver(token);
  });
}

function sanitizeClonedStylesheets(
  clonedDoc: Document,
  resolveColor: (token: string) => string | null,
): void {
  // Rewrite inline <style> blocks inside the cloned iframe.
  for (const styleEl of clonedDoc.querySelectorAll('style')) {
    const raw = styleEl.textContent ?? '';
    if (!raw) continue;
    const sanitized = sanitizeStylesheetCss(raw, resolveColor);
    if (sanitized !== raw) {
      styleEl.textContent = sanitized;
    }
  }

  // Replace same-origin <link rel="stylesheet"> tags (e.g. Vite CSS bundle) with sanitized <style>
  // blocks while leaving cross-origin font stylesheets untouched.
  const hostSheets = typeof document !== 'undefined' ? Array.from(document.styleSheets) : [];
  const sheetByHref = new Map<string, CSSStyleSheet>();
  for (const sheet of hostSheets) {
    if (sheet.href) {
      sheetByHref.set(sheet.href, sheet);
    }
  }

  for (const linkEl of Array.from(clonedDoc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'))) {
    const href = linkEl.href;
    if (!href) continue;
    const matchingSheet = sheetByHref.get(href);
    if (!matchingSheet) continue;

    let cssText = '';
    try {
      cssText = Array.from(matchingSheet.cssRules, (rule) => rule.cssText).join('\n');
    } catch {
      // Cross-origin stylesheet (e.g. Google Fonts) cannot be read; leave untouched.
      continue;
    }

    if (!cssText) continue;
    const sanitized = sanitizeStylesheetCss(cssText, resolveColor);
    const replacement = clonedDoc.createElement('style');
    if (linkEl.media) replacement.media = linkEl.media;
    replacement.textContent = sanitized;
    linkEl.replaceWith(replacement);
  }
}

/**
 * Runs inside html2canvas's `onclone` callback to sanitize cloned stylesheets, replace modern CSS
 * color functions (`lab`, `lch`, `oklch`, `oklab`, `color-mix`, `color`, `light-dark`) with
 * rgb()/rgba(), and enforce explicit light paper defaults so dark-mode workspace colors never leak
 * into exported PDFs.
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
  sheetEl.style.setProperty('overflow', 'visible', 'important');

  const resolveColor = createCanvasColorResolver(clonedDoc);
  sanitizeClonedStylesheets(clonedDoc, resolveColor);

  const visited = new Set<Element>();
  const queue: Array<HTMLElement | SVGElement> = [];

  const enqueue = (node: Element | null): void => {
    if (!node || visited.has(node)) return;
    if (isStyleableElement(node)) {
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

function unwrapHtml2PdfFactory(mod: unknown): Html2PdfFactory | null {
  if (typeof mod === 'function') return mod as Html2PdfFactory;
  if (typeof mod === 'object' && mod !== null) {
    const def = (mod as { default?: unknown }).default;
    if (typeof def === 'function') return def as Html2PdfFactory;
    if (typeof def === 'object' && def !== null) {
      const nested = (def as { default?: unknown }).default;
      if (typeof nested === 'function') return nested as Html2PdfFactory;
    }
  }
  return null;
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

  try {
    element.setAttribute(CAPTURE_ROOT_ATTR, 'true');
    const mod = await import('html2pdf.js');
    const resolved = unwrapHtml2PdfFactory(mod);
    if (!resolved) {
      throw new Error('PDF generator module did not expose a callable factory.');
    }

    const isLetter = doc.paperSize === 'LETTER';
    const captureWidth = Math.max(element.scrollWidth, isLetter ? 816 : 794);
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
          scrollX: 0,
          scrollY: 0,
          windowWidth: captureWidth,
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
    console.error('[LedgerCraft PDF]', err);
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
