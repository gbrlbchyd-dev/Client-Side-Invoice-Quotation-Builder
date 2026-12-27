<script setup lang="ts">
import { ref, useId } from 'vue';
import { useDocumentStore } from '../../stores/useDocumentStore';
import { useProfileStore } from '../../stores/useProfileStore';
import { useUiStore } from '../../stores/useUiStore';
import CollapsibleSection from './CollapsibleSection.vue';

const emit = defineEmits<{
  openClients: [];
}>();

const documentStore = useDocumentStore();
const profileStore = useProfileStore();
const uiStore = useUiStore();

const pickerId = useId();
const nameId = useId();
const companyId = useId();
const emailId = useId();
const emailErrId = useId();
const phoneId = useId();
const taxId = useId();
const addressId = useId();

const selectedClientId = ref('');

function applySelectedClient(): void {
  const client = profileStore.savedClients.find((c) => c.id === selectedClientId.value);
  if (!client) return;
  documentStore.applySavedClientToActive(client);
  uiStore.pushToast({
    text: `Loaded client "${client.company || client.name}".`,
    variant: 'info',
  });
}

function saveCurrentClient(): void {
  const client = documentStore.activeDocument.client;
  if (!client.name.trim() && !client.company.trim()) {
    uiStore.pushToast({
      text: 'Enter a client name or company before saving.',
      variant: 'warning',
    });
    return;
  }
  const saved = profileStore.saveClient(client);
  selectedClientId.value = saved.id;
  uiStore.pushToast({
    text: `Saved "${saved.company || saved.name}" to your clients list.`,
    variant: 'success',
  });
}
</script>

<template>
  <CollapsibleSection
    title="Client Info (Bill To)"
    :subtitle="
      documentStore.activeDocument.client.company ||
      documentStore.activeDocument.client.name ||
      'Choose a saved client or enter recipient details'
    "
    :default-open="true"
  >
    <div v-if="profileStore.savedClients.length > 0" class="flex flex-wrap items-end gap-2">
      <div class="flex-1 min-w-44">
        <label :for="pickerId" class="field-label">Quick-fill Saved Client</label>
        <select
          :id="pickerId"
          v-model="selectedClientId"
          class="field-input"
          @change="applySelectedClient"
        >
          <option value="">Select a saved client…</option>
          <option v-for="client in profileStore.savedClients" :key="client.id" :value="client.id">
            {{ client.company ? `${client.company} — ${client.name}` : client.name }}
          </option>
        </select>
      </div>
      <button type="button" class="btn-secondary min-h-10 text-xs" @click="emit('openClients')">
        Manage
      </button>
    </div>

    <div class="grid gap-3.5 sm:grid-cols-2">
      <div>
        <label :for="nameId" class="field-label">Contact Name</label>
        <input
          :id="nameId"
          v-model="documentStore.activeDocument.client.name"
          type="text"
          class="field-input"
          placeholder="e.g. Elena Reyes"
        />
      </div>

      <div>
        <label :for="companyId" class="field-label">Company / Organization</label>
        <input
          :id="companyId"
          v-model="documentStore.activeDocument.client.company"
          type="text"
          class="field-input"
          placeholder="e.g. Harborview Coffee Roasters"
        />
      </div>

      <div>
        <label :for="emailId" class="field-label">Email</label>
        <input
          :id="emailId"
          v-model="documentStore.activeDocument.client.email"
          type="email"
          class="field-input"
          :data-error="emailErrId"
          placeholder="billing@client.com"
        />
        <span :id="emailErrId" class="field-error">Enter a valid client email address.</span>
      </div>

      <div>
        <label :for="phoneId" class="field-label">Phone</label>
        <input
          :id="phoneId"
          v-model="documentStore.activeDocument.client.phone"
          type="tel"
          class="field-input tabular-data"
          placeholder="+63 918 555 0198"
        />
      </div>

      <div class="sm:col-span-2">
        <label :for="addressId" class="field-label">Billing Address</label>
        <textarea
          :id="addressId"
          v-model="documentStore.activeDocument.client.address"
          rows="2"
          class="field-input resize-y"
          placeholder="Street, City, Postal Code"
        />
      </div>

      <div v-if="documentStore.activeDocument.disclosure.showSecondaryTaxId" class="sm:col-span-2">
        <label :for="taxId" class="field-label">Client Tax ID / TIN (optional)</label>
        <input
          :id="taxId"
          v-model="documentStore.activeDocument.client.taxId"
          type="text"
          class="field-input tabular-data"
          placeholder="Client TIN / VAT registration"
        />
      </div>
    </div>

    <div class="flex justify-end">
      <button type="button" class="btn-ghost text-xs" @click="saveCurrentClient">
        Save Client to Directory
      </button>
    </div>
  </CollapsibleSection>
</template>
