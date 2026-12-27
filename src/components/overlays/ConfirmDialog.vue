<script setup lang="ts">
import { ref, useId } from 'vue';

const props = withDefaults(
  defineProps<{
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    destructive?: boolean;
  }>(),
  {
    confirmLabel: 'Confirm',
    cancelLabel: 'Cancel',
    destructive: false,
  },
);

const emit = defineEmits<{
  confirm: [];
  cancel: [];
}>();

const titleId = useId();
const descId = useId();
const dialogRef = ref<HTMLDialogElement | null>(null);

function open(): void {
  const el = dialogRef.value;
  if (!el || el.open) return;
  el.returnValue = '';
  el.showModal();
}

function handleClose(): void {
  const el = dialogRef.value;
  if (!el) return;
  const result = el.returnValue;
  // Reset returnValue so Esc/dismiss never leaks a previous confirmation result.
  el.returnValue = '';
  if (result === 'confirm') {
    emit('confirm');
  } else {
    emit('cancel');
  }
}

defineExpose({ open });
</script>

<template>
  <dialog
    ref="dialogRef"
    class="app-dialog"
    :aria-labelledby="titleId"
    :aria-describedby="descId"
    @close="handleClose"
  >
    <form method="dialog" class="p-6 space-y-5">
      <div class="space-y-2">
        <h2 :id="titleId" class="text-base font-semibold tracking-tight">
          {{ props.title }}
        </h2>
        <p :id="descId" class="text-sm leading-relaxed" style="color: var(--text-secondary)">
          {{ props.message }}
        </p>
      </div>

      <div class="flex flex-wrap items-center justify-end gap-2">
        <!-- Put safe action on autofocus for destructive confirmations -->
        <button
          type="submit"
          value="cancel"
          autofocus
          class="btn-secondary min-h-11"
        >
          {{ props.cancelLabel }}
        </button>

        <button
          type="submit"
          value="confirm"
          class="min-h-11 px-4 rounded-lg text-sm font-semibold cursor-pointer border border-transparent transition-opacity hover:opacity-90"
          :style="
            props.destructive
              ? {
                  backgroundColor: 'var(--status-danger-solid)',
                  color: '#FFFFFF',
                }
              : {
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-ink)',
                }
          "
        >
          {{ props.confirmLabel }}
        </button>
      </div>
    </form>
  </dialog>
</template>
