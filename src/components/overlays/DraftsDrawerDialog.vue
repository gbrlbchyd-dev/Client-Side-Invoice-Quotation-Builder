<script setup lang="ts">
import { ref, useId } from 'vue';
import { useDocumentStore } from '../../stores/useDocumentStore';
import { useUiStore } from '../../stores/useUiStore';
import type { DocumentMode, DocumentModel } from '../../types/document';
import { calculateDocumentTotals } from '../../utils/calculations';
import { formatCurrency, formatDateDisplay } from '../../utils/formatting';

const titleId = useId();
const searchId = useId();
const dialogRef = ref<HTMLDialogElement | null>(null);
const inlineUndoMessage = ref<string | null>(null);

const documentStore = useDocumentStore();
const uiStore = useUiStore();

const filters: readonly { value: 'all' | DocumentMode; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'invoice', label: 'Invoices' },
  { value: 'quotation', label: 'Quotations' },
];

function open(): void {
  const el = dialogRef.value;
  if (!el || el.open) return;
  inlineUndoMessage.value = null;
  el.returnValue = '';
  el.showModal();
}

function close(): void {
  dialogRef.value?.close();
}

function handleClose(): void {
  const el = dialogRef.value;
  if (!el) return;
  el.returnValue = '';
  inlineUndoMessage.value = null;
}

function draftTotalFormatted(draft: DocumentModel): string {
  const totals = calculateDocumentTotals(draft);
  return formatCurrency(totals.grandTotalMinor, draft.currencyCode);
}

function handleSaveCurrent(): void {
  const saved = documentStore.saveCurrentAsDraft();
  inlineUndoMessage.value = `Saved ${saved.documentNumber}.`;
}

function handleLoad(draft: DocumentModel): void {
  documentStore.loadDraft(draft.id);
  close();
  uiStore.pushToast({ text: `Loaded ${draft.documentNumber}.`, variant: 'info' });
}

function handleDuplicate(draft: DocumentModel): void {
  const copy = documentStore.duplicateDraft(draft.id);
  if (copy) {
    inlineUndoMessage.value = `Duplicated as ${copy.documentNumber}.`;
  }
}

function handleConvert(draft: DocumentModel): void {
  const inv = documentStore.convertQuotationToInvoice(draft.id);
  if (!inv) return;
  close();
  uiStore.pushToast({
    text: `Converted ${draft.documentNumber} to invoice ${inv.documentNumber}.`,
    variant: 'success',
  });
}

function handleDelete(draft: DocumentModel): void {
  const deleted = documentStore.deleteDraft(draft.id);
  if (!deleted) return;
  // Keep undo feedback inline inside the active modal dialog rather than behind it.
  inlineUndoMessage.value = `Deleted ${deleted.documentNumber}.`;
}

function handleInlineUndo(): void {
  if (documentStore.undoLastDeletion()) {
    inlineUndoMessage.value = 'Draft restored.';
  }
}

defineExpose({ open, close });
</script>

