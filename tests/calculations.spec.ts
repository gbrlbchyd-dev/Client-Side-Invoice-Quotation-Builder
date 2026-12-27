import { describe, expect, it } from 'vitest';
import type { DocumentPricingConfig, LineItem } from '../src/types/document';
import {
  addCalendarDays,
  calculateDocumentTotals,
  calculateDueDate,
  calculateLineItem,
  calculateTotals,
  formatBpsToPercentString,
  formatMinorToPlainString,
  formatSequentialNumber,
  isValidIsoDate,
  parseDecimalToScaledInt,
  parseMajorToMinor,
  parsePercentToBps,
  parseQuantity,
  rescaleMinorUnits,
  roundDiv,
} from '../src/utils/calculations';

const basePricing: DocumentPricingConfig = {
  taxRateBps: 0,
  taxLabel: 'VAT',
  taxMode: 'exclusive',
  globalDiscountType: 'percentage',
  globalDiscountValue: 0,
  shippingMinor: 0,
  shippingLabel: 'Shipping',
};

describe('roundDiv (half-away-from-zero)', () => {
  it('rounds .5 upward for positive numbers', () => {
    expect(roundDiv(5n, 2n)).toBe(3n);
    expect(roundDiv(1n, 2n)).toBe(1n);
    expect(roundDiv(3n, 2n)).toBe(2n);
  });

  it('rounds .5 away from zero for negative numbers', () => {
    expect(roundDiv(-5n, 2n)).toBe(-3n);
    expect(roundDiv(-1n, 2n)).toBe(-1n);
  });

  it('rounds values below .5 toward zero', () => {
    expect(roundDiv(4n, 10n)).toBe(0n);
    expect(roundDiv(14n, 10n)).toBe(1n);
    expect(roundDiv(-14n, 10n)).toBe(-1n);
  });

  it('returns 0n on zero denominator', () => {
    expect(roundDiv(100n, 0n)).toBe(0n);
  });
});

describe('decimal, currency, and percentage parsing', () => {
  it('parses major currency strings without IEEE-754 float drift', () => {
    expect(parseMajorToMinor('19.99', 2)).toBe(1999);
    expect(parseMajorToMinor('0.10', 2) + parseMajorToMinor('0.20', 2)).toBe(30);
    expect(parseMajorToMinor('1,234.56', 2)).toBe(123456);
    expect(parseMajorToMinor('19.995', 2)).toBe(2000);
    expect(parseMajorToMinor(19.99, 2)).toBe(1999);
    expect(parseMajorToMinor('1500.6', 0)).toBe(1501);
    expect(parseMajorToMinor('1.2345', 3)).toBe(1235);
  });

  it('clamps negative, blank, and malformed inputs to zero', () => {
    expect(parseMajorToMinor('-50.00', 2)).toBe(0);
    expect(parseMajorToMinor('', 2)).toBe(0);
    expect(parseMajorToMinor('abc', 2)).toBe(0);
    expect(parseMajorToMinor(Number.NaN, 2)).toBe(0);
    expect(parseMajorToMinor(Number.POSITIVE_INFINITY, 2)).toBe(0);
  });

  it('parses tiny scientific-notation numbers safely', () => {
    expect(parseDecimalToScaledInt(1e-7, 4)).toBe(0n);
    expect(parseDecimalToScaledInt('1.5', 4)).toBe(15_000n);
  });

  it('converts minor units back to editable decimal strings', () => {
    expect(formatMinorToPlainString(1999, 2)).toBe('19.99');
    expect(formatMinorToPlainString(5, 2)).toBe('0.05');
    expect(formatMinorToPlainString(1500, 0)).toBe('1500');
    expect(formatMinorToPlainString(1234, 3)).toBe('1.234');
    expect(formatMinorToPlainString(-10, 2)).toBe('0.00');
  });

  it('parses and formats basis points accurately', () => {
    expect(parsePercentToBps('12')).toBe(1200);
    expect(parsePercentToBps('12.5')).toBe(1250);
    expect(parsePercentToBps('8.25')).toBe(825);
    expect(parsePercentToBps('150')).toBe(10_000);
    expect(parsePercentToBps('-5')).toBe(0);

    expect(formatBpsToPercentString(1200)).toBe('12');
    expect(formatBpsToPercentString(1250)).toBe('12.5');
    expect(formatBpsToPercentString(825)).toBe('8.25');
    expect(formatBpsToPercentString(0)).toBe('0');
  });

  it('sanitizes quantities up to 4 fractional digits', () => {
    expect(parseQuantity('2.5')).toBe(2.5);
    expect(parseQuantity('1.23456')).toBe(1.2346);
    expect(parseQuantity('-3')).toBe(0);
  });
});

