<script setup lang="ts">
import { computed } from 'vue';
import EditorWorkspace from './components/editor/EditorWorkspace.vue';
import AppHeader from './components/layout/AppHeader.vue';
import MobileTabSwitcher from './components/layout/MobileTabSwitcher.vue';
import QuotaWarningBanner from './components/layout/QuotaWarningBanner.vue';
import StickyActionBar from './components/layout/StickyActionBar.vue';
import { useDebouncedPersist } from './composables/useDebouncedPersist';
import { useDocumentStore } from './stores/useDocumentStore';
import { useUiStore } from './stores/useUiStore';
import { downloadJsonBackup } from './utils/backupSchema';
import { formatCurrency, formatDateDisplay, getTodayIsoDate, sanitizeFilename } from './utils/formatting';

useDebouncedPersist();

const documentStore = useDocumentStore();
const uiStore = useUiStore();

const lineNetMap = computed(() => {
  const map = new Map<string, number>();
  for (const res of documentStore.totals.lineResults) {
    map.set(res.id, res.netMinor);
  }
  return map;
});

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
  window.print();
}

function notifyUpcoming(feature: string): void {
  uiStore.pushToast({
    text: `${feature} arrives in the next build phase.`,
    variant: 'info',
  });
}

function formattedMoney(minor: number): string {
  return formatCurrency(minor, documentStore.activeDocument.currencyCode);
}

