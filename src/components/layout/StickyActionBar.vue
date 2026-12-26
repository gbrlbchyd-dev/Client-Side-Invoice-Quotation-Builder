<script setup lang="ts">
import { useDocumentStore } from '../../stores/useDocumentStore';
import { useProfileStore } from '../../stores/useProfileStore';
import { useUiStore } from '../../stores/useUiStore';

const emit = defineEmits<{
  print: [];
  downloadPdf: [];
  saveDraft: [];
  openDrafts: [];
  openClients: [];
  openBackup: [];
  clearBlank: [];
  convertToInvoice: [];
}>();

const documentStore = useDocumentStore();
const profileStore = useProfileStore();
const uiStore = useUiStore();
</script>

<template>
  <nav
    aria-label="Document actions"
    class="sticky top-0 z-20 border-b px-4 py-2 sm:px-6 flex flex-wrap items-center justify-between gap-2 backdrop-blur-sm"
    style="
      background-color: color-mix(in srgb, var(--surface-panel) 94%, transparent);
      border-color: var(--border-subtle);
    "
  >
    <div class="flex flex-wrap items-center gap-2">
      <button type="button" class="btn-secondary" @click="emit('saveDraft')">
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
          <path
            d="M3 3.5A1.5 1.5 0 0 1 4.5 2h7.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V16.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 16.5v-13Z"
          />
        </svg>
        Save Draft
      </button>

      <button type="button" class="btn-secondary" @click="emit('openDrafts')">
        Drafts
        <span
          class="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-[11px] font-semibold"
          style="background-color: var(--surface-elevated); color: var(--text-primary)"
        >
          {{ documentStore.drafts.length }}
        </span>
      </button>

      <button type="button" class="btn-secondary hidden sm:inline-flex" @click="emit('openClients')">
        Clients
        <span
          class="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-[11px] font-semibold"
          style="background-color: var(--surface-elevated); color: var(--text-primary)"
        >
          {{ profileStore.savedClients.length }}
        </span>
      </button>

      <button type="button" class="btn-ghost" @click="emit('openBackup')">
        Backup
      </button>

      <button
        v-if="documentStore.activeDocument.mode === 'quotation'"
        type="button"
        class="btn-secondary text-xs font-semibold"
        style="
          color: var(--brand-accent);
          border-color: color-mix(in srgb, var(--brand-accent) 45%, transparent);
          background-color: var(--brand-accent-soft);
        "
        @click="emit('convertToInvoice')"
      >
        Convert to Invoice
      </button>

      <button
        type="button"
        class="btn-ghost"
        :style="
          documentStore.activeDocument.isSample
            ? { color: 'var(--brand-accent)', fontWeight: 600 }
            : undefined
        "
        @click="emit('clearBlank')"
      >
        {{ documentStore.activeDocument.isSample ? 'Clear & Start Blank' : 'New Blank' }}
      </button>
    </div>

    <div class="flex items-center gap-2 ml-auto">
      <button
        type="button"
        class="btn-secondary"
        :disabled="uiStore.isExportingPdf"
        @click="emit('downloadPdf')"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
          <path
            d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z"
          />
          <path
            d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z"
          />
        </svg>
        <span class="hidden sm:inline">{{
          uiStore.isExportingPdf ? 'Exporting…' : 'Download PDF'
        }}</span>
        <span class="sm:hidden">PDF</span>
      </button>

      <button type="button" class="btn-primary" @click="emit('print')">
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
          <path
            fill-rule="evenodd"
            d="M5 2.75C5 1.784 5.784 1 6.75 1h6.5c.966 0 1.75.784 1.75 1.75v3.552c.377.046.752.097 1.126.153A2.212 2.212 0 0 1 18 8.653v4.097A2.25 2.25 0 0 1 15.75 15h-.241l.305 1.984A1.75 1.75 0 0 1 14.084 19H5.915a1.75 1.75 0 0 1-1.73-2.016L4.492 15H4.25A2.25 2.25 0 0 1 2 12.75V8.653c0-1.082.775-2.034 1.874-2.198.374-.056.75-.107 1.126-.153V2.75Zm1.5 0v3.379a49.71 49.71 0 0 1 7 0V2.75a.25.25 0 0 0-.25-.25h-6.5a.25.25 0 0 0-.25.25Zm-1.028 13.75-.272 1.766a.25.25 0 0 0 .247.234h9.106a.25.25 0 0 0 .247-.234L14.528 16.5H5.472Z"
            clip-rule="evenodd"
          />
        </svg>
        Print
      </button>
    </div>
  </nav>
</template>