describe('rescaleMinorUnits', () => {
  it('rescales between 2-decimal, 0-decimal, and 3-decimal ISO 4217 currencies', () => {
    expect(rescaleMinorUnits(15_050, 2, 0)).toBe(151); // 150.50 -> 151 (half-away-from-zero)
    expect(rescaleMinorUnits(15_049, 2, 0)).toBe(150);
    expect(rescaleMinorUnits(150, 0, 2)).toBe(15_000);
    expect(rescaleMinorUnits(1_250, 2, 3)).toBe(12_500);
    expect(rescaleMinorUnits(1_235, 3, 2)).toBe(124);
    expect(rescaleMinorUnits(5_000, 2, 2)).toBe(5_000);
    expect(rescaleMinorUnits(-100, 2, 0)).toBe(0);
  });
});

describe('calculateLineItem', () => {
  it('handles fractional hours and exact multiplication', () => {
    const item: LineItem = {
      id: 'l1',
      description: 'Frontend Engineering',
      quantity: 2.5,
      unitPriceMinor: 12_500, // 125.00
    };
    expect(calculateLineItem(item)).toEqual({
      id: 'l1',
      grossMinor: 31_250,
      discountMinor: 0,
      netMinor: 31_250,
    });
  });

  it('applies percentage per-line discounts in basis points', () => {
    const item: LineItem = {
      id: 'l2',
      description: 'UI Design',
      quantity: 1,
      unitPriceMinor: 100_000, // 1,000.00
      discountType: 'percentage',
      discountValue: 1250, // 12.5%
    };
    expect(calculateLineItem(item)).toEqual({
      id: 'l2',
      grossMinor: 100_000,
      discountMinor: 12_500,
      netMinor: 87_500,
    });
  });

  it('clamps fixed per-line discount to line gross so net never goes negative', () => {
    const item: LineItem = {
      id: 'l3',
      description: 'Logo Refinement',
      quantity: 1,
      unitPriceMinor: 5_000,
      discountType: 'fixed',
      discountValue: 9_999,
    };
    expect(calculateLineItem(item)).toEqual({
      id: 'l3',
      grossMinor: 5_000,
      discountMinor: 5_000,
      netMinor: 0,
    });
  });

  it('skips per-line discounts when includeLineDiscount is false', () => {
    const item: LineItem = {
      id: 'l4',
      description: 'Discovery Workshop',
      quantity: 1,
      unitPriceMinor: 10_000,
      discountType: 'percentage',
      discountValue: 1000,
    };
    expect(calculateLineItem(item, false)).toEqual({
      id: 'l4',
      grossMinor: 10_000,
      discountMinor: 0,
      netMinor: 10_000,
    });
  });
});