function formattedDate(iso: string): string {
  return formatDateDisplay(iso, documentStore.activeDocument.dateDisplayFormat);
}
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <AppHeader />
    <StickyActionBar
      @save-draft="handleSaveDraft"
      @open-drafts="notifyUpcoming('Drafts manager dialog')"
      @open-clients="notifyUpcoming('Saved clients dialog')"
      @open-backup="handleExportBackup"
      @clear-blank="handleClearBlank"
      @download-pdf="notifyUpcoming('Direct PDF download')"
      @print="handlePrint"
    />
    <QuotaWarningBanner @export-backup="handleExportBackup" />
    <MobileTabSwitcher />

    <!-- Responsive Split-Screen Workspace (>=1024px) / Tabbed (<1024px) -->
    <main
      class="flex-1 mx-auto w-full max-w-[1600px] px-4 py-4 sm:px-6 lg:py-6 grid gap-6 lg:grid-cols-[minmax(440px,1fr)_minmax(420px,1.05fr)] items-start"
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
        <div class="paper-sheet rounded-xl border border-slate-300 shadow-lg p-6 sm:p-10 space-y-6">
          <header class="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div class="space-y-1 min-w-0">
              <img
                v-if="documentStore.activeDocument.sender.logoDataUrl"
                :src="documentStore.activeDocument.sender.logoDataUrl"
                alt="Company logo"
                class="max-h-12 max-w-44 object-contain mb-2"
              />
              <p class="text-lg font-bold tracking-tight text-slate-900">
                {{ documentStore.activeDocument.sender.name || 'Your Business Name' }}
              </p>
              <p v-if="documentStore.activeDocument.sender.address" class="text-xs text-slate-600 whitespace-pre-line max-w-xs">
                {{ documentStore.activeDocument.sender.address }}
              </p>
              <p class="text-xs text-slate-600">
                {{ [documentStore.activeDocument.sender.email, documentStore.activeDocument.sender.phone].filter(Boolean).join(' · ') }}
              </p>
              <p v-if="documentStore.activeDocument.sender.taxId" class="text-xs text-slate-500">
                {{ documentStore.activeDocument.sender.taxId }}
              </p>
            </div>

            <div class="text-right space-y-1">
              <p class="text-2xl font-extrabold tracking-wider text-teal-700">
                {{ documentStore.documentHeading }}
              </p>
              <p class="text-sm font-mono font-semibold text-slate-900">
                # {{ documentStore.activeDocument.documentNumber }}
              </p>
              <p class="text-xs text-slate-600">
                Issued: {{ formattedDate(documentStore.activeDocument.issueDate) }}
              </p>
              <p class="text-xs text-slate-600">
                {{ documentStore.dateFieldLabel }}: {{ formattedDate(documentStore.activeDocument.dueOrValidityDate) }}
              </p>
            </div>
          </header>

          <div class="text-sm space-y-0.5">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Bill To</p>
            <p class="font-semibold text-slate-900">
              {{ documentStore.activeDocument.client.company || documentStore.activeDocument.client.name || 'Client Name' }}
            </p>
            <p v-if="documentStore.activeDocument.client.company && documentStore.activeDocument.client.name" class="text-xs text-slate-700">
              Attn: {{ documentStore.activeDocument.client.name }}
            </p>
            <p v-if="documentStore.activeDocument.client.address" class="text-xs text-slate-600 whitespace-pre-line">
              {{ documentStore.activeDocument.client.address }}
            </p>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full text-sm border-collapse">
              <thead>
                <tr class="border-b-2 border-slate-900 text-left text-xs uppercase tracking-wider text-slate-600">
                  <th class="py-2 pr-3 font-semibold">Description</th>
                  <th class="py-2 px-2 text-right font-semibold">Qty</th>
                  <th class="py-2 px-2 text-right font-semibold">Rate</th>
                  <th class="py-2 pl-3 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="item in documentStore.activeDocument.items"
                  :key="item.id"
                  class="border-b border-slate-200 align-top"
                >
                  <td class="py-2.5 pr-3">
                    <p class="font-medium text-slate-900">{{ item.description || 'Untitled item' }}</p>
                    <p v-if="documentStore.activeDocument.disclosure.showItemDetails && item.details" class="text-xs text-slate-500 mt-0.5">
                      {{ item.details }}
                    </p>
                  </td>
                  <td class="py-2.5 px-2 text-right tabular-nums text-slate-700 whitespace-nowrap">
                    {{ item.quantity }} {{ item.unit }}
                  </td>
                  <td class="py-2.5 px-2 text-right tabular-nums text-slate-700 whitespace-nowrap">
                    {{ formattedMoney(item.unitPriceMinor) }}
                  </td>
                  <td class="py-2.5 pl-3 text-right tabular-nums font-medium text-slate-900 whitespace-nowrap">
                    {{ formattedMoney(lineNetMap.get(item.id) ?? 0) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="flex justify-end">
            <dl class="w-full max-w-xs space-y-1.5 text-sm tabular-nums">
              <div class="flex justify-between text-slate-600">
                <dt>Subtotal</dt>
                <dd>{{ formattedMoney(documentStore.totals.subtotalMinor) }}</dd>
              </div>
              <div v-if="documentStore.totals.globalDiscountMinor > 0" class="flex justify-between text-slate-600">
                <dt>Discount</dt>
                <dd>-{{ formattedMoney(documentStore.totals.globalDiscountMinor) }}</dd>
              </div>
              <div v-if="documentStore.totals.taxMinor > 0" class="flex justify-between text-slate-600">
                <dt>
                  {{ documentStore.activeDocument.pricing.taxLabel }}
                  ({{ documentStore.activeDocument.pricing.taxMode }})
                </dt>
                <dd>{{ formattedMoney(documentStore.totals.taxMinor) }}</dd>
              </div>
              <div v-if="documentStore.totals.shippingMinor > 0" class="flex justify-between text-slate-600">
                <dt>{{ documentStore.activeDocument.pricing.shippingLabel }}</dt>
                <dd>{{ formattedMoney(documentStore.totals.shippingMinor) }}</dd>
              </div>
              <div class="flex justify-between border-t-2 border-slate-900 pt-2 text-base font-bold text-slate-900">
                <dt>{{ documentStore.activeDocument.mode === 'invoice' ? 'Total Due' : 'Quoted Total' }}</dt>
                <dd>{{ formattedMoney(documentStore.totals.grandTotalMinor) }}</dd>
              </div>
            </dl>
          </div>

          <p class="text-[11px] text-slate-400 border-t border-slate-200 pt-3">
            Live preview ({{ documentStore.activeDocument.paperSize }}) — 3 printable templates &amp; print stylesheets arrive in Phase 5.
          </p>
        </div>
      </section>
    </main>

    <!-- Temporary inline notification stack until Phase 6 upgrades to popover="manual" ToastRegion -->
    <div
      v-if="uiStore.toasts.length > 0"
      role="region"
      aria-label="Notifications"
      class="fixed bottom-4 right-4 z-30 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)]"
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
