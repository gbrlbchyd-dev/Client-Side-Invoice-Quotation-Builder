<script setup lang="ts">
import { ref } from 'vue';
import EditorWorkspace from './components/editor/EditorWorkspace.vue';
import AppHeader from './components/layout/AppHeader.vue';
import MobileTabSwitcher from './components/layout/MobileTabSwitcher.vue';
import QuotaWarningBanner from './components/layout/QuotaWarningBanner.vue';
import StickyActionBar from './components/layout/StickyActionBar.vue';
import PreviewPane from './components/preview/PreviewPane.vue';
import { useDebouncedPersist } from './composables/useDebouncedPersist';
import { useDocumentStore } from './stores/useDocumentStore';
import { useUiStore } from './stores/useUiStore';
import { downloadJsonBackup } from './utils/backupSchema';
import { getTodayIsoDate, sanitizeFilename } from './utils/formatting';
import { downloadDocumentPdf, printDocument } from './utils/pdfExport';

useDebouncedPersist();

const documentStore = useDocumentStore();
const uiStore = useUiStore();
const previewPaneRef = ref<InstanceType<typeof PreviewPane> | null>(null);

function handleSaveDraft(): void {
  const saved = documentStore.saveCurrentAsDraft();
  uiStore.pushToast({
    text: `Saved draft ${saved.documentNumber}.`,
    variant: 'success',
  });
}

function handleExportBackup(): void {
  const payload = documentStore.exportFullBackup();
  downloadJsonBackup(payload, `ledgercraft-backup-${sanitizeFilename(getTodayIsoDate())}.json`);
  uiStore.pushToast({
    text: 'JSON backup downloaded.',
    variant: 'success',
  });
}

function handleClearBlank(): void {
  documentStore.clearToBlank();
  uiStore.pushToast({
    text: 'Started a blank document.',
    variant: 'info',
    durationMs: 5000,
    action: {
      label: 'Undo',
      handler: () => {
        documentStore.undoLastDeletion();
      },
    },
  });
}

function handlePrint(): void {
  printDocument(documentStore.activeDocument);
}

async function handleDownloadPdf(): Promise<void> {
  const sheetEl = previewPaneRef.value?.getSheetElement();
  if (!sheetEl) {
    uiStore.pushToast({
      text: 'Switch to Live Preview first, or use Print → Save as PDF.',
      variant: 'warning',
    });
    return;
  }

  uiStore.setExportingPdf(true);
  const result = await downloadDocumentPdf(sheetEl, documentStore.activeDocument);
  uiStore.setExportingPdf(false);

  if (result.ok) {
    uiStore.pushToast({
      text: `Downloaded ${result.filename ?? 'PDF'}.`,
      variant: 'success',
    });
  } else {
    uiStore.pushToast({
      text: result.error ?? 'PDF download failed. Use Print → Save as PDF.',
      variant: 'error',
      durationMs: 7000,
    });
  }
}

function notifyUpcoming(feature: string): void {
  uiStore.pushToast({
    text: `${feature} arrives in Phase 6.`,
    variant: 'info',
  });
}
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <div class="no-print">
      <AppHeader />
    </div>
    <div class="no-print">
      <StickyActionBar
        @save-draft="handleSaveDraft"
        @open-drafts="notifyUpcoming('Drafts manager dialog')"
        @open-clients="notifyUpcoming('Saved clients dialog')"
        @open-backup="handleExportBackup"
        @clear-blank="handleClearBlank"
        @download-pdf="handleDownloadPdf"
        @print="handlePrint"
      />
    </div>
    <div class="no-print">
      <QuotaWarningBanner @export-backup="handleExportBackup" />
    </div>
    <div class="no-print">
      <MobileTabSwitcher />
    </div>

    <!-- Responsive Split-Screen Workspace (>=1024px) / Tabbed (<1024px) -->
    <main
      class="workspace-main flex-1 mx-auto w-full max-w-[1600px] px-4 py-4 sm:px-6 lg:py-6 grid gap-6 lg:grid-cols-[minmax(420px,1fr)_minmax(440px,1.12fr)] items-start"
    >
      <!-- Left Editor Column -->
      <section
        id="workspace-panel-edit"
        role="tabpanel"
        aria-labelledby="workspace-tab-edit"
        :class="[uiStore.mobileTab === 'edit' ? 'block' : 'hidden', 'lg:block min-w-0']"
      >
        <EditorWorkspace @open-clients="notifyUpcoming('Saved clients dialog')" />
      </section>

      <!-- Right Live Preview Column (isolated crisp white paper surface) -->
      <section
        id="workspace-panel-preview"
        role="tabpanel"
        aria-labelledby="workspace-tab-preview"
        aria-label="Live printable document preview"
        :class="[
          uiStore.mobileTab === 'preview' ? 'block' : 'hidden',
          'lg:block lg:sticky lg:top-20 min-w-0',
        ]"
      >
        <PreviewPane ref="previewPaneRef" />
      </section>
    </main>

    <!-- Temporary inline notification stack until Phase 6 upgrades to popover="manual" ToastRegion -->
    <div
      v-if="uiStore.toasts.length > 0"
      role="region"
      aria-label="Notifications"
      class="no-print fixed bottom-4 right-4 z-30 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)]"
    >
      <div
        v-for="toast in uiStore.toasts"
        :key="toast.id"
        role="status"
        class="rounded-lg border px-4 py-3 shadow-lg flex items-center justify-between gap-3 text-sm"
        style="
          background-color: var(--surface-panel);
          border-color: var(--border-strong);
          color: var(--text-primary);
        "
      >
        <span>{{ toast.text }}</span>
        <div class="flex items-center gap-1.5 shrink-0">
          <button
            v-if="toast.action"
            type="button"
            class="btn-ghost min-h-8 text-xs font-semibold underline"
            style="color: var(--brand-accent)"
            @click="
              toast.action.handler();
              uiStore.dismissToast(toast.id);
            "
          >
            {{ toast.action.label }}
          </button>
          <button
            type="button"
            class="btn-ghost min-h-8 min-w-8 px-1.5 text-xs"
            aria-label="Dismiss notification"
            @click="uiStore.dismissToast(toast.id)"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
