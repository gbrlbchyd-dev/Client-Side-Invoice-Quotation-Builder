<script setup lang="ts">
import { nextTick, onUnmounted, ref, watch } from 'vue';
import { useUiStore } from '../../stores/useUiStore';
import type { ToastMessage } from '../../types/ui';

const uiStore = useUiStore();

const popoverEl = ref<HTMLElement | null>(null);
const liveMessage = ref('');
const pausedIds = new Set<string>();
const timers = new Map<string, number>();

type AriaNotifyDoc = Document & {
  ariaNotify?: (message: string, options?: { priority?: 'normal' | 'high' }) => void;
};

function announceToast(toast: ToastMessage): void {
  if (typeof document === 'undefined') return;
  const suffix = toast.action ? ' Actions available.' : '';
  const message = `${toast.text}${suffix}`;
  const doc = document as AriaNotifyDoc;
  if (typeof doc.ariaNotify === 'function') {
    try {
      doc.ariaNotify(message, { priority: toast.variant === 'error' ? 'high' : 'normal' });
      return;
    } catch {
      // Fall through to polite live region.
    }
  }
  liveMessage.value = '';
  window.requestAnimationFrame(() => {
    liveMessage.value = message;
  });
}

function clearTimer(id: string): void {
  const existing = timers.get(id);
  if (existing !== undefined) {
    window.clearTimeout(existing);
    timers.delete(id);
  }
}

function scheduleDismiss(toast: ToastMessage): void {
  clearTimer(toast.id);
  if (toast.durationMs <= 0 || pausedIds.has(toast.id)) return;
  const timerId = window.setTimeout(() => {
    timers.delete(toast.id);
    if (!pausedIds.has(toast.id)) {
      uiStore.dismissToast(toast.id);
    }
  }, toast.durationMs);
  timers.set(toast.id, timerId);
}

function pauseToast(id: string): void {
  pausedIds.add(id);
  clearTimer(id);
}

function resumeToast(toast: ToastMessage): void {
  pausedIds.delete(toast.id);
  scheduleDismiss(toast);
}

function handleDismiss(id: string): void {
  clearTimer(id);
  pausedIds.delete(id);
  uiStore.dismissToast(id);
}

function handleAction(toast: ToastMessage): void {
  toast.action?.handler();
  handleDismiss(toast.id);
}

function syncPopoverState(): void {
  const el = popoverEl.value;
  if (!el) return;
  const hasToasts = uiStore.toasts.length > 0;
  const supportsPopover = typeof el.showPopover === 'function';

  if (hasToasts) {
    if (supportsPopover) {
      try {
        if (!el.matches(':popover-open')) {
          el.showPopover();
        }
      } catch {
        el.classList.add(':popover-open');
      }
    } else {
      el.classList.add(':popover-open');
    }
  } else {
    if (supportsPopover) {
      try {
        if (el.matches(':popover-open')) {
          el.hidePopover();
        }
      } catch {
        el.classList.remove(':popover-open');
      }
    } else {
      el.classList.remove(':popover-open');
    }
  }
}

function variantBorderColor(variant: ToastMessage['variant']): string {
  switch (variant) {
    case 'error':
      return 'var(--status-danger)';
    case 'warning':
      return 'var(--status-warning)';
    case 'success':
      return 'var(--status-success)';
    default:
      return 'var(--border-strong)';
  }
}

watch(
  () => uiStore.toasts.map((t) => t.id).join('|'),
  async (_newKey, oldKey) => {
    const oldSet = new Set((oldKey ?? '').split('|').filter(Boolean));
    for (const toast of uiStore.toasts) {
      if (!oldSet.has(toast.id)) {
        announceToast(toast);
        scheduleDismiss(toast);
      }
    }
    const activeIds = new Set(uiStore.toasts.map((t) => t.id));
    for (const id of timers.keys()) {
      if (!activeIds.has(id)) clearTimer(id);
    }
    await nextTick();
    syncPopoverState();
  },
  { immediate: true },
);

onUnmounted(() => {
  for (const timerId of timers.values()) {
    window.clearTimeout(timerId);
  }
  timers.clear();
});
</script>

<template>
  <div role="region" aria-label="Notifications" class="no-print">
    <div aria-live="polite" class="sr-only">{{ liveMessage }}</div>

    <!-- Top Layer popover="manual" host container for stacked toasts -->
    <div
      ref="popoverEl"
      popover="manual"
      class="toast-popover"
    >
      <ul class="divide-y" style="border-color: var(--border-subtle)">
        <li
          v-for="toast in uiStore.toasts"
          :key="toast.id"
          class="px-4 py-3 flex items-center justify-between gap-3 text-sm border-l-4"
          :style="{ borderLeftColor: variantBorderColor(toast.variant) }"
          @pointerenter="pauseToast(toast.id)"
          @pointerleave="resumeToast(toast)"
          @focusin="pauseToast(toast.id)"
          @focusout="resumeToast(toast)"
        >
          <span class="leading-snug">{{ toast.text }}</span>

          <div class="flex items-center gap-1 shrink-0">
            <button
              v-if="toast.action"
              type="button"
              class="btn-ghost min-h-11 sm:min-h-8 px-2 text-xs font-semibold underline"
              style="color: var(--brand-accent)"
              @click="handleAction(toast)"
            >
              {{ toast.action.label }}
            </button>
            <button
              type="button"
              class="btn-ghost min-h-11 min-w-11 sm:min-h-8 sm:min-w-8 px-1.5 text-xs"
              :aria-label="`Dismiss notification: ${toast.text}`"
              @click="handleDismiss(toast.id)"
            >
              ✕
            </button>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>
