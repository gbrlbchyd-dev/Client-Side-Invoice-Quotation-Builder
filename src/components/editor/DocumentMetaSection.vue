<script setup lang="ts">
import { useId } from 'vue';
import { CURRENCY_LIST } from '../../constants/currencies';
import { useDocumentStore } from '../../stores/useDocumentStore';
import type { CurrencyCode, DateDisplayFormat } from '../../types/currency';
import type { PaperSize, PaymentTermsPreset } from '../../types/document';
import CollapsibleSection from './CollapsibleSection.vue';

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
  { value: 'net_7', label: 'Net 7 days' },
  { value: 'net_15', label: 'Net 15 days' },
  { value: 'net_30', label: 'Net 30 days' },
  { value: 'net_60', label: 'Net 60 days' },
  { value: 'custom', label: 'Custom date' },
];

const dateFormats: readonly { value: DateDisplayFormat; label: string }[] = [
  { value: 'MMM D, YYYY', label: 'Dec 26, 2026' },
  { value: 'YYYY-MM-DD', label: '2026-12-26 (ISO 8601)' },
  { value: 'DD/MM/YYYY', label: '26/12/2026' },
  { value: 'MM/DD/YYYY', label: '12/26/2026' },
];

function onIssueDateChange(event: Event): void {
  const value = (event.target as HTMLInputElement).value;
  documentStore.setIssueDate(value);
}

function onTermsChange(event: Event): void {
  const value = (event.target as HTMLSelectElement).value as PaymentTermsPreset;
  documentStore.applyPaymentTermsPreset(value);
}

function onDueDateChange(event: Event): void {
  documentStore.activeDocument.dueOrValidityDate = (event.target as HTMLInputElement).value;
  documentStore.activeDocument.paymentTermsPreset = 'custom';
}

function onCurrencyChange(event: Event): void {
  documentStore.setCurrency((event.target as HTMLSelectElement).value as CurrencyCode);
}

function setPaperSize(size: PaperSize): void {
  documentStore.activeDocument.paperSize = size;
}
</script>

<template>
  <CollapsibleSection
    title="Document Details"
    :subtitle="`${documentStore.activeDocument.documentNumber} · ${documentStore.activeDocument.currencyCode} · ${documentStore.activeDocument.paperSize}`"
    :badge="documentStore.activeDocument.mode === 'invoice' ? 'Invoice' : 'Quotation'"
    :default-open="true"
  >
    <div class="grid gap-3.5 sm:grid-cols-2">
      <div>
        <label :for="numberId" class="field-label">
          {{ documentStore.activeDocument.mode === 'invoice' ? 'Invoice #' : 'Quotation #' }}
        </label>
        <input
          :id="numberId"
          v-model="documentStore.activeDocument.documentNumber"
          type="text"
          required
          class="field-input font-mono"
          :data-error="numberErrId"
          placeholder="INV-0001"
        />
        <span :id="numberErrId" class="field-error">Document number is required.</span>
      </div>

      <div>
        <label :for="titleId" class="field-label">Short Label (optional, for drafts)</label>
        <input
          :id="titleId"
          v-model="documentStore.activeDocument.title"
          type="text"
          class="field-input"
          placeholder="e.g. Website Redesign Sprint 2"
        />
      </div>

      <div>
        <label :for="issueDateId" class="field-label">Issue Date</label>
        <input
          :id="issueDateId"
          :value="documentStore.activeDocument.issueDate"
          type="date"
          required
          class="field-input"
          @input="onIssueDateChange"
        />
      </div>

      <div>
        <label :for="termsId" class="field-label">
          {{ documentStore.activeDocument.mode === 'invoice' ? 'Payment Terms' : 'Validity Window' }}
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

      <div>
        <label :for="dueDateId" class="field-label">{{ documentStore.dateFieldLabel }}</label>
        <input
          :id="dueDateId"
          :value="documentStore.activeDocument.dueOrValidityDate"
          type="date"
          required
          class="field-input"
          @input="onDueDateChange"
        />
      </div>

      <div>
        <label :for="currencyId" class="field-label">Currency (ISO 4217)</label>
        <select
          :id="currencyId"
          :value="documentStore.activeDocument.currencyCode"
          class="field-input"
          @change="onCurrencyChange"
        >
          <option v-for="curr in CURRENCY_LIST" :key="curr.code" :value="curr.code">
            {{ curr.code }} — {{ curr.name }} ({{ curr.symbol }})
          </option>
        </select>
      </div>

      <div>
        <label :for="dateFmtId" class="field-label">Printed Date Format</label>
        <select
          :id="dateFmtId"
          v-model="documentStore.activeDocument.dateDisplayFormat"
          class="field-input"
        >
          <option v-for="fmt in dateFormats" :key="fmt.value" :value="fmt.value">
            {{ fmt.label }}
          </option>
        </select>
      </div>

      <div>
        <span class="field-label">Paper Size (ISO 216 / US)</span>
        <div
          role="group"
          aria-label="Paper size"
          class="grid grid-cols-2 gap-1.5 p-1 rounded-lg border"
          style="
            background-color: var(--surface-elevated);
            border-color: var(--border-subtle);
          "
        >
          <button
            type="button"
            class="min-h-9 rounded-md text-xs font-semibold cursor-pointer transition-colors"
            :aria-pressed="documentStore.activeDocument.paperSize === 'A4'"
            :style="
              documentStore.activeDocument.paperSize === 'A4'
                ? { backgroundColor: 'var(--brand-accent)', color: 'var(--brand-accent-ink)' }
                : { color: 'var(--text-secondary)' }
            "
            @click="setPaperSize('A4')"
          >
            A4 (210×297)
          </button>
          <button
            type="button"
            class="min-h-9 rounded-md text-xs font-semibold cursor-pointer transition-colors"
            :aria-pressed="documentStore.activeDocument.paperSize === 'LETTER'"
            :style="
              documentStore.activeDocument.paperSize === 'LETTER'
                ? { backgroundColor: 'var(--brand-accent)', color: 'var(--brand-accent-ink)' }
                : { color: 'var(--text-secondary)' }
            "
            @click="setPaperSize('LETTER')"
          >
            Letter (8.5×11)
          </button>
        </div>
      </div>
    </div>
  </CollapsibleSection>
</template>