describe('calculateTotals', () => {
  it('avoids 0.10 + 0.20 floating-point drift', () => {
    const items: LineItem[] = [
      { id: '1', description: 'A', quantity: 1, unitPriceMinor: 10 },
      { id: '2', description: 'B', quantity: 1, unitPriceMinor: 20 },
    ];
    const totals = calculateTotals(items, basePricing);
    expect(totals.subtotalMinor).toBe(30);
    expect(totals.grandTotalMinor).toBe(30);
  });

  it('computes tax-exclusive totals with per-line discount, global discount, 12% VAT, and shipping', () => {
    const items: LineItem[] = [
      {
        id: '1',
        description: 'Design Sprint',
        quantity: 2,
        unitPriceMinor: 50_000, // gross 100,000 (1,000.00)
        discountType: 'percentage',
        discountValue: 1000, // 10% -> discount 10,000, net 90,000
      },
      {
        id: '2',
        description: 'QA Audit',
        quantity: 1,
        unitPriceMinor: 15_000, // gross 15,000
        discountType: 'fixed',
        discountValue: 5_000, // net 10,000
      },
    ];
    const pricing: DocumentPricingConfig = {
      taxRateBps: 1200, // 12% PH VAT
      taxLabel: 'VAT',
      taxMode: 'exclusive',
      globalDiscountType: 'fixed',
      globalDiscountValue: 10_000, // subtotal 100,000 -> discounted 90,000
      shippingMinor: 2_500, // 25.00
      shippingLabel: 'Courier',
    };
    const totals = calculateTotals(items, pricing);
    expect(totals.grossSubtotalMinor).toBe(115_000);
    expect(totals.lineDiscountTotalMinor).toBe(15_000);
    expect(totals.subtotalMinor).toBe(100_000);
    expect(totals.globalDiscountMinor).toBe(10_000);
    expect(totals.discountedSubtotalMinor).toBe(90_000);
    expect(totals.taxableBaseMinor).toBe(90_000);
    expect(totals.taxMinor).toBe(10_800); // 12% of 90,000
    expect(totals.shippingMinor).toBe(2_500);
    expect(totals.grandTotalMinor).toBe(103_300);
  });

  it('extracts tax accurately in tax-inclusive mode (12% VAT)', () => {
    const items: LineItem[] = [
      { id: '1', description: 'Package', quantity: 1, unitPriceMinor: 112_000 }, // 1,120.00 incl. VAT
    ];
    const pricing: DocumentPricingConfig = {
      ...basePricing,
      taxRateBps: 1200,
      taxMode: 'inclusive',
      shippingMinor: 5_000,
    };
    const totals = calculateTotals(items, pricing);
    expect(totals.discountedSubtotalMinor).toBe(112_000);
    expect(totals.taxMinor).toBe(12_000);
    expect(totals.taxableBaseMinor).toBe(100_000);
    expect(totals.grandTotalMinor).toBe(117_000); // shipping added outside inclusive base
  });

  it('handles 0-decimal currencies (JPY) and fractional tax rates (8.25%)', () => {
    const items: LineItem[] = [
      { id: '1', description: 'Consultation', quantity: 3, unitPriceMinor: 15_000 }, // ¥45,000
    ];
    const pricing: DocumentPricingConfig = {
      ...basePricing,
      taxRateBps: 825, // 8.25% -> 3712.5 -> rounds half-away-from-zero to 3713
      taxMode: 'exclusive',
    };
    const totals = calculateTotals(items, pricing);
    expect(totals.subtotalMinor).toBe(45_000);
    expect(totals.taxMinor).toBe(3_713);
    expect(totals.grandTotalMinor).toBe(48_713);
  });

  it('clamps excessive global discounts to subtotal', () => {
    const items: LineItem[] = [
      { id: '1', description: 'Service', quantity: 1, unitPriceMinor: 25_000 },
    ];
    const pricing: DocumentPricingConfig = {
      ...basePricing,
      globalDiscountType: 'fixed',
      globalDiscountValue: 99_999,
      taxRateBps: 1200,
    };
    const totals = calculateTotals(items, pricing);
    expect(totals.globalDiscountMinor).toBe(25_000);
    expect(totals.discountedSubtotalMinor).toBe(0);
    expect(totals.taxMinor).toBe(0);
    expect(totals.grandTotalMinor).toBe(0);
  });

  it('respects progressive disclosure flags in calculateDocumentTotals', () => {
    const totals = calculateDocumentTotals({
      items: [
        {
          id: '1',
          description: 'Item',
          quantity: 1,
          unitPriceMinor: 10_000,
          discountType: 'fixed',
          discountValue: 2_000,
        },
      ],
      pricing: {
        ...basePricing,
        shippingMinor: 500,
      },
      disclosure: {
        showLineDiscounts: false,
        showShipping: false,
        showSecondaryTaxId: false,
        showPaymentNotes: false,
        showItemDetails: false,
      },
    });
    expect(totals.lineDiscountTotalMinor).toBe(0);
    expect(totals.shippingMinor).toBe(0);
    expect(totals.grandTotalMinor).toBe(10_000);
  });

  it('extracts inclusive tax on 0-decimal currencies (JPY) and preserves base + tax === discountedSubtotal', () => {
    const items: LineItem[] = [
      { id: '1', description: 'Workshop', quantity: 1, unitPriceMinor: 11_000 }, // ¥11,000 incl. 10%
    ];
    const exact = calculateTotals(items, {
      ...basePricing,
      taxRateBps: 1000,
      taxMode: 'inclusive',
    });
    expect(exact.taxMinor).toBe(1_000);
    expect(exact.taxableBaseMinor).toBe(10_000);
    expect(exact.taxableBaseMinor + exact.taxMinor).toBe(exact.discountedSubtotalMinor);

    const rounded = calculateTotals(
      [{ id: '2', description: 'Merch', quantity: 1, unitPriceMinor: 1_000 }],
      { ...basePricing, taxRateBps: 800, taxMode: 'inclusive' },
    );
    expect(rounded.taxMinor).toBe(74); // 1000 * 800 / 10800 = 74.07 -> 74
    expect(rounded.taxableBaseMinor).toBe(926);
    expect(rounded.taxableBaseMinor + rounded.taxMinor).toBe(rounded.discountedSubtotalMinor);
  });

  it('rounds fractional quantities at exact .5 minor-unit boundaries half-away-from-zero', () => {
    const line = calculateLineItem({
      id: 'frac',
      description: 'Advisory',
      quantity: 1.5,
      unitPriceMinor: 333, // 1.5 * 333 = 499.5 -> 500
    });
    expect(line.grossMinor).toBe(500);
    expect(line.netMinor).toBe(500);
  });

  it('clamps >100% percentage discounts and >100% tax rates safely', () => {
    const line = calculateLineItem({
      id: 'pct-clamp',
      description: 'Promo',
      quantity: 2,
      unitPriceMinor: 1_000,
      discountType: 'percentage',
      discountValue: 15_000, // 150% -> clamped to 100%
    });
    expect(line.discountMinor).toBe(2_000);
    expect(line.netMinor).toBe(0);

    const totals = calculateTotals(
      [{ id: 'a', description: 'Item', quantity: 1, unitPriceMinor: 10_000 }],
      {
        ...basePricing,
        globalDiscountType: 'percentage',
        globalDiscountValue: 12_000, // 120% -> clamped to 100%
        taxRateBps: 15_000, // 150% -> clamped to 100%
      },
    );
    expect(totals.globalDiscountMinor).toBe(10_000);
    expect(totals.discountedSubtotalMinor).toBe(0);
    expect(totals.taxMinor).toBe(0);

    const maxTaxTotals = calculateTotals(
      [{ id: 'b', description: 'Item', quantity: 1, unitPriceMinor: 10_000 }],
      { ...basePricing, taxRateBps: 15_000, taxMode: 'exclusive' },
    );
    expect(maxTaxTotals.taxMinor).toBe(10_000);
    expect(maxTaxTotals.grandTotalMinor).toBe(20_000);
  });

  it('clamps negative and NaN numeric fields to zero in totals', () => {
    const totals = calculateTotals(
      [
        {
          id: 'bad',
          description: 'Malformed',
          quantity: -2,
          unitPriceMinor: Number.NaN,
          discountType: 'fixed',
          discountValue: -500,
        },
      ],
      {
        ...basePricing,
        shippingMinor: -100,
        taxRateBps: Number.NaN,
      },
    );
    expect(totals.grossSubtotalMinor).toBe(0);
    expect(totals.shippingMinor).toBe(0);
    expect(totals.taxMinor).toBe(0);
    expect(totals.grandTotalMinor).toBe(0);
  });
});

