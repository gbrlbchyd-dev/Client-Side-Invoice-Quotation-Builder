<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { ACCENT_COLOR_PRESETS, TEMPLATE_LIST } from '../../constants/templates';
import { useDocumentStore } from '../../stores/useDocumentStore';
import type { TemplateId } from '../../types/document';
import {
  getContrastRatio,
  meetsWcagAA,
  normalizeHexColor,
  pickAccessibleTextColor,
} from '../../utils/colorContrast';
import CollapsibleSection from './CollapsibleSection.vue';

const documentStore = useDocumentStore();
const hexInputId = useId();
const colorPickerId = useId();
const customHexError = ref<string | null>(null);
const customHexText = ref('');

const normalizedAccent = computed(
  () => normalizeHexColor(documentStore.activeDocument.accentColor) ?? '#0F766E',
);

const contrastOnWhite = computed(() => getContrastRatio(normalizedAccent.value, '#FFFFFF'));
const passesWhiteAA = computed(() => meetsWcagAA(normalizedAccent.value, '#FFFFFF', false));
const accentInk = computed(() => pickAccessibleTextColor(normalizedAccent.value));
const contrastWithInk = computed(() => getContrastRatio(normalizedAccent.value, accentInk.value));

const activeTemplateName = computed(
  () =>
    TEMPLATE_LIST.find((t) => t.id === documentStore.activeDocument.templateId)?.name ??
    'Modern Accent',
);

function selectTemplate(id: TemplateId): void {
  documentStore.activeDocument.templateId = id;
}

function selectColor(hex: string): void {
  const normalized = normalizeHexColor(hex);
  if (!normalized) return;
  customHexError.value = null;
  documentStore.activeDocument.accentColor = normalized;
  customHexText.value = normalized;
}

function onColorPickerInput(event: Event): void {
  selectColor((event.target as HTMLInputElement).value);
}

function onHexTextInput(event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  customHexText.value = raw;
  const normalized = normalizeHexColor(raw);
  if (!normalized) {
    customHexError.value = 'Enter a valid hex color (e.g. #0F766E).';
    return;
  }
  customHexError.value = null;
  documentStore.activeDocument.accentColor = normalized;
}
</script>

