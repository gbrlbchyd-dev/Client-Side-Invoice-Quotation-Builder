<script setup lang="ts">
import { ref, useId } from 'vue';
import { compressLogoFile } from '../../utils/imageCompression';
import { formatBytes } from '../../utils/storage';

const props = defineProps<{
  modelValue: string | null;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string | null];
}>();

const inputId = useId();
const fileInputRef = ref<HTMLInputElement | null>(null);
const isDragging = ref(false);
const isProcessing = ref(false);
const errorMsg = ref<string | null>(null);
const metaText = ref<string | null>(null);

async function handleFile(file: File | undefined): Promise<void> {
  if (!file) return;
  errorMsg.value = null;
  isProcessing.value = true;
  const result = await compressLogoFile(file);
  isProcessing.value = false;

  if (!result.ok) {
    errorMsg.value = result.error;
    return;
  }

  metaText.value = `${result.width}×${result.height}px · ${formatBytes(result.approximateBytes)}`;
  emit('update:modelValue', result.dataUrl);
}

function onInputChange(event: Event): void {
  const input = event.target as HTMLInputElement;
  void handleFile(input.files?.[0]);
  input.value = '';
}

function onDrop(event: DragEvent): void {
  event.preventDefault();
  isDragging.value = false;
  void handleFile(event.dataTransfer?.files?.[0]);
}

function removeLogo(): void {
  metaText.value = null;
  errorMsg.value = null;
  emit('update:modelValue', null);
}
</script>

<template>
  <div class="space-y-2">
    <span class="field-label">Business Logo (optional, max 200 KB)</span>

    <div
      class="rounded-lg border border-dashed p-3 flex flex-wrap items-center gap-3 transition-colors"
      :style="
        isDragging
          ? {
              borderColor: 'var(--brand-accent)',
              backgroundColor: 'var(--brand-accent-soft)',
            }
          : {
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--surface-elevated)',
            }
      "
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop="onDrop"
    >
      <div
        v-if="props.modelValue"
        class="w-16 h-16 rounded-md border border-slate-200 bg-white flex items-center justify-center p-1 shrink-0 overflow-hidden"
      >
        <img :src="props.modelValue" alt="Business logo preview" class="max-w-full max-h-full object-contain" />
      </div>

      <div class="flex-1 min-w-44 space-y-1">
        <p class="text-xs font-medium">
          {{ isProcessing ? 'Compressing logo…' : props.modelValue ? 'Logo ready for print' : 'Drop PNG, JPEG, or WebP here' }}
        </p>
        <p class="text-[11px]" style="color: var(--text-muted)">
          {{ metaText ?? 'Automatically resized via Canvas to protect browser storage.' }}
        </p>
      </div>

      <div class="flex items-center gap-2">
        <input
          :id="inputId"
          ref="fileInputRef"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          class="sr-only"
          @change="onInputChange"
        />
        <button
          type="button"
          class="btn-secondary min-h-9 text-xs"
          :disabled="isProcessing"
          @click="fileInputRef?.click()"
        >
          {{ props.modelValue ? 'Replace' : 'Upload Logo' }}
        </button>
        <button
          v-if="props.modelValue"
          type="button"
          class="btn-ghost min-h-9 text-xs"
          style="color: var(--status-danger)"
          @click="removeLogo"
        >
          Remove
        </button>
      </div>
    </div>

    <p v-if="errorMsg" role="alert" class="text-xs font-medium" style="color: var(--status-danger)">
      {{ errorMsg }}
    </p>
  </div>
</template>