describe('ISO 8601 date math and sequential numbering', () => {
  it('validates real Gregorian calendar dates strictly', () => {
    expect(isValidIsoDate('2026-12-26')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('26-12-2026')).toBe(false);
  });

  it('computes due dates across month/year boundaries and leap years', () => {
    expect(addCalendarDays('2026-12-26', 15)).toBe('2027-01-10');
    expect(addCalendarDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(calculateDueDate('2026-12-01', 'due_on_receipt')).toBe('2026-12-01');
    expect(calculateDueDate('2026-12-01', 'net_7')).toBe('2026-12-08');
    expect(calculateDueDate('2026-12-01', 'net_15')).toBe('2026-12-16');
    expect(calculateDueDate('2026-12-01', 'net_30')).toBe('2026-12-31');
    expect(calculateDueDate('2026-12-01', 'net_60')).toBe('2027-01-30');
    expect(calculateDueDate('2026-12-01', 'custom')).toBe('2026-12-01');
  });

  it('formats sequential invoice and quotation numbers with padding', () => {
    expect(formatSequentialNumber('INV-', 1)).toBe('INV-0001');
    expect(formatSequentialNumber('QT-', 42)).toBe('QT-0042');
    expect(formatSequentialNumber('INV-', 12_345)).toBe('INV-12345');
    expect(formatSequentialNumber('INV-', 0)).toBe('INV-0001');
  });
});
