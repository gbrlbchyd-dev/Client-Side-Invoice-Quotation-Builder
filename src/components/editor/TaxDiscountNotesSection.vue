<script setup lang="ts">
import { ref, useId } from 'vue';
import { useDocumentStore } from '../../stores/useDocumentStore';
import type { DiscountType } from '../../types/document';
import {
  formatBpsToPercentString,
  formatMinorToPlainString,
  parseMajorToMinor,
  parsePercentToBps,
} from '../../utils/calculations';
import { formatCurrency } from '../../utils/formatting';
import CollapsibleSection from './CollapsibleSection.vue';

const documentStore = useDocumentStore();

const taxLabelId = useId();
const taxRateId = useId();
const taxInclusiveId = useId();
const globalDiscTypeId = useId();
const globalDiscValId = useId();
const shippingToggleId = useId();
const shippingLabelId = useId();
const shippingValId = useId();
const notesId = useId();
const termsId = useId();

const buffers = ref<Record<string, string>>({});

function taxRateDisplay(): string {
  if ('taxRate' in buffers.value) return buffers.value['taxRate'] ?? '';
  return formatBpsToPercentString(documentStore.activeDocument.pricing.taxRateBps);
}

function onTaxRateInput(event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  buffers.value['taxRate'] = raw;
  documentStore.activeDocument.pricing.taxRateBps = parsePercentToBps(raw);
}

function globalDiscountDisplay(): string {
  if ('globalDiscount' in buffers.value) return buffers.value['globalDiscount'] ?? '';
  const pricing = documentStore.activeDocument.pricing;
  if (pricing.globalDiscountValue === 0) return '';
  return pricing.globalDiscountType === 'percentage'
    ? formatBpsToPercentString(pricing.globalDiscountValue)
    : formatMinorToPlainString(
        pricing.globalDiscountValue,
        documentStore.currencyConfig.minorUnitDigits,
      );
}

function onGlobalDiscountInput(event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  buffers.value['globalDiscount'] = raw;
  const pricing = documentStore.activeDocument.pricing;
  pricing.globalDiscountValue =
    pricing.globalDiscountType === 'percentage'
      ? parsePercentToBps(raw)
      : parseMajorToMinor(raw, documentStore.currencyConfig.minorUnitDigits);
}

function onGlobalDiscountTypeChange(event: Event): void {
  const nextType = (event.target as HTMLSelectElement).value as DiscountType;
  documentStore.activeDocument.pricing.globalDiscountType = nextType;
  documentStore.activeDocument.pricing.globalDiscountValue = 0;
  delete buffers.value['globalDiscount'];
}

function shippingDisplay(): string {
  if ('shipping' in buffers.value) return buffers.value['shipping'] ?? '';
  const minor = documentStore.activeDocument.pricing.shippingMinor;
  return minor === 0
    ? ''
    : formatMinorToPlainString(minor, documentStore.currencyConfig.minorUnitDigits);
}

function onShippingInput(event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  buffers.value['shipping'] = raw;
  documentStore.activeDocument.pricing.shippingMinor = parseMajorToMinor(
    raw,
    documentStore.currencyConfig.minorUnitDigits,
  );
}

function onTaxInclusiveChange(event: Event): void {
  const checked = (event.target as HTMLInputElement).checked;
  documentStore.activeDocument.pricing.taxMode = checked ? 'inclusive' : 'exclusive';
}
</script>

