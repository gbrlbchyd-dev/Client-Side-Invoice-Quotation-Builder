<script setup lang="ts">
import { useId } from 'vue';
import { useDocumentStore } from '../../stores/useDocumentStore';
import CollapsibleSection from './CollapsibleSection.vue';

const documentStore = useDocumentStore();

const methodId = useId();
const bankId = useId();
const accNameId = useId();
const accNumId = useId();
const notesToggleId = useId();
const routingId = useId();
const instructionsId = useId();
</script>

<template>
  <CollapsibleSection
    title="Payment Details"
    :subtitle="documentStore.activeDocument.paymentDetails.bankOrProvider || 'Bank transfer, e-wallet, or payment link'"
    :default-open="false"
  >
    <div class="grid gap-3.5 sm:grid-cols-2">
      <div>
        <label :for="methodId" class="field-label">Payment Method</label>
        <input
          :id="methodId"
          v-model="documentStore.activeDocument.paymentDetails.methodLabel"
          type="text"
          class="field-input"
          placeholder="Bank Transfer / InstaPay / Wise"
        />
      </div>

      <div>
        <label :for="bankId" class="field-label">Bank / Provider</label>
        <input
          :id="bankId"
          v-model="documentStore.activeDocument.paymentDetails.bankOrProvider"
          type="text"
          class="field-input"
          placeholder="e.g. BPI / BDO / Wise"
        />
      </div>

      <div>
        <label :for="accNameId" class="field-label">Account Name</label>
        <input
          :id="accNameId"
          v-model="documentStore.activeDocument.paymentDetails.accountName"
          type="text"
          class="field-input"
          placeholder="Account holder name"
        />
      </div>

      <div>
        <label :for="accNumId" class="field-label">Account Number / Handle</label>
        <input
          :id="accNumId"
          v-model="documentStore.activeDocument.paymentDetails.accountNumber"
          type="text"
          class="field-input tabular-data"
          placeholder="0042-8190-5521"
        />
      </div>
    </div>

    <div class="pt-1">
      <label
        :for="notesToggleId"
        class="inline-flex items-center gap-2 text-xs font-medium cursor-pointer"
        style="color: var(--text-secondary)"
      >
        <input
          :id="notesToggleId"
          v-model="documentStore.activeDocument.disclosure.showPaymentNotes"
          type="checkbox"
          class="w-4 h-4 rounded"
        />
        Show SWIFT/routing code &amp; custom payment instructions
      </label>
    </div>

    <div
      v-if="documentStore.activeDocument.disclosure.showPaymentNotes"
      class="grid gap-3.5"
    >
      <div>
        <label :for="routingId" class="field-label">SWIFT / BIC / Routing Code</label>
        <input
          :id="routingId"
          v-model="documentStore.activeDocument.paymentDetails.routingOrSwift"
          type="text"
          class="field-input tabular-data"
          placeholder="e.g. BOPIPHMM"
        />
      </div>

      <div>
        <label :for="instructionsId" class="field-label">Payment Instructions</label>
        <textarea
          :id="instructionsId"
          v-model="documentStore.activeDocument.paymentDetails.instructions"
          rows="2"
          class="field-input resize-y"
          placeholder="Include invoice number as transfer reference"
        />
      </div>
    </div>
  </CollapsibleSection>
</template>