<template>
  <dialog
    ref="dialogRef"
    class="app-dialog app-dialog--drawer"
    closedby="any"
    :aria-labelledby="titleId"
    @close="handleClose"
  >
    <header
      class="flex items-center justify-between gap-3 px-5 py-4 border-b shrink-0"
      style="border-color: var(--border-subtle)"
    >
      <div>
        <h2 :id="titleId" class="text-base font-semibold tracking-tight">Saved Drafts</h2>
        <p class="text-xs" style="color: var(--text-secondary)">
          {{ documentStore.drafts.length }} stored locally in this browser
        </p>
      </div>
      <button
        type="button"
        class="btn-ghost min-h-10 min-w-10"
        aria-label="Close drafts drawer"
        @click="close"
      >
        ✕
      </button>
    </header>

    <div class="px-5 py-3 border-b space-y-3 shrink-0" style="border-color: var(--border-subtle)">
      <div class="flex gap-2">
        <label :for="searchId" class="sr-only">Search drafts</label>
        <input
          :id="searchId"
          v-model="documentStore.searchQuery"
          type="search"
          class="field-input"
          autofocus
          placeholder="Search number, label, or client…"
        />
        <button type="button" class="btn-secondary min-h-10 shrink-0 text-xs" @click="handleSaveCurrent">
          Save Current
        </button>
      </div>

      <div class="flex items-center gap-1.5" role="group" aria-label="Filter drafts by type">
        <button
          v-for="filter in filters"
          :key="filter.value"
          type="button"
          class="min-h-8 px-3 rounded-full text-xs font-medium cursor-pointer border transition-colors"
          :aria-pressed="documentStore.modeFilter === filter.value"
          :style="
            documentStore.modeFilter === filter.value
              ? {
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--brand-accent-ink)',
                  borderColor: 'transparent',
                }
              : {
                  backgroundColor: 'var(--surface-elevated)',
                  color: 'var(--text-secondary)',
                  borderColor: 'var(--border-subtle)',
                }
          "
          @click="documentStore.modeFilter = filter.value"
        >
          {{ filter.label }}
        </button>
      </div>

      <div
        v-if="inlineUndoMessage"
        role="status"
        class="rounded-lg border px-3 py-2 text-xs flex items-center justify-between gap-2"
        style="
          background-color: var(--brand-accent-soft);
          border-color: color-mix(in srgb, var(--brand-accent) 30%, transparent);
          color: var(--text-primary);
        "
      >
        <span>{{ inlineUndoMessage }}</span>
        <button
          v-if="documentStore.undoSnapshot?.kind === 'draft'"
          type="button"
          class="font-semibold underline cursor-pointer"
          style="color: var(--brand-accent)"
          @click="handleInlineUndo"
        >
          Undo
        </button>
      </div>
    </div>

    <div class="flex-1 overflow-y-auto p-5 space-y-3">
      <div
        v-if="documentStore.filteredDrafts.length === 0"
        class="rounded-lg border border-dashed p-8 text-center space-y-2"
        style="border-color: var(--border-strong); background-color: var(--surface-elevated)"
      >
        <p class="text-sm font-medium">
          {{ documentStore.drafts.length === 0 ? 'No saved drafts yet' : 'No matching drafts' }}
        </p>
        <p class="text-xs" style="color: var(--text-secondary)">
          {{
            documentStore.drafts.length === 0
              ? 'Save your active invoice or quotation to duplicate, filter, or convert later.'
              : 'Try clearing your search term or switching the type filter.'
          }}
        </p>
      </div>

      <article
        v-for="draft in documentStore.filteredDrafts"
        :key="draft.id"
        class="rounded-lg border p-4 space-y-3"
        :style="{
          backgroundColor: 'var(--surface-elevated)',
          borderColor:
            draft.id === documentStore.activeDocument.id
              ? 'var(--brand-accent)'
              : 'var(--border-subtle)',
        }"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0 space-y-0.5">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-mono text-xs font-bold">{{ draft.documentNumber }}</span>
              <span
                class="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                style="
                  background-color: var(--surface-panel);
                  color: var(--text-secondary);
                  border: 1px solid var(--border-subtle);
                "
              >
                {{ draft.mode }}
              </span>
              <span
                v-if="draft.convertedFromId"
                class="text-[10px] font-medium"
                style="color: var(--brand-accent)"
              >
                From quotation
              </span>
            </div>
            <p class="text-sm font-semibold truncate">
              {{ draft.title || draft.client.company || draft.client.name || 'Untitled document' }}
            </p>
            <p class="text-xs truncate" style="color: var(--text-secondary)">
              {{ draft.client.company || draft.client.name || 'No client yet' }} ·
              {{ formatDateDisplay(draft.issueDate, draft.dateDisplayFormat) }}
            </p>
          </div>
          <p class="text-sm font-bold tabular-nums shrink-0">
            {{ draftTotalFormatted(draft) }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t" style="border-color: var(--border-subtle)">
          <button type="button" class="btn-secondary min-h-11 sm:min-h-9 px-3 text-xs" @click="handleLoad(draft)">
            Open
          </button>
          <button type="button" class="btn-ghost min-h-11 sm:min-h-9 text-xs" @click="handleDuplicate(draft)">
            Duplicate
          </button>
          <button
            v-if="draft.mode === 'quotation'"
            type="button"
            class="btn-ghost min-h-11 sm:min-h-9 text-xs font-semibold"
            style="color: var(--brand-accent)"
            @click="handleConvert(draft)"
          >
            Convert to Invoice
          </button>
          <button
            type="button"
            class="btn-ghost min-h-11 sm:min-h-9 text-xs ml-auto"
            style="color: var(--status-danger)"
            @click="handleDelete(draft)"
          >
            Delete
          </button>
        </div>
      </article>
    </div>
  </dialog>
</template>
