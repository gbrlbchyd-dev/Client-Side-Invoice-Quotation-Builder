import type { CurrencyCode, CurrencyConfig } from '../types/currency';

/**
 * Default ISO 4217 currency for first-visit sample documents.
 */
export const DEFAULT_CURRENCY_CODE: CurrencyCode = 'PHP';

/**
 * ISO 4217 currency metadata registry.
 * Fraction digits follow official ISO 4217 minor unit rules (0 for JPY, 2 for standard currencies).
 */
export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  PHP: {
    code: 'PHP',
    name: 'Philippine Peso',
    symbol: '₱',
    locale: 'en-PH',
    minorUnitDigits: 2,
  },
  USD: {
    code: 'USD',
    name: 'US Dollar',
    symbol: '$',
    locale: 'en-US',
    minorUnitDigits: 2,
  },
  EUR: {
    code: 'EUR',
    name: 'Euro',
    symbol: '€',
    locale: 'en-IE',
    minorUnitDigits: 2,
  },
  GBP: {
    code: 'GBP',
    name: 'British Pound',
    symbol: '£',
    locale: 'en-GB',
    minorUnitDigits: 2,
  },
  SGD: {
    code: 'SGD',
    name: 'Singapore Dollar',
    symbol: 'S$',
    locale: 'en-SG',
    minorUnitDigits: 2,
  },
  JPY: {
    code: 'JPY',
    name: 'Japanese Yen',
    symbol: '¥',
    locale: 'ja-JP',
    minorUnitDigits: 0,
  },
  AUD: {
    code: 'AUD',
    name: 'Australian Dollar',
    symbol: 'A$',
    locale: 'en-AU',
    minorUnitDigits: 2,
  },
  CAD: {
    code: 'CAD',
    name: 'Canadian Dollar',
    symbol: 'CA$',
    locale: 'en-CA',
    minorUnitDigits: 2,
  },
  HKD: {
    code: 'HKD',
    name: 'Hong Kong Dollar',
    symbol: 'HK$',
    locale: 'en-HK',
    minorUnitDigits: 2,
  },
  INR: {
    code: 'INR',
    name: 'Indian Rupee',
    symbol: '₹',
    locale: 'en-IN',
    minorUnitDigits: 2,
  },
};

export const CURRENCY_LIST: readonly CurrencyConfig[] = Object.values(CURRENCIES);

/**
 * Type guard verifying whether a value is a supported ISO 4217 CurrencyCode.
 */
export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && Object.hasOwn(CURRENCIES, value);
}

/**
 * Safe currency metadata lookup falling back to DEFAULT_CURRENCY_CODE.
 */
export function getCurrencyConfig(code: CurrencyCode): CurrencyConfig {
  return CURRENCIES[code] ?? CURRENCIES[DEFAULT_CURRENCY_CODE];
}
