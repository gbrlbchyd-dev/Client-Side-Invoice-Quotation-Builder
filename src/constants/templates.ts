import type { TemplateId } from '../types/document';

export interface TemplateMetadata {
  readonly id: TemplateId;
  readonly name: string;
  readonly description: string;
}

export interface AccentPreset {
  readonly name: string;
  readonly hex: string;
}

export const DEFAULT_TEMPLATE_ID: TemplateId = 'modern-accent';
export const DEFAULT_ACCENT_COLOR = '#0F766E';

export const TEMPLATE_LIST: readonly TemplateMetadata[] = [
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'Clean Swiss typographic layout with generous whitespace.',
  },
  {
    id: 'modern-accent',
    name: 'Modern Accent',
    description: 'Crisp accent header band with automatic AA contrast ink.',
  },
  {
    id: 'classic-bordered',
    name: 'Classic Bordered',
    description: 'Traditional structured table grid and bordered totals ledger.',
  },
];

/**
 * Curated accent colors verified to achieve >= 4.5:1 contrast with white text on print.
 */
export const ACCENT_COLOR_PRESETS: readonly AccentPreset[] = [
  { name: 'Deep Teal', hex: '#0F766E' },
  { name: 'Slate Navy', hex: '#1E3A5F' },
  { name: 'Forest', hex: '#166534' },
  { name: 'Indigo Ink', hex: '#3730A3' },
  { name: 'Burgundy', hex: '#881337' },
  { name: 'Charcoal', hex: '#1E293B' },
];

export function isTemplateId(value: unknown): value is TemplateId {
  return value === 'minimal' || value === 'modern-accent' || value === 'classic-bordered';
}