<template>
  <CollapsibleSection
    title="Template & Appearance"
    :subtitle="`${activeTemplateName} · Accent ${normalizedAccent} · Watermark-free`"
    :default-open="false"
  >
    <!-- 3 Watermark-Free Template Cards -->
    <div>
      <span class="field-label">PDF Layout Template</span>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="group" aria-label="PDF template">
        <button
          v-for="tpl in TEMPLATE_LIST"
          :key="tpl.id"
          type="button"
          class="text-left rounded-lg border p-2.5 cursor-pointer transition-colors space-y-2"
          :aria-pressed="documentStore.activeDocument.templateId === tpl.id"
          :style="
            documentStore.activeDocument.templateId === tpl.id
              ? {
                  borderColor: 'var(--accent-active)',
                  backgroundColor: 'var(--accent-active-soft)',
                }
              : {
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: 'var(--bg-canvas)',
                }
          "
          @click="selectTemplate(tpl.id)"
        >
          <!-- Mini inline SVG wireframe preview -->
          <div class="rounded border border-slate-200 bg-white p-1.5 aspect-[210/140] overflow-hidden">
            <svg viewBox="0 0 120 80" class="w-full h-full" aria-hidden="true">
              <template v-if="tpl.id === 'minimal'">
                <rect x="6" y="8" width="40" height="6" rx="1" fill="#0f172a" />
                <rect x="86" y="8" width="28" height="6" rx="1" :fill="normalizedAccent" />
                <line x1="6" y1="22" x2="114" y2="22" stroke="#cbd5e1" stroke-width="1.2" />
                <rect x="6" y="30" width="108" height="5" rx="1" fill="#f1f5f9" />
                <rect x="6" y="40" width="80" height="3" rx="1" fill="#cbd5e1" />
                <rect x="6" y="48" width="90" height="3" rx="1" fill="#cbd5e1" />
                <rect x="74" y="60" width="40" height="10" rx="1" fill="#0f172a" />
              </template>
              <template v-else-if="tpl.id === 'modern-accent'">
                <rect x="0" y="0" width="120" height="22" :fill="normalizedAccent" />
                <rect x="8" y="6" width="38" height="5" rx="1" :fill="accentInk" opacity="0.95" />
                <rect x="84" y="6" width="28" height="6" rx="1" :fill="accentInk" opacity="0.95" />
                <rect x="6" y="30" width="108" height="6" rx="1" fill="#e2e8f0" />
                <rect x="6" y="41" width="108" height="3" rx="1" fill="#cbd5e1" />
                <rect x="6" y="48" width="108" height="3" rx="1" fill="#cbd5e1" />
                <rect x="72" y="58" width="42" height="14" rx="2" :fill="normalizedAccent" opacity="0.16" />
                <rect x="76" y="63" width="34" height="4" rx="1" :fill="normalizedAccent" />
              </template>
              <template v-else>
                <rect x="4" y="4" width="112" height="72" fill="none" stroke="#334155" stroke-width="1.5" />
                <rect x="10" y="10" width="40" height="5" rx="1" fill="#0f172a" />
                <rect x="78" y="10" width="32" height="6" rx="1" :fill="normalizedAccent" />
                <rect x="10" y="22" width="48" height="12" fill="none" stroke="#94a3b8" stroke-width="1" />
                <rect x="62" y="22" width="48" height="12" fill="none" stroke="#94a3b8" stroke-width="1" />
                <rect x="10" y="40" width="100" height="18" fill="none" stroke="#334155" stroke-width="1" />
                <line x1="10" y1="46" x2="110" y2="46" :stroke="normalizedAccent" stroke-width="2" />
                <rect x="72" y="62" width="38" height="9" fill="none" stroke="#0f172a" stroke-width="1" />
              </template>
            </svg>
          </div>
          <div>
            <p class="text-xs font-semibold leading-tight">{{ tpl.name }}</p>
            <p class="text-[11px] leading-snug mt-0.5" style="color: var(--text-secondary)">
              {{ tpl.description }}
            </p>
          </div>
        </button>
      </div>
    </div>

    <!-- Accent Color Picker + WCAG 2.2 AA Contrast Indicator -->
    <div class="space-y-2.5">
      <span class="field-label">Primary Accent Color</span>

      <div class="flex flex-wrap items-center gap-2">
        <button
          v-for="preset in ACCENT_COLOR_PRESETS"
          :key="preset.hex"
          type="button"
          class="w-9 h-9 rounded-full border-2 cursor-pointer transition-transform hover:scale-105"
          :style="{
            backgroundColor: preset.hex,
            borderColor:
              normalizedAccent === preset.hex ? 'var(--text-primary)' : 'transparent',
            boxShadow:
              normalizedAccent === preset.hex ? '0 0 0 2px var(--bg-surface) inset' : 'none',
          }"
          :aria-label="`Use accent color ${preset.name} (${preset.hex})`"
          :aria-pressed="normalizedAccent === preset.hex"
          :title="`${preset.name} (${preset.hex})`"
          @click="selectColor(preset.hex)"
        />

        <div class="flex items-center gap-2 ml-auto">
          <label :for="colorPickerId" class="sr-only">Custom accent color picker</label>
          <input
            :id="colorPickerId"
            type="color"
            :value="normalizedAccent"
            class="w-10 h-9 rounded-md border cursor-pointer p-0.5 bg-transparent"
            style="border-color: var(--border-hairline)"
            @input="onColorPickerInput"
          />

          <label :for="hexInputId" class="sr-only">Custom accent hex value</label>
          <input
            :id="hexInputId"
            :value="customHexText || normalizedAccent"
            type="text"
            maxlength="7"
            class="field-input tabular-data text-xs w-24 min-h-9 py-1.5"
            placeholder="#0F766E"
            @input="onHexTextInput"
            @blur="customHexText = normalizedAccent; customHexError = null"
          />
        </div>
      </div>

      <p v-if="customHexError" role="alert" class="text-xs font-medium" style="color: var(--status-danger)">
        {{ customHexError }}
      </p>

      <!-- Live WCAG 2.2 AA Contrast Readout -->
      <div
        class="rounded-lg border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2"
        :style="
          passesWhiteAA
            ? {
                backgroundColor: 'var(--status-success-bg)',
                color: 'var(--status-success)',
                borderColor: 'color-mix(in srgb, var(--status-success) 30%, transparent)',
              }
            : {
                backgroundColor: 'var(--status-warning-bg)',
                color: 'var(--status-warning)',
                borderColor: 'color-mix(in srgb, var(--status-warning) 35%, transparent)',
              }
        "
      >
        <span>
          <strong>{{ passesWhiteAA ? 'WCAG AA Pass' : 'Low contrast on white' }}:</strong>
          {{ contrastOnWhite.toFixed(2) }}:1 on paper ·
          Band ink {{ contrastWithInk.toFixed(2) }}:1 ({{ accentInk === '#FFFFFF' ? 'White' : 'Dark' }})
        </span>
        <span v-if="!passesWhiteAA" class="text-[11px]">
          Pick a darker shade for sharper text readability.
        </span>
      </div>
    </div>
  </CollapsibleSection>
</template>
