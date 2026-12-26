const HEX_SHORT_RE = /^#?([0-9a-f]{3})$/i;
const HEX_FULL_RE = /^#?([0-9a-f]{6})$/i;

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

/**
 * Checks whether a string is a valid 3- or 6-digit hexadecimal color.
 */
export function isValidHexColor(value: string): boolean {
  const trimmed = value.trim();
  return HEX_FULL_RE.test(trimmed) || HEX_SHORT_RE.test(trimmed);
}

/**
 * Normalizes a valid hex color to uppercase `#RRGGBB`, or returns `null` if invalid.
 */
export function normalizeHexColor(value: string): string | null {
  const trimmed = value.trim();
  const full = HEX_FULL_RE.exec(trimmed);
  if (full?.[1]) return `#${full[1].toUpperCase()}`;

  const short = HEX_SHORT_RE.exec(trimmed);
  if (short?.[1]) {
    const [r, g, b] = short[1].toUpperCase().split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

/**
 * Parses a valid hex color string into 8-bit RGB channels.
 */
export function hexToRgb(hex: string): RgbColor | null {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return null;
  const intVal = Number.parseInt(normalized.slice(1), 16);
  return {
    r: (intVal >> 16) & 0xff,
    g: (intVal >> 8) & 0xff,
    b: intVal & 0xff,
  };
}

function srgbToLinear(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

/**
 * Computes WCAG 2.2 relative luminance (0.0 for black to 1.0 for white).
 */
export function getRelativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  return (
    0.2126 * srgbToLinear(rgb.r) +
    0.7152 * srgbToLinear(rgb.g) +
    0.0722 * srgbToLinear(rgb.b)
  );
}

/**
 * Computes the WCAG 2.2 contrast ratio between two hex colors (1:1 to 21:1).
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = getRelativeLuminance(hexA);
  const lumB = getRelativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Returns true if the pair meets WCAG 2.2 Level AA contrast
 * (>= 4.5:1 for normal text, >= 3.0:1 for large text or UI components).
 */
export function meetsWcagAA(hexA: string, hexB: string, isLargeText = false): boolean {
  const threshold = isLargeText ? 3.0 : 4.5;
  return getContrastRatio(hexA, hexB) >= threshold;
}

/**
 * Selects the higher-contrast foreground text color for a given background hex.
 */
export function pickAccessibleTextColor(
  backgroundHex: string,
  lightCandidate = '#FFFFFF',
  darkCandidate = '#0F172A',
): string {
  const lightRatio = getContrastRatio(backgroundHex, lightCandidate);
  const darkRatio = getContrastRatio(backgroundHex, darkCandidate);
  return lightRatio >= darkRatio ? lightCandidate : darkCandidate;
}
