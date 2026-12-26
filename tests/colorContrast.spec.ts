import { describe, expect, it } from 'vitest';
import {
  getContrastRatio,
  getRelativeLuminance,
  hexToRgb,
  isValidHexColor,
  meetsWcagAA,
  normalizeHexColor,
  pickAccessibleTextColor,
} from '../src/utils/colorContrast';

describe('hex color helpers', () => {
  it('validates and normalizes 3- and 6-digit hex colors', () => {
    expect(isValidHexColor('#0f766e')).toBe(true);
    expect(isValidHexColor('abc')).toBe(true);
    expect(isValidHexColor('#12345')).toBe(false);
    expect(isValidHexColor('red')).toBe(false);

    expect(normalizeHexColor('#abc')).toBe('#AABBCC');
    expect(normalizeHexColor('0f766e')).toBe('#0F766E');
    expect(normalizeHexColor('invalid')).toBeNull();
    expect(hexToRgb('#0F766E')).toEqual({ r: 15, g: 118, b: 110 });
  });
});

describe('WCAG 2.2 AA contrast calculations', () => {
  it('computes exact boundary luminances and 21:1 black/white contrast', () => {
    expect(getRelativeLuminance('#000000')).toBeCloseTo(0, 6);
    expect(getRelativeLuminance('#FFFFFF')).toBeCloseTo(1, 6);
    expect(getContrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(getContrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
  });

  it('evaluates WCAG 2.2 AA thresholds for normal (4.5:1) and large text (3:1)', () => {
    expect(meetsWcagAA('#0F766E', '#FFFFFF')).toBe(true);
    expect(meetsWcagAA('#94A3B8', '#FFFFFF')).toBe(false);
    expect(meetsWcagAA('#94A3B8', '#FFFFFF', true)).toBe(false);
    expect(meetsWcagAA('#64748B', '#FFFFFF')).toBe(true);
  });

  it('picks high-contrast foreground text automatically', () => {
    expect(pickAccessibleTextColor('#0F766E')).toBe('#FFFFFF');
    expect(pickAccessibleTextColor('#FACC15')).toBe('#0F172A');
  });
});
