import type {
  DocumentModel,
  DocumentPricingConfig,
  DocumentTotals,
  LineItem,
  LineItemCalculation,
  PaymentTermsPreset,
} from '../types/document';

/** Quantity fixed-point precision scale (4 decimal places for fractional hours/units). */
export const QTY_DECIMALS = 4;
export const QTY_SCALE = 10_000n;

/** Basis-point precision scale (1% = 100 bps, 100% = 10_000 bps). */
export const BPS_DECIMALS = 2;
export const BPS_SCALE = 10_000n;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const PLAIN_DECIMAL_RE = /^(\d+)(?:\.(\d+))?$/;

const PRESET_DAYS: Partial<Record<PaymentTermsPreset, number>> = {
  due_on_receipt: 0,
  net_7: 7,
  net_15: 15,
  net_30: 30,
  net_60: 60,
};

export interface CalculationOptions {
  /** Whether per-line discounts are included in totals (defaults to true). */
  includeLineDiscounts?: boolean;
  /** Whether shipping/handling fee is included in grand total (defaults to true). */
  includeShipping?: boolean;
}

/**
 * Deterministic commercial rounding: half-away-from-zero integer division on BigInt.
 */
export function roundDiv(numerator: bigint, denominator: bigint): bigint {
  if (denominator === 0n) return 0n;
  const isNegative = (numerator < 0n) !== (denominator < 0n);
  const absNum = numerator < 0n ? -numerator : numerator;
  const absDen = denominator < 0n ? -denominator : denominator;
  const quotient = absNum / absDen;
  const remainder = absNum % absDen;
  const rounded = remainder * 2n >= absDen ? quotient + 1n : quotient;
  return isNegative && rounded !== 0n ? -rounded : rounded;
}

function clampBigInt(value: bigint, min: bigint, max: bigint): bigint {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

function toNonNegativeBigInt(value: number | undefined): bigint {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return 0n;
  }
  return BigInt(Math.round(value));
}

function pow10BigInt(exp: number): bigint {
  return 10n ** BigInt(Math.max(0, exp));
}

/**
 * Converts a non-negative decimal string or finite number into a scaled BigInt
 * using exact string digit parsing (avoids IEEE-754 float multiplication drift).
 * Extra fractional digits beyond `decimals` are rounded half-away-from-zero.
 */
export function parseDecimalToScaledInt(raw: string | number, decimals: number): bigint {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return 0n;
    if (raw > Number.MAX_SAFE_INTEGER) {
      return BigInt(Number.MAX_SAFE_INTEGER) * pow10BigInt(decimals);
    }
    const rawStr = String(raw);
    const normalized = rawStr.includes('e') || rawStr.includes('E')
      ? raw.toFixed(Math.max(decimals + 6, 8))
      : rawStr;
    return parseDecimalToScaledInt(normalized, decimals);
  }

  if (typeof raw !== 'string') return 0n;
  const cleaned = raw.trim().replaceAll(',', '').replaceAll('_', '');
  if (cleaned === '' || cleaned.startsWith('-')) return 0n;
  const unsigned = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  const match = PLAIN_DECIMAL_RE.exec(unsigned);
  if (!match) return 0n;

  const intPart = match[1] ?? '0';
  const fracPart = match[2] ?? '';
  const scale = pow10BigInt(decimals);
  const whole = BigInt(intPart) * scale;

  if (decimals === 0) {
    const firstFracDigit = fracPart.charCodeAt(0) - 48;
    return firstFracDigit >= 5 ? whole + 1n : whole;
  }

  if (fracPart.length <= decimals) {
    const padded = fracPart.padEnd(decimals, '0');
    return whole + BigInt(padded);
  }

  const kept = fracPart.slice(0, decimals);
  const nextDigit = fracPart.charCodeAt(decimals) - 48;
  const roundedFrac = BigInt(kept) + (nextDigit >= 5 ? 1n : 0n);
  return whole + roundedFrac;
}

/**
 * Parses a major-unit currency input (e.g. "19.99" for PHP/USD, "1500" for JPY)
 * directly into integer minor units without floating-point drift.
 */
export function parseMajorToMinor(raw: string | number, minorUnitDigits: 0 | 2 | 3): number {
  const scaled = parseDecimalToScaledInt(raw, minorUnitDigits);
  return toSafeNumber(scaled);
}

/**
 * Rescales integer minor units when switching between currencies with different ISO 4217
 * minor unit digits (e.g. PHP 2dp -> JPY 0dp or JPY 0dp -> USD 2dp) using half-away-from-zero rounding.
 */
