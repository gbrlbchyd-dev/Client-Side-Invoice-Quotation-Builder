<script setup lang="ts">
import { nextTick, ref } from 'vue';
import EditorWorkspace from './components/editor/EditorWorkspace.vue';
import AppHeader from './components/layout/AppHeader.vue';
import MobileTabSwitcher from './components/layout/MobileTabSwitcher.vue';
import QuotaWarningBanner from './components/layout/QuotaWarningBanner.vue';
import StickyActionBar from './components/layout/StickyActionBar.vue';
import BackupRestoreDialog from './components/overlays/BackupRestoreDialog.vue';
import ConfirmDialog from './components/overlays/ConfirmDialog.vue';
import DraftsDrawerDialog from './components/overlays/DraftsDrawerDialog.vue';
import SavedClientsDialog from './components/overlays/SavedClientsDialog.vue';
import ToastRegion from './components/overlays/ToastRegion.vue';
import PreviewPane from './components/preview/PreviewPane.vue';
import { useDebouncedPersist } from './composables/useDebouncedPersist';
import { useDocumentStore } from './stores/useDocumentStore';
import { useUiStore } from './stores/useUiStore';
import { downloadDocumentPdf, printDocument, type PdfDownloadResult } from './utils/pdfExport';

const { flushNow } = useDebouncedPersist();

const documentStore = useDocumentStore();
const uiStore = useUiStore();

const previewPaneRef = ref<InstanceType<typeof PreviewPane> | null>(null);
const draftsDialogRef = ref<InstanceType<typeof DraftsDrawerDialog> | null>(null);
const clientsDialogRef = ref<InstanceType<typeof SavedClientsDialog> | null>(null);
const backupDialogRef = ref<InstanceType<typeof BackupRestoreDialog> | null>(null);
const confirmBlankDialogRef = ref<InstanceType<typeof ConfirmDialog> | null>(null);

function handleSaveDraft(): void {
  const saved = documentStore.saveCurrentAsDraft();
  uiStore.pushToast({
    text: `Saved draft ${saved.documentNumber}.`,
    variant: 'success',
  });
}

function executeClearBlank(): void {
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

function handleClearBlankRequest(): void {
  // Sample invoice clears immediately with 5-second undo; user-edited docs ask confirmation first.
  if (documentStore.activeDocument.isSample) {
    executeClearBlank();
    return;
  }
  confirmBlankDialogRef.value?.open();
}

function handleConvertActiveQuotation(): void {
  const originalNum = documentStore.activeDocument.documentNumber;
  const inv = documentStore.convertQuotationToInvoice();
  if (!inv) return;
  uiStore.pushToast({
    text: `Converted ${originalNum} to invoice ${inv.documentNumber}.`,
    variant: 'success',
  });
}

function handlePrint(): void {
  printDocument(documentStore.activeDocument);
}

function waitForPaint(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => resolve());
    });
  });
}

async function handleDownloadPdf(): Promise<void> {
  let sheetEl = previewPaneRef.value?.getSheetElement() ?? null;
  if (sheetEl && sheetEl.offsetParent === null && uiStore.mobileTab === 'edit') {
    // On <1024px viewports the preview panel is display:none; reveal it so html2canvas renders real dimensions.
    uiStore.setMobileTab('preview');
    await nextTick();
    await waitForPaint();
    sheetEl = previewPaneRef.value?.getSheetElement() ?? null;
  }
  if (!sheetEl || sheetEl.offsetParent === null) {
    uiStore.pushToast({
      text: 'Switch to Live Preview first, or use Print → Save as PDF.',
      variant: 'warning',
    });
    return;
  }

  uiStore.setExportingPdf(true);
  let result: PdfDownloadResult;
  try {
    result = await downloadDocumentPdf(sheetEl, documentStore.activeDocument);
  } catch (err) {
    console.error('[LedgerCraft PDF]', err);
    result = {
      ok: false,
      error:
        err instanceof Error
          ? `${err.message} — use Print → Save as PDF for crisp vector output.`
          : 'PDF download failed. Use Print → Save as PDF for crisp vector output.',
    };
  } finally {
    uiStore.setExportingPdf(false);
  }

  if (result.ok) {
    uiStore.pushToast({
      text: `Downloaded ${result.filename ?? 'PDF'}.`,
      variant: 'success',
    });
  } else {
    uiStore.pushToast({
      text: result.error ?? 'PDF download failed. Use Print → Save as PDF.',
      variant: 'error',
      durationMs: 9000,
      action: {
        label: 'Print / Save PDF',
        handler: () => handlePrint(),
      },
    });
  }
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
        @open-drafts="draftsDialogRef?.open()"
        @open-clients="clientsDialogRef?.open()"
        @open-backup="backupDialogRef?.open()"
        @clear-blank="handleClearBlankRequest"
        @convert-to-invoice="handleConvertActiveQuotation"
        @download-pdf="handleDownloadPdf"
        @print="handlePrint"
      />
    </div>
    <div class="no-print">
      <QuotaWarningBanner @export-backup="backupDialogRef?.open()" />
    </div>
    <div class="no-print">
      <MobileTabSwitcher />
    </div>

    <!-- Responsive Split-Screen Workspace (>=1024px) / Tabbed (<1024px) -->
    <main
      class="workspace-main flex-1 mx-auto w-full max-w-[1600px] px-4 py-4 sm:px-6 lg:py-6 grid gap-6 lg:grid-cols-[minmax(420px,1fr)_minmax(440px,1.12fr)] items-start"
    >
      <section
        id="workspace-panel-edit"
        role="tabpanel"
        aria-labelledby="workspace-tab-edit"
        :class="[uiStore.mobileTab === 'edit' ? 'block' : 'hidden', 'lg:block min-w-0']"
      >
        <EditorWorkspace @open-clients="clientsDialogRef?.open()" />
      </section>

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

    <!-- Native <dialog> Overlays -->
    <DraftsDrawerDialog ref="draftsDialogRef" />
    <SavedClientsDialog ref="clientsDialogRef" />
    <BackupRestoreDialog ref="backupDialogRef" :flush-persist="() => flushNow(true)" />
    <ConfirmDialog
      ref="confirmBlankDialogRef"
      title="Start a blank document?"
      message="Your current edits will be replaced by a blank document. Tip: Save a draft first if you want to keep it — you'll also have 5 seconds to undo."
      confirm-label="Start Blank"
      cancel-label="Keep Editing"
      :destructive="true"
      @confirm="executeClearBlank"
    />

    <!-- Top Layer popover="manual" Undo Toast Region -->
    <ToastRegion />
  </div>
</template>