<template>
  <CollapsibleSection
    title="Tax, Discount & Notes"
    :subtitle="`${documentStore.activeDocument.pricing.taxLabel} ${formatBpsToPercentString(documentStore.activeDocument.pricing.taxRateBps)}% (${documentStore.activeDocument.pricing.taxMode}) · Total ${formatCurrency(documentStore.totals.grandTotalMinor, documentStore.activeDocument.currencyCode)}`"
    :default-open="true"
  >
    <div class="grid gap-3.5 sm:grid-cols-2">
      <div>
        <label :for="taxLabelId" class="field-label">Tax Label</label>
        <input
          :id="taxLabelId"
          v-model="documentStore.activeDocument.pricing.taxLabel"
          type="text"
          class="field-input"
          placeholder="VAT / Sales Tax"
        />
      </div>

      <div>
        <label :for="taxRateId" class="field-label">Tax Rate (%)</label>
        <input
          :id="taxRateId"
          :value="taxRateDisplay()"
          type="text"
          inputmode="decimal"
          class="field-input tabular-data"
          placeholder="0"
          @input="onTaxRateInput"
          @blur="delete buffers['taxRate']"
        />
      </div>

      <div class="sm:col-span-2">
        <label
          :for="taxInclusiveId"
          class="inline-flex items-center gap-2.5 text-xs font-medium cursor-pointer"
          style="color: var(--text-secondary)"
        >
          <input
            :id="taxInclusiveId"
            :checked="documentStore.activeDocument.pricing.taxMode === 'inclusive'"
            type="checkbox"
            class="w-4 h-4 rounded"
            @change="onTaxInclusiveChange"
          />
          Prices already include tax (e.g. 1,120 incl. 12% VAT = 1,000 base + 120 tax)
        </label>
      </div>

      <div>
        <label :for="globalDiscTypeId" class="field-label">Global Discount Type</label>
        <select
          :id="globalDiscTypeId"
          :value="documentStore.activeDocument.pricing.globalDiscountType"
          class="field-input"
          @change="onGlobalDiscountTypeChange"
        >
          <option value="percentage">Percentage (%)</option>
          <option value="fixed">Fixed ({{ documentStore.currencyConfig.symbol }})</option>
        </select>
      </div>

      <div>
        <label :for="globalDiscValId" class="field-label">
          Discount ({{ documentStore.activeDocument.pricing.globalDiscountType === 'percentage' ? '%' : documentStore.currencyConfig.symbol }})
        </label>
        <input
          :id="globalDiscValId"
          :value="globalDiscountDisplay()"
          type="text"
          inputmode="decimal"
          class="field-input tabular-data"
          placeholder="0"
          @input="onGlobalDiscountInput"
          @blur="delete buffers['globalDiscount']"
        />
      </div>
    </div>

    <!-- Progressive disclosure: optional shipping / handling fee -->
    <div class="pt-1">
      <label
        :for="shippingToggleId"
        class="inline-flex items-center gap-2 text-xs font-medium cursor-pointer"
        style="color: var(--text-secondary)"
      >
        <input
          :id="shippingToggleId"
          v-model="documentStore.activeDocument.disclosure.showShipping"
          type="checkbox"
          class="w-4 h-4 rounded"
        />
        Add shipping or handling fee
      </label>
    </div>

    <div
      v-if="documentStore.activeDocument.disclosure.showShipping"
      class="grid gap-3.5 sm:grid-cols-2"
    >
      <div>
        <label :for="shippingLabelId" class="field-label">Fee Label</label>
        <input
          :id="shippingLabelId"
          v-model="documentStore.activeDocument.pricing.shippingLabel"
          type="text"
          class="field-input"
          placeholder="Shipping & Handling"
        />
      </div>

      <div>
        <label :for="shippingValId" class="field-label">
          Amount ({{ documentStore.currencyConfig.symbol }})
        </label>
        <input
          :id="shippingValId"
          :value="shippingDisplay()"
          type="text"
          inputmode="decimal"
          class="field-input tabular-data"
          :placeholder="documentStore.currencyConfig.minorUnitDigits === 0 ? '0' : '0.00'"
          @input="onShippingInput"
          @blur="delete buffers['shipping']"
        />
      </div>
    </div>

    <div class="grid gap-3.5">
      <div>
        <label :for="notesId" class="field-label">Notes</label>
        <textarea
          :id="notesId"
          v-model="documentStore.activeDocument.notes"
          rows="2"
          class="field-input resize-y"
          placeholder="Optional thank-you note or project summary"
        />
      </div>

      <div>
        <label :for="termsId" class="field-label">Terms &amp; Conditions</label>
        <textarea
          :id="termsId"
          v-model="documentStore.activeDocument.terms"
          rows="2"
          class="field-input resize-y"
          placeholder="Payment terms, late fee policy, or validity conditions"
        />
      </div>
    </div>

    <!-- Flat editorial ledger totals bar -->
    <div
      class="rounded-md border px-4 py-3 flex items-center justify-between gap-4"
      style="background-color: var(--bg-subtle); border-color: var(--border-hairline)"
    >
      <div class="text-xs space-y-0.5" style="color: var(--text-secondary)">
        <p>
          Subtotal
          <strong class="tabular-data ml-1" style="color: var(--text-primary)">
            {{ formatCurrency(documentStore.totals.subtotalMinor, documentStore.activeDocument.currencyCode) }}
          </strong>
        </p>
        <p v-if="documentStore.totals.taxMinor > 0">
          {{ documentStore.activeDocument.pricing.taxLabel }}
          ({{ documentStore.activeDocument.pricing.taxMode }})
          <strong class="tabular-data ml-1" style="color: var(--text-primary)">
            {{ formatCurrency(documentStore.totals.taxMinor, documentStore.activeDocument.currencyCode) }}
          </strong>
        </p>
      </div>
      <div class="text-right">
        <span class="block text-[0.6875rem] uppercase tracking-wider font-medium" style="color: var(--text-secondary)">
          {{ documentStore.activeDocument.mode === 'invoice' ? 'Total Due' : 'Quoted Total' }}
        </span>
        <span class="tabular-data text-lg font-semibold tracking-tight" style="color: var(--text-primary)">
          {{ formatCurrency(documentStore.totals.grandTotalMinor, documentStore.activeDocument.currencyCode) }}
        </span>
      </div>
    </div>
  </CollapsibleSection>
</template>
