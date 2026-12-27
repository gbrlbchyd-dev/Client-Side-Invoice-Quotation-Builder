<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { useDocumentStore } from '../../stores/useDocumentStore';
import { useProfileStore } from '../../stores/useProfileStore';
import { useUiStore } from '../../stores/useUiStore';
import type { ImportStrategy } from '../../types/storage';
import {
  MAX_BACKUP_FILE_BYTES,
  downloadJsonBackup,
  validateBackupPayload,
} from '../../utils/backupSchema';
import { getTodayIsoDate, sanitizeFilename } from '../../utils/formatting';
import { clearCorruptedBackup, formatBytes, type StorageWriteResult } from '../../utils/storage';

const props = defineProps<{
  flushPersist?: () => StorageWriteResult | null;
}>();

const titleId = useId();
const fileInputId = useId();
const dialogRef = ref<HTMLDialogElement | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);

const strategy = ref<ImportStrategy>('merge');
const pendingRaw = ref<unknown>(null);
const pendingSummary = ref<{ drafts: number; clients: number; exportedAt: string } | null>(null);
const importError = ref<string | null>(null);

const documentStore = useDocumentStore();
const profileStore = useProfileStore();
const uiStore = useUiStore();

const quotaPercent = computed(() => uiStore.storageQuota.percentUsed);
const barColor = computed(() => {
  if (uiStore.storageQuota.status === 'critical') return 'var(--status-danger)';
  if (uiStore.storageQuota.status === 'warning') return 'var(--status-warning)';
  return 'var(--brand-accent)';
});

function open(): void {
  const el = dialogRef.value;
  if (!el || el.open) return;
  uiStore.refreshStorageQuota();
  clearPending();
  el.returnValue = '';
  el.showModal();
}

function close(): void {
  dialogRef.value?.close();
}

function clearPending(): void {
  pendingRaw.value = null;
  pendingSummary.value = null;
  importError.value = null;
}

function handleExport(): void {
  const payload = documentStore.exportFullBackup();
  downloadJsonBackup(payload, `ledgercraft-backup-${sanitizeFilename(getTodayIsoDate())}.json`);
  clearCorruptedBackup();
  uiStore.refreshStorageQuota();
  uiStore.pushToast({ text: 'JSON backup downloaded.', variant: 'success' });
}

async function handleFileSelected(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  clearPending();
  if (file.size > MAX_BACKUP_FILE_BYTES) {
    importError.value = 'Backup file exceeds maximum allowed size (5 MB).';
    return;
  }

  try {
    const text = await file.text();
    const parsed: unknown = JSON.parse(text);
    const validated = validateBackupPayload(parsed);
    if (!validated.ok) {
      importError.value = validated.error;
      return;
    }

    pendingRaw.value = parsed;
    pendingSummary.value = {
      drafts: validated.value.data.drafts.length,
      clients: validated.value.data.savedClients.length,
      exportedAt: validated.value.exportedAt.slice(0, 10),
    };
  } catch {
    importError.value = 'File is not valid JSON.';
  }
}

function applyImport(): void {
  if (!pendingRaw.value) return;
  const res = documentStore.importFullBackup(pendingRaw.value, strategy.value);
  if (!res.ok) {
    importError.value = res.message;
    return;
  }
  const writeRes = props.flushPersist?.();
  if (writeRes && writeRes.quotaExceeded) {
    importError.value =
      'Backup loaded into memory, but browser storage is full. Delete old drafts or compress logos before closing this tab.';
    return;
  }
  uiStore.refreshStorageQuota();
  close();
  uiStore.pushToast({
    text: `${res.message} (${res.draftsCount ?? 0} drafts, ${res.clientsCount ?? 0} clients)`,
    variant: 'success',
  });
}

defineExpose({ open, close });
</script>

