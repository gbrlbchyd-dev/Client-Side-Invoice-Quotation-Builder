import { getCurrencyConfig } from '../constants/currencies';
import type { CurrencyCode, DateDisplayFormat } from '../types/currency';
import { isValidIsoDate } from './calculations';

const formatterCache = new Map<string, Intl.NumberFormat>();

const MONTH_NAMES_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function getNumberFormatter(
  locale: string,
  code: CurrencyCode,
  minorUnitDigits: 0 | 2 | 3,
): Intl.NumberFormat {
  const key = `${locale}|${code}|${minorUnitDigits}`;
  const cached = formatterCache.get(key);
  if (cached) return cached;

  const formatter = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: code,
    minimumFractionDigits: minorUnitDigits,
    maximumFractionDigits: minorUnitDigits,
  });
  formatterCache.set(key, formatter);
  return formatter;
}

/**
 * Formats integer minor units according to ISO 4217 metadata via cached Intl.NumberFormat.
 */
export function formatCurrency(minorUnits: number, currencyCode: CurrencyCode): string {
  const config = getCurrencyConfig(currencyCode);
  const safeMinor = Number.isFinite(minorUnits) ? Math.round(minorUnits) : 0;
  const normalizedZero = Object.is(safeMinor, -0) ? 0 : safeMinor;
  const majorValue = normalizedZero / 10 ** config.minorUnitDigits;
  return getNumberFormatter(config.locale, config.code, config.minorUnitDigits).format(majorValue);
}

/**
 * Formats an ISO 8601 calendar date (YYYY-MM-DD) for printed display without timezone shifts.
 */
export function formatDateDisplay(isoDate: string, format: DateDisplayFormat): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  if (format === 'YYYY-MM-DD') return isoDate;

  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const year = yearStr ?? '';
  const month = Number(monthStr);
  const day = Number(dayStr);
  const paddedMonth = String(month).padStart(2, '0');
  const paddedDay = String(day).padStart(2, '0');

  switch (format) {
    case 'MMM D, YYYY': {
      const monthName = MONTH_NAMES_SHORT[month - 1] ?? paddedMonth;
      return `${monthName} ${day}, ${year}`;
    }
    case 'DD/MM/YYYY':
      return `${paddedDay}/${paddedMonth}/${year}`;
    case 'MM/DD/YYYY':
      return `${paddedMonth}/${paddedDay}/${year}`;
  }
}

/**
 * Formats the current local date as canonical ISO 8601 YYYY-MM-DD.
 */
export function getTodayIsoDate(now: Date = new Date()): string {
  const y = now.getFullYear().toString().padStart(4, '0');
  const m = (now.getMonth() + 1).toString().padStart(2, '0');
  const d = now.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Sanitizes a user-derived label into a safe download filename stem (PDF/JSON exports).
 */
export function sanitizeFilename(raw: string, fallback = 'document'): string {
  const cleaned = raw
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 80);
  return cleaned || fallback;
}
