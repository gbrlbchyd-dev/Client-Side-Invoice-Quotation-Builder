<script setup lang="ts">
import { computed } from 'vue';
import { useUiStore } from '../../stores/useUiStore';
import { clearCorruptedBackup, formatBytes } from '../../utils/storage';

const emit = defineEmits<{
  exportBackup: [];
}>();

const uiStore = useUiStore();

const showQuotaBanner = computed(() => {
  const status = uiStore.storageQuota.status;
  if (status === 'critical') return true;
  if (status === 'warning' && !uiStore.quotaBannerDismissed) return true;
  return false;
});

const isCritical = computed(() => uiStore.storageQuota.status === 'critical');

function dismissRecovery(): void {
  clearCorruptedBackup();
  uiStore.setRecoveryNotice(null);
  uiStore.refreshStorageQuota();
}
</script>

<template>
  <div v-if="uiStore.recoveryNotice || showQuotaBanner" class="px-4 pt-3 sm:px-6 space-y-2">
    <div
      v-if="uiStore.recoveryNotice"
      role="status"
      class="rounded-lg border px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-3"
      style="
        background-color: var(--status-warning-bg);
        color: var(--status-warning);
        border-color: color-mix(in srgb, var(--status-warning) 35%, transparent);
      "
    >
      <span>{{ uiStore.recoveryNotice }}</span>
      <button
        type="button"
        class="btn-ghost text-xs underline"
        style="color: inherit"
        @click="dismissRecovery"
      >
        Dismiss
      </button>
    </div>

    <div
      v-if="showQuotaBanner"
      role="alert"
      class="rounded-lg border px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-3"
      :style="
        isCritical
          ? {
              backgroundColor: 'var(--status-danger-bg)',
              color: 'var(--status-danger)',
              borderColor: 'color-mix(in srgb, var(--status-danger) 40%, transparent)',
            }
          : {
              backgroundColor: 'var(--status-warning-bg)',
              color: 'var(--status-warning)',
              borderColor: 'color-mix(in srgb, var(--status-warning) 35%, transparent)',
            }
      "
    >
      <p class="leading-snug">
        <strong>
          {{ isCritical ? 'Storage nearly full' : 'Storage usage high' }}
          ({{ uiStore.storageQuota.percentUsed }}%):
        </strong>
        {{ formatBytes(uiStore.storageQuota.usedBytes) }} of
        {{ formatBytes(uiStore.storageQuota.estimatedLimitBytes) }} used in this browser. Export a
        JSON backup to keep your drafts safe.
      </p>

      <div class="flex items-center gap-2 shrink-0">
        <button type="button" class="btn-secondary min-h-9 text-xs" @click="emit('exportBackup')">
          Export JSON Backup
        </button>
        <button
          v-if="!isCritical"
          type="button"
          class="btn-ghost min-h-9 text-xs"
          style="color: inherit"
          @click="uiStore.dismissQuotaWarning()"
        >
          Dismiss
        </button>
      </div>
    </div>
  </div>
</template>
