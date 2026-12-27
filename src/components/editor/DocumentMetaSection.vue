<script setup lang="ts">
import { useId } from 'vue';
import { CURRENCY_LIST } from '../../constants/currencies';
import { useDocumentStore } from '../../stores/useDocumentStore';
import type { CurrencyCode, DateDisplayFormat } from '../../types/currency';
import type { PaperSize, PaymentTermsPreset } from '../../types/document';

const documentStore = useDocumentStore();

const numberId = useId();
const numberErrId = useId();
const titleId = useId();
const issueDateId = useId();
const termsId = useId();
const dueDateId = useId();
const currencyId = useId();
const dateFmtId = useId();

const termPresets: readonly { value: PaymentTermsPreset; label: string }[] = [
  { value: 'due_on_receipt', label: 'Due on Receipt' },
  { value: 'net_7', label: 'Net 7' },
  { value: 'net_15', label: 'Net 15' },
  { value: 'net_30', label: 'Net 30' },
  { value: 'net_60', label: 'Net 60' },
  { value: 'custom', label: 'Custom' },
];

const dateFormats: readonly { value: DateDisplayFormat; label: string }[] = [
  { value: 'MMM D, YYYY', label: 'Dec 26, 2026' },
  { value: 'YYYY-MM-DD', label: '2026-12-26' },
  { value: 'DD/MM/YYYY', label: '26/12/2026' },
  { value: 'MM/DD/YYYY', label: '12/26/2026' },
];

function onIssueDateChange(event: Event): void {
  documentStore.setIssueDate((event.target as HTMLInputElement).value);
}

function onTermsChange(event: Event): void {
  documentStore.applyPaymentTermsPreset(
    (event.target as HTMLSelectElement).value as PaymentTermsPreset,
  );
}

function onDueDateChange(event: Event): void {
  documentStore.activeDocument.dueOrValidityDate = (event.target as HTMLInputElement).value;
  documentStore.activeDocument.paymentTermsPreset = 'custom';
}

function onCurrencyChange(event: Event): void {
  documentStore.setCurrency((event.target as HTMLSelectElement).value as CurrencyCode);
}

function setPaperSize(size: PaperSize): void {
  documentStore.setPaperSize(size);
}
</script>