<template>
  <dialog ref="dialogRef" class="app-dialog" closedby="any" :aria-labelledby="titleId">
    <header
      class="flex items-center justify-between gap-3 px-6 py-4 border-b shrink-0"
      style="border-color: var(--border-subtle)"
    >
      <div>
        <h2 :id="titleId" class="text-base font-semibold tracking-tight">Backup &amp; Restore</h2>
        <p class="text-xs" style="color: var(--text-secondary)">
          Portable JSON backup for switching devices without an account
        </p>
      </div>
      <button
        type="button"
        class="btn-ghost min-h-10 min-w-10"
        aria-label="Close backup dialog"
        @click="close"
      >
        ✕
      </button>
    </header>

    <div class="p-6 space-y-5 overflow-y-auto">
      <!-- Storage Quota Meter -->
      <section
        class="rounded-lg border p-4 space-y-2"
        style="background-color: var(--surface-elevated); border-color: var(--border-subtle)"
      >
        <div class="flex items-center justify-between text-xs font-medium">
          <span>Browser Storage Usage</span>
          <span class="tabular-nums">
            {{ formatBytes(uiStore.storageQuota.usedBytes) }} /
            {{ formatBytes(uiStore.storageQuota.estimatedLimitBytes) }}
            ({{ quotaPercent }}%)
          </span>
        </div>
        <div class="h-2 rounded-full overflow-hidden" style="background-color: var(--border-subtle)">
          <div
            class="h-full rounded-full transition-all"
            :style="{ width: `${Math.max(2, quotaPercent)}%`, backgroundColor: barColor }"
          />
        </div>
        <p class="text-[11px]" style="color: var(--text-secondary)">
          Currently storing {{ documentStore.drafts.length }} draft(s) and
          {{ profileStore.savedClients.length }} saved client(s) locally.
        </p>
      </section>

      <!-- Export -->
      <section class="space-y-2">
        <h3 class="text-sm font-semibold">Export Backup</h3>
        <p class="text-xs leading-relaxed" style="color: var(--text-secondary)">
          Downloads a single validated <code>.json</code> file containing your active document,
          drafts, business profile, compressed logo, and saved clients.
        </p>
        <button type="button" class="btn-primary w-full" @click="handleExport">
          Download JSON Backup
        </button>
      </section>

      <!-- Import -->
      <section class="space-y-3 border-t pt-5" style="border-color: var(--border-subtle)">
        <h3 class="text-sm font-semibold">Restore from JSON</h3>

        <input
          :id="fileInputId"
          ref="fileInputRef"
          type="file"
          accept="application/json,.json"
          class="sr-only"
          @change="handleFileSelected"
        />
        <button
          type="button"
          class="btn-secondary w-full border-dashed"
          @click="fileInputRef?.click()"
        >
          Choose Backup <code>.json</code> File…
        </button>

        <p v-if="importError" role="alert" class="text-xs font-medium" style="color: var(--status-danger)">
          {{ importError }}
        </p>

        <div
          v-if="pendingSummary"
          class="rounded-lg border p-4 space-y-3 text-xs"
          style="
            background-color: var(--brand-accent-soft);
            border-color: color-mix(in srgb, var(--brand-accent) 30%, transparent);
          "
        >
          <p class="font-semibold">
            Validated backup ready (exported {{ pendingSummary.exportedAt }})
          </p>
          <p style="color: var(--text-secondary)">
            Contains <strong>{{ pendingSummary.drafts }}</strong> draft(s) and
            <strong>{{ pendingSummary.clients }}</strong> saved client(s).
          </p>

          <fieldset class="space-y-2">
            <legend class="font-medium">Import mode</legend>
            <label class="flex items-start gap-2 cursor-pointer">
              <input v-model="strategy" type="radio" value="merge" class="mt-0.5" />
              <span>
                <strong>Merge</strong> — keep existing drafts and add/update newer entries from the backup.
              </span>
            </label>
            <label class="flex items-start gap-2 cursor-pointer">
              <input v-model="strategy" type="radio" value="replace" class="mt-0.5" />
              <span>
                <strong>Replace all</strong> — overwrite your current workspace, drafts, and clients with this backup.
              </span>
            </label>
          </fieldset>

          <div class="flex justify-end gap-2 pt-1">
            <button type="button" class="btn-ghost min-h-9 text-xs" @click="clearPending">
              Cancel
            </button>
            <button type="button" class="btn-primary min-h-9 text-xs" @click="applyImport">
              {{ strategy === 'replace' ? 'Replace All Data' : 'Merge Backup' }}
            </button>
          </div>
        </div>
      </section>
    </div>
  </dialog>
</template>
