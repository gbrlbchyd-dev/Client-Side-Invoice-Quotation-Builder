<script setup lang="ts">
import { computed } from 'vue';
import { useDocumentStore } from '../../stores/useDocumentStore';
import { useUiStore } from '../../stores/useUiStore';

const documentStore = useDocumentStore();
const uiStore = useUiStore();

const themeLabel = computed(() => {
  if (uiStore.themeMode === 'system') return 'System';
  return uiStore.themeMode === 'dark' ? 'Dark' : 'Light';
});
</script>

<template>
  <header
    class="border-b px-4 py-3 sm:px-6 flex flex-wrap items-center justify-between gap-3"
    style="background-color: var(--bg-surface); border-color: var(--border-hairline)"
  >
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1 min-w-0">
      <div class="flex items-center gap-2">
        <h1 class="text-base font-semibold leading-none" style="color: var(--text-primary)">
          LedgerCraft
        </h1>
        <span
          v-if="documentStore.activeDocument.isSample"
          class="tabular-data text-[0.6875rem] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded"
          style="background-color: var(--bg-subtle); color: var(--text-secondary)"
        >
          Sample
        </span>
      </div>

      <p
        class="text-xs flex items-center gap-1.5"
        style="color: var(--text-secondary)"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          stroke-width="1.35"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="w-3.5 h-3.5 shrink-0"
          style="color: var(--text-secondary)"
        >
          <rect x="3" y="7" width="10" height="6.5" rx="1.25" />
          <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
        </svg>
        <span class="truncate">Your data never leaves this browser</span>
      </p>
    </div>

    <div class="flex items-center gap-2 sm:gap-3">
      <!-- Restrained dual-mode segmented control -->
      <div
        role="group"
        aria-label="Document type"
        class="inline-flex rounded-md p-0.5 border"
        style="background-color: var(--bg-subtle); border-color: var(--border-hairline)"
      >
        <button
          type="button"
          class="min-h-11 sm:min-h-8 px-3 rounded-[0.3rem] text-xs sm:text-sm font-medium cursor-pointer transition-colors"
          :aria-pressed="documentStore.activeDocument.mode === 'invoice'"
          :style="
            documentStore.activeDocument.mode === 'invoice'
              ? {
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  boxShadow: '0 1px 2px rgb(20 20 19 / 0.08)',
                }
              : { color: 'var(--text-secondary)' }
          "
          @click="documentStore.setMode('invoice')"
        >
          Invoice
        </button>
        <button
          type="button"
          class="min-h-11 sm:min-h-8 px-3 rounded-[0.3rem] text-xs sm:text-sm font-medium cursor-pointer transition-colors"
          :aria-pressed="documentStore.activeDocument.mode === 'quotation'"
          :style="
            documentStore.activeDocument.mode === 'quotation'
              ? {
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  boxShadow: '0 1px 2px rgb(20 20 19 / 0.08)',
                }
              : { color: 'var(--text-secondary)' }
          "
          @click="documentStore.setMode('quotation')"
        >
          Quotation
        </button>
      </div>

      <button
        type="button"
        class="btn-ghost min-h-11 px-2.5 text-xs sm:text-sm"
        :aria-label="`Switch workspace theme (current: ${themeLabel})`"
        :title="`Theme: ${themeLabel} — click to cycle System / Dark / Light`"
        @click="uiStore.cycleThemeMode()"
      >
        <svg
          v-if="uiStore.themeMode === 'dark'"
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="currentColor"
          class="w-4 h-4 shrink-0"
        >
          <path
            fill-rule="evenodd"
            d="M7.455 2.004a.75.75 0 0 1 .26.77 7 7 0 0 0 9.958 7.967.75.75 0 0 1 1.067.853A8.5 8.5 0 1 1 6.647 1.921a.75.75 0 0 1 .808.083Z"
            clip-rule="evenodd"
          />
        </svg>
        <svg
          v-else-if="uiStore.themeMode === 'light'"
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="currentColor"
          class="w-4 h-4 shrink-0"
        >
          <path
            d="M10 2a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5A.75.75 0 0 1 10 2ZM10 15a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5A.75.75 0 0 1 10 15ZM10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM15.657 5.404a.75.75 0 1 0-1.06-1.06l-1.061 1.06a.75.75 0 0 0 1.06 1.06l1.06-1.06ZM6.464 14.596a.75.75 0 1 0-1.06-1.06l-1.06 1.06a.75.75 0 0 0 1.06 1.06l1.06-1.06ZM18 10a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 18 10ZM5 10a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 5 10ZM14.596 15.657a.75.75 0 0 0 1.06-1.06l-1.06-1.061a.75.75 0 1 0-1.06 1.06l1.06 1.06ZM5.404 6.464a.75.75 0 0 0 1.06-1.06l-1.06-1.06a.75.75 0 1 0-1.061 1.06l1.06 1.06Z"
          />
        </svg>
        <svg
          v-else
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="currentColor"
          class="w-4 h-4 shrink-0"
        >
          <path
            fill-rule="evenodd"
            d="M2 4.25A2.25 2.25 0 0 1 4.25 2h11.5A2.25 2.25 0 0 1 18 4.25v8.5A2.25 2.25 0 0 1 15.75 15h-3.105a3.501 3.501 0 0 0 1.1 1.677A.75.75 0 0 1 13.26 18H6.74a.75.75 0 0 1-.484-1.323A3.501 3.501 0 0 0 7.355 15H4.25A2.25 2.25 0 0 1 2 12.75v-8.5Zm1.5 0a.75.75 0 0 1 .75-.75h11.5a.75.75 0 0 1 .75.75v7.5a.75.75 0 0 1-.75.75H4.25a.75.75 0 0 1-.75-.75v-7.5Z"
            clip-rule="evenodd"
          />
        </svg>
        <span class="hidden sm:inline">{{ themeLabel }}</span>
      </button>
    </div>
  </header>
</template>
