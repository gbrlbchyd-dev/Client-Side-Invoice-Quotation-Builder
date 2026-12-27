import { describe, expect, it } from 'vitest';
import {
  buildPageSizeCss,
  buildPdfFilename,
  flattenLightDark,
  hasUnsupportedColorFunction,
  replaceUnsupportedColors,
  sanitizeStylesheetCss,
} from '../src/utils/pdfExport';

describe('buildPageSizeCss (ISO 216 & US Letter)', () => {
  it('generates A4 portrait CSS with 12mm margins', () => {
    expect(buildPageSizeCss('A4')).toBe('@page { size: A4 portrait; margin: 12mm; }');
  });

  it('generates US Letter portrait CSS with 0.5in margins', () => {
    expect(buildPageSizeCss('LETTER')).toBe('@page { size: letter portrait; margin: 0.5in; }');
  });
});

describe('buildPdfFilename', () => {
  it('builds a sanitized filename combining document number and client', () => {
    expect(
      buildPdfFilename({
        mode: 'invoice',
        documentNumber: 'INV-0042',
        client: {
          name: 'Elena Reyes',
          company: 'Harborview / Coffee?',
          email: '',
          phone: '',
          address: '',
        },
      }),
    ).toBe('INV-0042-Harborview-Coffee.pdf');
  });

  it('falls back to document number or prefix default when client is blank', () => {
    expect(
      buildPdfFilename({
        mode: 'quotation',
        documentNumber: 'QT-0007',
        client: { name: '', company: '', email: '', phone: '', address: '' },
      }),
    ).toBe('QT-0007.pdf');

    expect(
      buildPdfFilename({
        mode: 'quotation',
        documentNumber: '   ',
        client: { name: '', company: '', email: '', phone: '', address: '' },
      }),
    ).toBe('QT-0001.pdf');
  });
});

describe('modern CSS color normalization helpers', () => {
  it('detects unsupported CSS color functions accurately', () => {
    expect(hasUnsupportedColorFunction('lab(50% 20 -30)')).toBe(true);
    expect(hasUnsupportedColorFunction('lch(60% 40 240)')).toBe(true);
    expect(hasUnsupportedColorFunction('oklch(0.929 0.013 255.508)')).toBe(true);
    expect(hasUnsupportedColorFunction('oklab(0.5 0.1 -0.1 / 0.5)')).toBe(true);
    expect(hasUnsupportedColorFunction('color-mix(in srgb, red 50%, transparent)')).toBe(true);
    expect(hasUnsupportedColorFunction('color(from #0f766e xyz 1 1 1)')).toBe(true);

    expect(hasUnsupportedColorFunction('#FFFFFF')).toBe(false);
    expect(hasUnsupportedColorFunction('rgb(20, 20, 19)')).toBe(false);
    expect(hasUnsupportedColorFunction('rgba(0, 0, 0, 0.1)')).toBe(false);
    expect(hasUnsupportedColorFunction('none')).toBe(false);
  });

  it('replaces standalone, nested, and multi-token box-shadow color calls safely', () => {
    const map = new Map<string, string>([
      ['oklch(0.2 0.01 260 / 0.1)', 'rgba(15, 23, 42, 0.100)'],
      ['lab(15 0 0 / 0.1)', 'rgba(20, 20, 20, 0.100)'],
      ['color-mix(in srgb, oklch(0.6 0.2 250) 50%, transparent)', 'rgba(29, 78, 216, 0.500)'],
    ]);
    const resolver = (token: string) => map.get(token) ?? null;

    expect(
      replaceUnsupportedColors('0 10px 15px -3px oklch(0.2 0.01 260 / 0.1), 0 4px 6px -4px lab(15 0 0 / 0.1)', resolver),
    ).toBe('0 10px 15px -3px rgba(15, 23, 42, 0.100), 0 4px 6px -4px rgba(20, 20, 20, 0.100)');

    expect(
      replaceUnsupportedColors('color-mix(in srgb, oklch(0.6 0.2 250) 50%, transparent)', resolver),
    ).toBe('rgba(29, 78, 216, 0.500)');

    expect(replaceUnsupportedColors('rgb(20, 20, 19)', resolver)).toBe('rgb(20, 20, 19)');
  });

  it('preserves unresolved tokens for fallback detection and handles malformed strings safely', () => {
    const partialResolver = (token: string) =>
      token === 'lab(50% 20 -30)' ? 'rgb(120, 120, 120)' : null;

    const mixed = replaceUnsupportedColors('lab(50% 20 -30) oklch(0.99 0.3 120)', partialResolver);
    expect(mixed).toBe('rgb(120, 120, 120) oklch(0.99 0.3 120)');
    expect(hasUnsupportedColorFunction(mixed)).toBe(true);

    expect(replaceUnsupportedColors('lab(50% 20', partialResolver)).toBe('lab(50% 20');
  });

  it('flattens light-dark() tokens to their light value safely', () => {
    expect(flattenLightDark('color: light-dark(#141413, #f4f4f5);')).toBe('color: #141413;');
    expect(
      flattenLightDark('--bg: light-dark(var(--bg-light), var(--bg-dark));'),
    ).toBe('--bg: var(--bg-light);');
    expect(
      flattenLightDark('light-dark(light-dark(rgb(1, 2, 3), rgb(4, 5, 6)), rgb(7, 8, 9))'),
    ).toBe('rgb(1, 2, 3)');
    expect(flattenLightDark('light-dark(#fff')).toBe('light-dark(#fff');
  });

  it('sanitizes stylesheets by stripping relative color @supports, flattening light-dark, and resolving literals', () => {
    const css = [
      ':root { --color-slate-900: oklch(0.208 0.042 265.755); --ink: light-dark(#141413, #f4f4f5); }',
      '@supports (color: color(from red xyz x y z)) { .doc-accent-band { color: color(from var(--doc-accent) xyz 1 1 1); } }',
      '@supports (color: contrast-color(red)) { .doc-accent-band { color: contrast-color(var(--doc-accent)); } }',
      '.badge { background: color-mix(in oklab, #000 10%, transparent); border-color: color-mix(in srgb, var(--border) 50%, transparent); }',
      '.text { color: lab(10 0 0); }',
    ].join('\n');

    const map = new Map<string, string>([
      ['oklch(0.208 0.042 265.755)', 'rgb(15, 23, 42)'],
      ['color-mix(in oklab, #000 10%, transparent)', 'rgba(0, 0, 0, 0.100)'],
      ['lab(10 0 0)', 'rgb(20, 20, 20)'],
    ]);
    const sanitized = sanitizeStylesheetCss(css, (token) => map.get(token) ?? null);

    expect(sanitized).toContain('--color-slate-900: rgb(15, 23, 42);');
    expect(sanitized).toContain('--ink: #141413;');
    expect(sanitized).not.toContain('color(from');
    expect(sanitized).not.toContain('contrast-color(');
    expect(sanitized).toContain('background: rgba(0, 0, 0, 0.100);');
    // Tokens referencing var() remain intact for runtime computed-style normalization.
    expect(sanitized).toContain('color-mix(in srgb, var(--border) 50%, transparent)');
    expect(sanitized).toContain('color: rgb(20, 20, 20);');
  });
});