export function rescaleMinorUnits(
  minor: number,
  fromDigits: 0 | 2 | 3,
  toDigits: 0 | 2 | 3,
): number {
  const safe = toNonNegativeBigInt(minor);
  if (safe === 0n || fromDigits === toDigits) return toSafeNumber(safe);
  if (toDigits > fromDigits) {
    return toSafeNumber(safe * pow10BigInt(toDigits - fromDigits));
  }
  return toSafeNumber(roundDiv(safe, pow10BigInt(fromDigits - toDigits)));
}

/**
 * Converts integer minor units into a plain editable decimal string (no symbol/commas).
 */
export function formatMinorToPlainString(minor: number, minorUnitDigits: 0 | 2 | 3): string {
  const safe = toNonNegativeBigInt(minor);
  if (minorUnitDigits === 0) return safe.toString();
  const divisor = pow10BigInt(minorUnitDigits);
  const whole = safe / divisor;
  const frac = (safe % divisor).toString().padStart(minorUnitDigits, '0');
  return `${whole.toString()}.${frac}`;
}

/**
 * Parses a percentage input (e.g. "12.5" -> 1250 bps) clamped to [0, 10000].
 */
export function parsePercentToBps(raw: string | number): number {
  const bps = clampBigInt(parseDecimalToScaledInt(raw, BPS_DECIMALS), 0n, BPS_SCALE);
  return Number(bps);
}

/**
 * Formats basis points into a concise editable percentage string (e.g. 1200 -> "12", 1250 -> "12.5").
 */
export function formatBpsToPercentString(bps: number): string {
  const clamped = clampBigInt(toNonNegativeBigInt(bps), 0n, BPS_SCALE);
  const whole = clamped / 100n;
  const frac = (clamped % 100n).toString().padStart(2, '0').replace(/0+$/, '');
  return frac ? `${whole.toString()}.${frac}` : whole.toString();
}

/**
 * Sanitizes a line-item quantity to a non-negative number rounded to 4 decimals.
 */
export function parseQuantity(raw: string | number): number {
  const scaled = parseDecimalToScaledInt(raw, QTY_DECIMALS);
  return Number(scaled) / Number(QTY_SCALE);
}

function toSafeNumber(value: bigint): number {
  const maxSafe = BigInt(Number.MAX_SAFE_INTEGER);
  if (value > maxSafe) return Number.MAX_SAFE_INTEGER;
  if (value < -maxSafe) return -Number.MAX_SAFE_INTEGER;
  return Number(value);
}

function calculateLineItemBigInt(
  item: LineItem,
  includeLineDiscount: boolean,
): { id: string; gross: bigint; discount: bigint; net: bigint } {
  const qtyScaled = parseDecimalToScaledInt(item.quantity, QTY_DECIMALS);
  const unitPrice = toNonNegativeBigInt(item.unitPriceMinor);
  const gross = roundDiv(qtyScaled * unitPrice, QTY_SCALE);

  let discount = 0n;
  if (includeLineDiscount && item.discountType && item.discountValue !== undefined) {
    const rawDiscount = toNonNegativeBigInt(item.discountValue);
    if (item.discountType === 'percentage') {
      const bps = clampBigInt(rawDiscount, 0n, BPS_SCALE);
      discount = roundDiv(gross * bps, BPS_SCALE);
    } else {
      discount = clampBigInt(rawDiscount, 0n, gross);
    }
  }

  return {
    id: item.id,
    gross,
    discount,
    net: gross - discount,
  };
}

/**
 * Pure per-line financial calculation using integer minor-unit arithmetic.
 */
export function calculateLineItem(
  item: LineItem,
  includeLineDiscount = true,
): LineItemCalculation {
  const result = calculateLineItemBigInt(item, includeLineDiscount);
  return {
    id: result.id,
    grossMinor: toSafeNumber(result.gross),
    discountMinor: toSafeNumber(result.discount),
    netMinor: toSafeNumber(result.net),
  };
}

/**
 * Pure document totals calculation from line items and pricing configuration.
 * Uses BigInt intermediate products to prevent overflow and floating-point drift.
 */
