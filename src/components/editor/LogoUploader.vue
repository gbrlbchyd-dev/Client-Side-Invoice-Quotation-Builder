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

  metaText.value = `${result.width}×${result.height} · ${formatBytes(result.approximateBytes)}`;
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
  <div class="shrink-0 space-y-1">
    <span class="field-label">Logo</span>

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
      class="w-16 h-16 rounded-md border flex flex-col items-center justify-center p-1 cursor-pointer transition-colors overflow-hidden"
      :class="props.modelValue ? 'border-solid' : 'border-dashed'"
      :style="
        isDragging
          ? {
              borderColor: 'var(--accent-active)',
              backgroundColor: 'var(--accent-active-soft)',
            }
          : props.modelValue
            ? {
                borderColor: 'var(--border-hairline)',
                backgroundColor: '#FFFFFF',
              }
            : {
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }
      "
      :disabled="isProcessing"
      :aria-label="props.modelValue ? 'Replace business logo' : 'Upload business logo (PNG, JPEG, or WebP, max 200 KB)'"
      :title="metaText ? `Logo: ${metaText} (click to replace)` : 'Upload logo (PNG, JPEG, WebP · ≤200 KB)'"
      @click="fileInputRef?.click()"
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop="onDrop"
    >
      <img
        v-if="props.modelValue"
        :src="props.modelValue"
        alt="Business logo"
        class="max-w-full max-h-full object-contain"
      />
      <template v-else>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="w-4 h-4 mb-0.5"
        >
          <path d="M10 13V4m0 0L6.5 7.5M10 4l3.5 3.5M3.5 13.5v1A1.5 1.5 0 0 0 5 16h10a1.5 1.5 0 0 0 1.5-1.5v-1" />
        </svg>
        <span class="text-[0.6875rem] font-medium leading-none">
          {{ isProcessing ? '…' : 'Upload' }}
        </span>
      </template>
    </button>

    <div v-if="props.modelValue" class="flex justify-center">
      <button
        type="button"
        class="min-h-11 sm:min-h-6 px-2 text-[0.6875rem] font-medium cursor-pointer underline underline-offset-2"
        style="color: var(--status-danger)"
        @click="removeLogo"
      >
        Remove
      </button>
    </div>

    <p v-if="errorMsg" role="alert" class="text-[0.6875rem] max-w-40" style="color: var(--status-danger)">
      {{ errorMsg }}
    </p>
  </div>
</template>
