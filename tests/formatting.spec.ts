import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatDateDisplay,
  getTodayIsoDate,
  sanitizeFilename,
} from '../src/utils/formatting';

describe('formatCurrency (ISO 4217)', () => {
  it('formats PHP with two fraction digits', () => {
    const out = formatCurrency(123_456, 'PHP');
    expect(out).toMatch(/1,234\.56/);
    expect(out).toMatch(/₱|PHP/);
  });

  it('formats USD with dollar sign and grouping', () => {
    expect(formatCurrency(99_900, 'USD')).toBe('$999.00');
    expect(formatCurrency(5, 'USD')).toBe('$0.05');
  });

  it('formats JPY with zero fraction digits', () => {
    const out = formatCurrency(15_000, 'JPY');
    expect(out).toMatch(/15,000/);
    expect(out).not.toMatch(/\./);
  });

  it('sanitizes negative zero and non-finite inputs', () => {
    expect(formatCurrency(-0, 'USD')).toBe('$0.00');
    expect(formatCurrency(Number.NaN, 'USD')).toBe('$0.00');
  });
});

describe('formatDateDisplay (ISO 8601 calendar-pure)', () => {
  it('formats all supported display modes without timezone shift', () => {
    expect(formatDateDisplay('2026-12-26', 'YYYY-MM-DD')).toBe('2026-12-26');
    expect(formatDateDisplay('2026-12-26', 'MMM D, YYYY')).toBe('Dec 26, 2026');
    expect(formatDateDisplay('2026-01-05', 'DD/MM/YYYY')).toBe('05/01/2026');
    expect(formatDateDisplay('2026-01-05', 'MM/DD/YYYY')).toBe('01/05/2026');
  });

  it('returns invalid strings unchanged', () => {
    expect(formatDateDisplay('2026-02-29', 'MMM D, YYYY')).toBe('2026-02-29');
    expect(formatDateDisplay('not-a-date', 'DD/MM/YYYY')).toBe('not-a-date');
  });
});

describe('getTodayIsoDate', () => {
  it('returns YYYY-MM-DD from local calendar fields', () => {
    const sample = new Date(2026, 0, 7, 23, 59, 0);
    expect(getTodayIsoDate(sample)).toBe('2026-01-07');
  });
});

describe('sanitizeFilename', () => {
  it('strips unsafe path characters and normalizes whitespace', () => {
    expect(sanitizeFilename('INV-0001 / Acme: Corp?')).toBe('INV-0001-Acme-Corp');
    expect(sanitizeFilename('   ...   ', 'invoice')).toBe('invoice');
  });
});