export function calculateTotals(
  items: readonly LineItem[],
  pricing: DocumentPricingConfig,
  options?: CalculationOptions,
): DocumentTotals {
  const includeLineDiscounts = options?.includeLineDiscounts ?? true;
  const includeShipping = options?.includeShipping ?? true;

  let grossSubtotal = 0n;
  let lineDiscountTotal = 0n;
  let subtotal = 0n;
  const lineResults: LineItemCalculation[] = [];

  for (const item of items) {
    const line = calculateLineItemBigInt(item, includeLineDiscounts);
    grossSubtotal += line.gross;
    lineDiscountTotal += line.discount;
    subtotal += line.net;
    lineResults.push({
      id: line.id,
      grossMinor: toSafeNumber(line.gross),
      discountMinor: toSafeNumber(line.discount),
      netMinor: toSafeNumber(line.net),
    });
  }

  const rawGlobalDiscount = toNonNegativeBigInt(pricing.globalDiscountValue);
  const globalDiscount =
    pricing.globalDiscountType === 'percentage'
      ? roundDiv(subtotal * clampBigInt(rawGlobalDiscount, 0n, BPS_SCALE), BPS_SCALE)
      : clampBigInt(rawGlobalDiscount, 0n, subtotal);

  const discountedSubtotal = subtotal - globalDiscount;
  const taxRateBps = clampBigInt(toNonNegativeBigInt(pricing.taxRateBps), 0n, BPS_SCALE);
  const shipping = includeShipping ? toNonNegativeBigInt(pricing.shippingMinor) : 0n;

  let taxableBase: bigint;
  let tax: bigint;
  let grandTotal: bigint;

  if (pricing.taxMode === 'inclusive') {
    tax = taxRateBps === 0n
      ? 0n
      : roundDiv(discountedSubtotal * taxRateBps, BPS_SCALE + taxRateBps);
    taxableBase = discountedSubtotal - tax;
    grandTotal = discountedSubtotal + shipping;
  } else {
    taxableBase = discountedSubtotal;
    tax = taxRateBps === 0n
      ? 0n
      : roundDiv(discountedSubtotal * taxRateBps, BPS_SCALE);
    grandTotal = discountedSubtotal + tax + shipping;
  }

  return {
    lineResults,
    grossSubtotalMinor: toSafeNumber(grossSubtotal),
    lineDiscountTotalMinor: toSafeNumber(lineDiscountTotal),
    subtotalMinor: toSafeNumber(subtotal),
    globalDiscountMinor: toSafeNumber(globalDiscount),
    discountedSubtotalMinor: toSafeNumber(discountedSubtotal),
    taxableBaseMinor: toSafeNumber(taxableBase),
    taxMinor: toSafeNumber(tax),
    shippingMinor: toSafeNumber(shipping),
    grandTotalMinor: toSafeNumber(grandTotal),
  };
}

/**
 * Convenience wrapper respecting a DocumentModel's progressive disclosure flags.
 */
export function calculateDocumentTotals(
  doc: Pick<DocumentModel, 'items' | 'pricing' | 'disclosure'>,
): DocumentTotals {
  return calculateTotals(doc.items, doc.pricing, {
    includeLineDiscounts: doc.disclosure.showLineDiscounts,
    includeShipping: doc.disclosure.showShipping,
  });
}

/**
 * Strict ISO 8601 calendar date validator (YYYY-MM-DD), rejecting impossible dates.
 */
export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Adds a number of calendar days to an ISO 8601 date using pure UTC arithmetic.
 */
export function addCalendarDays(isoDate: string, days: number): string {
  if (!isValidIsoDate(isoDate)) return isoDate;
  const match = ISO_DATE_RE.exec(isoDate)!;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day + Math.trunc(days)));
  const y = dt.getUTCFullYear().toString().padStart(4, '0');
  const m = (dt.getUTCMonth() + 1).toString().padStart(2, '0');
  const d = dt.getUTCDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Calculates a Due Date or Validity Date from an ISO 8601 issue date and terms preset.
 */
export function calculateDueDate(issueDate: string, preset: PaymentTermsPreset): string {
  const offsetDays = PRESET_DAYS[preset];
  if (offsetDays === undefined) return issueDate;
  return addCalendarDays(issueDate, offsetDays);
}

/**
 * Formats a sequential Invoice or Quotation identifier (e.g. "INV-0001", "QT-0042").
 */
export function formatSequentialNumber(
  prefix: 'INV-' | 'QT-',
  sequence: number,
  padWidth = 4,
): string {
  const safeSeq = Number.isFinite(sequence) && sequence >= 1 ? Math.trunc(sequence) : 1;
  return `${prefix}${String(safeSeq).padStart(padWidth, '0')}`;
}
