<script setup lang="ts">
import { computed, ref } from 'vue';
import { TEMPLATE_LIST } from '../../constants/templates';
import { useDocumentStore } from '../../stores/useDocumentStore';
import type { TemplateId } from '../../types/document';
import DocumentSheet from './DocumentSheet.vue';

type ZoomMode = 'fit' | '75' | '100';

const documentStore = useDocumentStore();
const docSheetRef = ref<InstanceType<typeof DocumentSheet> | null>(null);
const zoomMode = ref<ZoomMode>('fit');

const zoomStyle = computed(() => {
  if (zoomMode.value === '75') return { zoom: '0.75' };
  if (zoomMode.value === '100') return { zoom: '1' };
  return undefined;
});

function selectTemplate(id: TemplateId): void {
  documentStore.activeDocument.templateId = id;
}

function getSheetElement(): HTMLElement | null {
  return docSheetRef.value?.getSheetElement() ?? null;
}

defineExpose({ getSheetElement });
</script>

<template>
  <div class="space-y-3">
    <!-- Non-printing Preview Toolbar -->
    <div
      class="no-print flex flex-wrap items-center justify-between gap-2 pb-2 border-b"
      style="border-color: var(--border-hairline)"
    >
      <div
        class="inline-flex flex-wrap items-center gap-0.5 rounded-md p-0.5 border"
        role="group"
        aria-label="Quick template selector"
        style="background-color: var(--bg-subtle); border-color: var(--border-hairline)"
      >
        <button
          v-for="tpl in TEMPLATE_LIST"
          :key="tpl.id"
          type="button"
          class="min-h-8 px-2.5 rounded-[0.3rem] text-xs font-medium cursor-pointer transition-colors"
          :aria-pressed="documentStore.activeDocument.templateId === tpl.id"
          :style="
            documentStore.activeDocument.templateId === tpl.id
              ? {
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  boxShadow: '0 1px 2px rgb(20 20 19 / 0.08)',
                }
              : { color: 'var(--text-secondary)' }
          "
          @click="selectTemplate(tpl.id)"
        >
          {{ tpl.name }}
        </button>
      </div>

      <div class="flex items-center gap-2 ml-auto">
        <span
          class="tabular-data text-[0.6875rem] font-medium px-2 py-1 rounded"
          style="color: var(--text-secondary)"
        >
          {{ documentStore.activeDocument.paperSize === 'A4' ? 'A4 · 210×297mm' : 'Letter · 8.5×11in' }}
        </span>

        <div
          role="group"
          aria-label="Preview zoom"
          class="hidden sm:inline-flex rounded-md p-0.5 border"
          style="background-color: var(--bg-subtle); border-color: var(--border-hairline)"
        >
          <button
            v-for="mode in (['fit', '75', '100'] as const)"
            :key="mode"
            type="button"
            class="tabular-data px-2 py-1 rounded-[0.3rem] text-[0.6875rem] font-medium cursor-pointer transition-colors"
            :aria-pressed="zoomMode === mode"
            :style="
              zoomMode === mode
                ? {
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    boxShadow: '0 1px 2px rgb(20 20 19 / 0.08)',
                  }
                : { color: 'var(--text-secondary)' }
            "
            @click="zoomMode = mode"
          >
            {{ mode === 'fit' ? 'Fit' : `${mode}%` }}
          </button>
        </div>
      </div>
    </div>

    <!-- Scrollable Preview Desk Canvas -->
    <div
      class="preview-stage rounded-lg border p-3 sm:p-5 overflow-auto"
      style="background-color: var(--bg-subtle); border-color: var(--border-hairline)"
    >
      <div class="preview-zoom-wrapper" :style="zoomStyle">
        <DocumentSheet ref="docSheetRef" />
      </div>
    </div>

    <p class="no-print text-[0.6875rem] text-center" style="color: var(--text-secondary)">
      Vector PDF via <strong>Print → Save as PDF</strong> · Watermark-free · Stored locally
    </p>
  </div>
</template>