<template>
  <section
    aria-label="Document ledger header"
    class="py-6 border-b space-y-4"
    style="border-color: var(--border-hairline)"
  >
    <!-- Tight horizontal ledger-header strip for core billing metadata -->
    <div
      class="grid grid-cols-2 sm:grid-cols-[minmax(8.5rem,1.25fr)_1fr_1fr_minmax(6.75rem,0.9fr)] border rounded-md overflow-hidden"
      style="border-color: var(--border-hairline); background-color: var(--bg-subtle)"
    >
      <div
        class="min-w-0 px-2.5 py-2.5 sm:px-3 sm:py-3 border-b sm:border-b-0 border-r"
        style="border-color: var(--border-hairline); background-color: var(--bg-surface)"
      >
        <label :for="numberId" class="field-label mb-1">
          {{ documentStore.activeDocument.mode === 'invoice' ? 'Invoice #' : 'Quotation #' }}
        </label>
        <input
          :id="numberId"
          v-model="documentStore.activeDocument.documentNumber"
          type="text"
          required
          class="field-input tabular-data w-full min-w-0 border-0 p-0 min-h-7 bg-transparent rounded-none focus-visible:shadow-none focus-visible:outline-[1.5px] focus-visible:outline-[var(--accent-active)] focus-visible:outline-offset-2 focus-visible:rounded-sm"
          :data-error="numberErrId"
          placeholder="INV-0001"
        />
        <span :id="numberErrId" class="field-error">Required.</span>
      </div>

      <div
        class="min-w-0 px-2.5 py-2.5 sm:px-3 sm:py-3 border-b sm:border-b-0 sm:border-r"
        style="border-color: var(--border-hairline); background-color: var(--bg-surface)"
      >
        <label :for="issueDateId" class="field-label mb-1">Issue Date</label>
        <input
          :id="issueDateId"
          :value="documentStore.activeDocument.issueDate"
          type="date"
          required
          class="field-input tabular-data w-full min-w-0 border-0 p-0 min-h-7 bg-transparent rounded-none text-[0.8125rem] focus-visible:shadow-none focus-visible:outline-[1.5px] focus-visible:outline-[var(--accent-active)] focus-visible:outline-offset-2 focus-visible:rounded-sm"
          @input="onIssueDateChange"
        />
      </div>

      <div
        class="min-w-0 px-2.5 py-2.5 sm:px-3 sm:py-3 border-r"
        style="border-color: var(--border-hairline); background-color: var(--bg-surface)"
      >
        <label :for="dueDateId" class="field-label mb-1">{{ documentStore.dateFieldLabel }}</label>
        <input
          :id="dueDateId"
          :value="documentStore.activeDocument.dueOrValidityDate"
          type="date"
          required
          class="field-input tabular-data w-full min-w-0 border-0 p-0 min-h-7 bg-transparent rounded-none text-[0.8125rem] focus-visible:shadow-none focus-visible:outline-[1.5px] focus-visible:outline-[var(--accent-active)] focus-visible:outline-offset-2 focus-visible:rounded-sm"
          @input="onDueDateChange"
        />
      </div>

      <div class="min-w-0 px-2.5 py-2.5 sm:px-3 sm:py-3" style="background-color: var(--bg-surface)">
        <label :for="currencyId" class="field-label mb-1">Currency</label>
        <select
          :id="currencyId"
          :value="documentStore.activeDocument.currencyCode"
          class="field-input tabular-data w-full min-w-0 border-0 p-0 min-h-7 bg-transparent rounded-none cursor-pointer focus-visible:shadow-none focus-visible:outline-[1.5px] focus-visible:outline-[var(--accent-active)] focus-visible:outline-offset-2 focus-visible:rounded-sm"
          @change="onCurrencyChange"
        >
          <option v-for="curr in CURRENCY_LIST" :key="curr.code" :value="curr.code">
            {{ curr.code }} ({{ curr.symbol }})
          </option>
        </select>
      </div>
    </div>

    <!-- Secondary document metadata row -->
    <div class="grid gap-3.5 sm:grid-cols-12 items-end">
      <div class="sm:col-span-5">
        <label :for="titleId" class="field-label">Document Label (for drafts)</label>
        <input
          :id="titleId"
          v-model="documentStore.activeDocument.title"
          type="text"
          class="field-input"
          placeholder="e.g. Website Redesign Sprint 2"
        />
      </div>

      <div class="sm:col-span-2">
        <label :for="termsId" class="field-label">
          {{ documentStore.activeDocument.mode === 'invoice' ? 'Terms' : 'Validity' }}
        </label>
        <select
          :id="termsId"
          :value="documentStore.activeDocument.paymentTermsPreset"
          class="field-input"
          @change="onTermsChange"
        >
          <option v-for="preset in termPresets" :key="preset.value" :value="preset.value">
            {{ preset.label }}
          </option>
        </select>
      </div>

      <div class="sm:col-span-2">
        <label :for="dateFmtId" class="field-label">Date Style</label>
        <select
          :id="dateFmtId"
          v-model="documentStore.activeDocument.dateDisplayFormat"
          class="field-input tabular-data text-xs"
        >
          <option v-for="fmt in dateFormats" :key="fmt.value" :value="fmt.value">
            {{ fmt.label }}
          </option>
        </select>
      </div>

      <div class="sm:col-span-3">
        <span class="field-label">Paper Size</span>
        <div
          role="group"
          aria-label="Paper size"
          class="grid grid-cols-2 p-0.5 rounded-md border"
          style="background-color: var(--bg-subtle); border-color: var(--border-hairline)"
        >
          <button
            type="button"
            class="min-h-8 rounded-[0.3rem] tabular-data text-xs font-medium cursor-pointer transition-colors"
            :aria-pressed="documentStore.activeDocument.paperSize === 'A4'"
            :style="
              documentStore.activeDocument.paperSize === 'A4'
                ? {
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    boxShadow: '0 1px 2px rgb(20 20 19 / 0.08)',
                  }
                : { color: 'var(--text-secondary)' }
            "
            @click="setPaperSize('A4')"
          >
            A4
          </button>
          <button
            type="button"
            class="min-h-8 rounded-[0.3rem] tabular-data text-xs font-medium cursor-pointer transition-colors"
            :aria-pressed="documentStore.activeDocument.paperSize === 'LETTER'"
            :style="
              documentStore.activeDocument.paperSize === 'LETTER'
                ? {
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                    boxShadow: '0 1px 2px rgb(20 20 19 / 0.08)',
                  }
                : { color: 'var(--text-secondary)' }
            "
            @click="setPaperSize('LETTER')"
          >
            Letter
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
