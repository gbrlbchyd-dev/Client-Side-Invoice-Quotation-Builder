<script setup lang="ts">
import { computed, ref } from 'vue';
import { useDocumentStore } from '../../stores/useDocumentStore';
import { normalizeHexColor, pickAccessibleTextColor } from '../../utils/colorContrast';
import TemplateClassicBordered from './templates/TemplateClassicBordered.vue';
import TemplateMinimal from './templates/TemplateMinimal.vue';
import TemplateModernAccent from './templates/TemplateModernAccent.vue';

const documentStore = useDocumentStore();
const sheetRef = ref<HTMLElement | null>(null);

const accentHex = computed(
  () => normalizeHexColor(documentStore.activeDocument.accentColor) ?? '#0F766E',
);
const accentInk = computed(() => pickAccessibleTextColor(accentHex.value));

const sheetStyle = computed(() => ({
  '--doc-accent': accentHex.value,
  '--doc-accent-ink': accentInk.value,
  accentColor: accentHex.value,
  backgroundColor: '#FFFFFF',
  color: '#141413',
}));

function getSheetElement(): HTMLElement | null {
  return sheetRef.value;
}

defineExpose({ getSheetElement });
</script>

<template>
  <div
    ref="sheetRef"
    :data-paper="documentStore.activeDocument.paperSize"
    :style="sheetStyle"
    class="paper-sheet doc-sheet-frame mx-auto rounded-lg border border-slate-300 shadow-lg overflow-hidden"
  >
    <TemplateMinimal
      v-if="documentStore.activeDocument.templateId === 'minimal'"
      :doc="documentStore.activeDocument"
      :totals="documentStore.totals"
      :accent-hex="accentHex"
      :accent-ink="accentInk"
    />
    <TemplateClassicBordered
      v-else-if="documentStore.activeDocument.templateId === 'classic-bordered'"
      :doc="documentStore.activeDocument"
      :totals="documentStore.totals"
      :accent-hex="accentHex"
      :accent-ink="accentInk"
    />
    <TemplateModernAccent
      v-else
      :doc="documentStore.activeDocument"
      :totals="documentStore.totals"
      :accent-hex="accentHex"
      :accent-ink="accentInk"
    />
  </div>
</template>
