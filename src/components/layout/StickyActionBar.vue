<script setup lang="ts">
import { ref } from 'vue';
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
const moreMenuRef = ref<HTMLDetailsElement | null>(null);

function runFromMenu(action: () => void): void {
  if (moreMenuRef.value) {
    moreMenuRef.value.open = false;
  }
  action();
}
</script>

<template>
  <nav
    aria-label="Document actions"
    class="sticky top-0 z-20 border-b px-4 py-2 sm:px-6 flex items-center justify-between gap-2 backdrop-blur-sm"
    style="
      background-color: color-mix(in srgb, var(--bg-surface) 92%, transparent);
      border-color: var(--border-hairline);
    "
  >
    <!-- Desktop: quiet ghost/text secondary controls -->
    <div class="hidden md:flex items-center gap-0.5 flex-wrap">
      <button type="button" class="btn-ghost" @click="emit('saveDraft')">
        Save Draft
      </button>

      <button type="button" class="btn-ghost" @click="emit('openDrafts')">
        Drafts
        <span class="tabular-data text-[0.6875rem]" style="color: var(--text-secondary)">
          {{ documentStore.drafts.length }}
        </span>
      </button>

      <button type="button" class="btn-ghost" @click="emit('openClients')">
        Clients
        <span class="tabular-data text-[0.6875rem]" style="color: var(--text-secondary)">
          {{ profileStore.savedClients.length }}
        </span>
      </button>

      <button type="button" class="btn-ghost" @click="emit('openBackup')">
        Backup
      </button>

      <span
        aria-hidden="true"
        class="mx-1 h-4 w-px"
        style="background-color: var(--border-hairline)"
      />

      <button
        type="button"
        class="btn-ghost"
        :style="
          documentStore.activeDocument.isSample
            ? { color: 'var(--accent-active)', fontWeight: 600 }
            : undefined
        "
        @click="emit('clearBlank')"
      >
        {{ documentStore.activeDocument.isSample ? 'Clear & Start Blank' : 'New Blank' }}
      </button>

      <button
        v-if="documentStore.activeDocument.mode === 'quotation'"
        type="button"
        class="btn-ghost font-semibold"
        style="color: var(--accent-active)"
        @click="emit('convertToInvoice')"
      >
        Convert to Invoice →
      </button>
    </div>

    <!-- Mobile / Tablet: compact More menu + primary Save shortcut -->
    <div class="flex md:hidden items-center gap-1">
      <button type="button" class="btn-ghost text-xs font-medium" @click="emit('saveDraft')">
        Save
      </button>

      <details ref="moreMenuRef" class="more-menu relative">
        <summary class="btn-ghost text-xs font-medium">
          More
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            fill="currentColor"
            class="w-3.5 h-3.5"
          >
            <path
              fill-rule="evenodd"
              d="M4.22 6.22a.75.75 0 0 1 1.06 0L8 8.94l2.72-2.72a.75.75 0 1 1 1.06 1.06l-3.25 3.25a.75.75 0 0 1-1.06 0L4.22 7.28a.75.75 0 0 1 0-1.06Z"
              clip-rule="evenodd"
            />
          </svg>
        </summary>

        <div
          class="absolute left-0 mt-1.5 w-48 rounded-lg border py-1 z-30 shadow-lg"
          style="background-color: var(--bg-surface); border-color: var(--border-hairline)"
        >
          <button
            type="button"
            class="w-full min-h-11 px-3 text-left text-sm flex items-center justify-between cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
            style="color: var(--text-primary)"
            @click="runFromMenu(() => emit('openDrafts'))"
          >
            <span>Drafts</span>
            <span class="tabular-data text-xs" style="color: var(--text-secondary)">
              {{ documentStore.drafts.length }}
            </span>
          </button>
          <button
            type="button"
            class="w-full min-h-11 px-3 text-left text-sm flex items-center justify-between cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
            style="color: var(--text-primary)"
            @click="runFromMenu(() => emit('openClients'))"
          >
            <span>Saved Clients</span>
            <span class="tabular-data text-xs" style="color: var(--text-secondary)">
              {{ profileStore.savedClients.length }}
            </span>
          </button>
          <button
            type="button"
            class="w-full min-h-11 px-3 text-left text-sm cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
            style="color: var(--text-primary)"
            @click="runFromMenu(() => emit('openBackup'))"
          >
            Backup &amp; Restore
          </button>
          <button
            v-if="documentStore.activeDocument.mode === 'quotation'"
            type="button"
            class="w-full min-h-11 px-3 text-left text-sm font-medium cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
            style="color: var(--accent-active)"
            @click="runFromMenu(() => emit('convertToInvoice'))"
          >
            Convert to Invoice
          </button>
          <div class="my-1 border-t" style="border-color: var(--border-hairline)" />
          <button
            type="button"
            class="w-full min-h-11 px-3 text-left text-sm cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
            style="color: var(--text-secondary)"
            @click="runFromMenu(() => emit('clearBlank'))"
          >
            {{ documentStore.activeDocument.isSample ? 'Clear & Start Blank' : 'New Blank' }}
          </button>
        </div>
      </details>
    </div>

    <!-- Primary Export Actions (Lead Hierarchy) -->
    <div class="flex items-center gap-2 ml-auto">
      <button
        type="button"
        class="btn-secondary"
        :disabled="uiStore.isExportingPdf"
        @click="emit('downloadPdf')"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4 shrink-0">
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
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4 shrink-0">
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
