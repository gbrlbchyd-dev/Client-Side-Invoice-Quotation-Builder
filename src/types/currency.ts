/**
 * ISO 4217 three-letter currency codes supported out of the box.
 */
export type CurrencyCode =
  | 'PHP'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'SGD'
  | 'JPY'
  | 'AUD'
  | 'CAD'
  | 'HKD'
  | 'INR';

/**
 * Formatting metadata for an ISO 4217 currency.
 */
export interface CurrencyConfig {
  /** ISO 4217 three-letter currency code (e.g. "PHP", "USD", "JPY") */
  readonly code: CurrencyCode;
  /** Human-readable currency name */
  readonly name: string;
  /** Display symbol fallback */
  readonly symbol: string;
  /** Default BCP 47 locale passed to Intl.NumberFormat */
  readonly locale: string;
  /** Number of decimal fraction digits per ISO 4217 (0 for JPY, 2 for most) */
  readonly minorUnitDigits: 0 | 2 | 3;
}

/**
 * Display preference for calendar dates stored internally as ISO 8601 (YYYY-MM-DD).
 */
export type DateDisplayFormat =
  | 'YYYY-MM-DD'
  | 'MMM D, YYYY'
  | 'DD/MM/YYYY'
  | 'MM/DD/YYYY';
