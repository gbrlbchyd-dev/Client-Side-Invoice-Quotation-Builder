<script setup lang="ts">
import { useId } from 'vue';
import { useDocumentStore } from '../../stores/useDocumentStore';
import { useProfileStore } from '../../stores/useProfileStore';
import { useUiStore } from '../../stores/useUiStore';
import CollapsibleSection from './CollapsibleSection.vue';
import LogoUploader from './LogoUploader.vue';

const documentStore = useDocumentStore();
const profileStore = useProfileStore();
const uiStore = useUiStore();

const nameId = useId();
const emailId = useId();
const emailErrId = useId();
const phoneId = useId();
const taxId = useId();
const secTaxId = useId();
const websiteId = useId();
const addressId = useId();
const secToggleId = useId();

function saveAsDefaultProfile(): void {
  profileStore.updateBusinessProfile({
    name: documentStore.activeDocument.sender.name,
    email: documentStore.activeDocument.sender.email,
    phone: documentStore.activeDocument.sender.phone,
    address: documentStore.activeDocument.sender.address,
    taxId: documentStore.activeDocument.sender.taxId,
    secondaryTaxId: documentStore.activeDocument.sender.secondaryTaxId,
    website: documentStore.activeDocument.sender.website,
    logoDataUrl: documentStore.activeDocument.sender.logoDataUrl,
  });
  profileStore.updateDefaultPaymentDetails(documentStore.activeDocument.paymentDetails);
  uiStore.pushToast({ text: 'Saved as default business profile.', variant: 'success' });
}

function updateLogo(dataUrl: string | null): void {
  documentStore.activeDocument.sender.logoDataUrl = dataUrl;
  profileStore.setLogo(dataUrl);
}
</script>

<template>
  <CollapsibleSection
    title="Business Profile"
    :subtitle="documentStore.activeDocument.sender.name || 'Sender identity & tax registration'"
    :default-open="true"
  >
    <!-- Compact logo thumbnail aligned beside Business Name -->
    <div class="flex items-start gap-4">
      <LogoUploader
        :model-value="documentStore.activeDocument.sender.logoDataUrl"
        @update:model-value="updateLogo"
      />

      <div class="flex-1 min-w-0 space-y-3">
        <div>
          <label :for="nameId" class="field-label">Business / Your Name</label>
          <input
            :id="nameId"
            v-model="documentStore.activeDocument.sender.name"
            type="text"
            class="field-input"
            autocomplete="organization"
            placeholder="e.g. Mabuhay Digital Studio"
          />
        </div>

        <div>
          <label :for="taxId" class="field-label">Tax ID / TIN / VAT</label>
          <input
            :id="taxId"
            v-model="documentStore.activeDocument.sender.taxId"
            type="text"
            class="field-input tabular-data"
            placeholder="TIN 009-412-883-000"
          />
        </div>
      </div>
    </div>

    <div class="grid gap-3.5 sm:grid-cols-2">
      <div>
        <label :for="emailId" class="field-label">Email</label>
        <input
          :id="emailId"
          v-model="documentStore.activeDocument.sender.email"
          type="email"
          class="field-input"
          autocomplete="email"
          :data-error="emailErrId"
          placeholder="hello@studio.com"
        />
        <span :id="emailErrId" class="field-error">Enter a valid email address.</span>
      </div>

      <div>
        <label :for="phoneId" class="field-label">Phone</label>
        <input
          :id="phoneId"
          v-model="documentStore.activeDocument.sender.phone"
          type="tel"
          class="field-input tabular-data"
          autocomplete="tel"
          placeholder="+63 917 555 0142"
        />
      </div>

      <div>
        <label :for="websiteId" class="field-label">Website</label>
        <input
          :id="websiteId"
          v-model="documentStore.activeDocument.sender.website"
          type="text"
          class="field-input"
          autocomplete="url"
          placeholder="yourstudio.com"
        />
      </div>

      <div class="sm:col-span-2">
        <label :for="addressId" class="field-label">Business Address</label>
        <textarea
          :id="addressId"
          v-model="documentStore.activeDocument.sender.address"
          rows="2"
          class="field-input resize-y"
          autocomplete="street-address"
          placeholder="Street, City, Postal Code"
        />
      </div>
    </div>

    <!-- Progressive disclosure: secondary tax / business permit ID -->
    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
      <label
        :for="secToggleId"
        class="inline-flex items-center gap-2 text-xs font-medium cursor-pointer"
        style="color: var(--text-secondary)"
      >
        <input
          :id="secToggleId"
          v-model="documentStore.activeDocument.disclosure.showSecondaryTaxId"
          type="checkbox"
          class="w-4 h-4 rounded"
        />
        Show secondary registration / permit ID
      </label>

      <button type="button" class="btn-ghost text-xs" @click="saveAsDefaultProfile">
        Save as Default Profile
      </button>
    </div>

    <div v-if="documentStore.activeDocument.disclosure.showSecondaryTaxId">
      <label :for="secTaxId" class="field-label">Secondary Tax / Business Permit ID</label>
      <input
        :id="secTaxId"
        v-model="documentStore.activeDocument.sender.secondaryTaxId"
        type="text"
        class="field-input tabular-data"
        placeholder="e.g. DTI / SEC / BIR Permit No."
      />
    </div>
  </CollapsibleSection>
</template>
