<script setup lang="ts">
import { reactive, ref, useId } from 'vue';
import { useDocumentStore } from '../../stores/useDocumentStore';
import { useProfileStore } from '../../stores/useProfileStore';
import { useUiStore } from '../../stores/useUiStore';
import type { SavedClient } from '../../types/profile';

const titleId = useId();
const nameFieldId = useId();
const companyFieldId = useId();
const emailFieldId = useId();
const phoneFieldId = useId();
const taxFieldId = useId();
const addressFieldId = useId();
const dialogRef = ref<HTMLDialogElement | null>(null);
const editingId = ref<string | null>(null);
const inlineMessage = ref<string | null>(null);
const lastDeletedClient = ref<SavedClient | null>(null);

const form = reactive({
  name: '',
  company: '',
  email: '',
  phone: '',
  address: '',
  taxId: '',
});

const documentStore = useDocumentStore();
const profileStore = useProfileStore();
const uiStore = useUiStore();

function resetForm(): void {
  editingId.value = null;
  form.name = '';
  form.company = '';
  form.email = '';
  form.phone = '';
  form.address = '';
  form.taxId = '';
}

function open(): void {
  const el = dialogRef.value;
  if (!el || el.open) return;
  resetForm();
  inlineMessage.value = null;
  lastDeletedClient.value = null;
  el.returnValue = '';
  el.showModal();
}

function close(): void {
  dialogRef.value?.close();
}

function startEdit(client: SavedClient): void {
  editingId.value = client.id;
  form.name = client.name;
  form.company = client.company;
  form.email = client.email;
  form.phone = client.phone;
  form.address = client.address;
  form.taxId = client.taxId ?? '';
}

function saveEntry(): void {
  if (!form.name.trim() && !form.company.trim()) {
    inlineMessage.value = 'Enter a contact name or company name.';
    return;
  }
  if (editingId.value) {
    profileStore.updateSavedClient(editingId.value, { ...form });
    inlineMessage.value = 'Client updated.';
  } else {
    profileStore.saveClient({ ...form });
    inlineMessage.value = 'Client added to directory.';
  }
  resetForm();
}

function applyClient(client: SavedClient): void {
  documentStore.applySavedClientToActive(client);
  close();
  uiStore.pushToast({
    text: `Loaded client "${client.company || client.name}".`,
    variant: 'info',
  });
}

function removeClient(client: SavedClient): void {
  const removed = profileStore.deleteSavedClient(client.id);
  if (!removed) return;
  lastDeletedClient.value = removed;
  inlineMessage.value = `Removed "${removed.company || removed.name}".`;
  if (editingId.value === removed.id) resetForm();
}

function undoRemove(): void {
  if (!lastDeletedClient.value) return;
  profileStore.restoreSavedClient(lastDeletedClient.value);
  lastDeletedClient.value = null;
  inlineMessage.value = 'Client restored.';
}

defineExpose({ open, close });
</script>

<template>
  <dialog
    ref="dialogRef"
    class="app-dialog app-dialog--drawer"
    closedby="any"
    :aria-labelledby="titleId"
  >
    <header
      class="flex items-center justify-between gap-3 px-5 py-4 border-b shrink-0"
      style="border-color: var(--border-subtle)"
    >
      <div>
        <h2 :id="titleId" class="text-base font-semibold tracking-tight">Saved Clients</h2>
        <p class="text-xs" style="color: var(--text-secondary)">
          Reusable client directory stored locally
        </p>
      </div>
      <button
        type="button"
        class="btn-ghost min-h-10 min-w-10"
        aria-label="Close saved clients drawer"
        @click="close"
      >
        ✕
      </button>
    </header>

    <div class="flex-1 overflow-y-auto p-5 space-y-5">
      <div
        v-if="inlineMessage"
        role="status"
        class="rounded-lg border px-3 py-2 text-xs flex items-center justify-between gap-2"
        style="
          background-color: var(--brand-accent-soft);
          border-color: color-mix(in srgb, var(--brand-accent) 30%, transparent);
        "
      >
        <span>{{ inlineMessage }}</span>
        <button
          v-if="lastDeletedClient"
          type="button"
          class="font-semibold underline cursor-pointer"
          style="color: var(--brand-accent)"
          @click="undoRemove"
        >
          Undo
        </button>
      </div>

      <!-- Add / Edit Client Form -->
      <form
        class="rounded-lg border p-4 space-y-3"
        style="background-color: var(--surface-elevated); border-color: var(--border-subtle)"
        @submit.prevent="saveEntry"
      >
        <div class="flex items-center justify-between">
          <h3 class="text-xs font-semibold uppercase tracking-wider" style="color: var(--text-secondary)">
            {{ editingId ? 'Edit Client' : 'Add Client' }}
          </h3>
          <button v-if="editingId" type="button" class="btn-ghost text-xs min-h-8" @click="resetForm">
            Cancel Edit
          </button>
        </div>

        <div class="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label :for="nameFieldId" class="field-label">Contact Name</label>
            <input :id="nameFieldId" v-model="form.name" type="text" class="field-input text-xs" placeholder="e.g. Elena Reyes" />
          </div>
          <div>
            <label :for="companyFieldId" class="field-label">Company</label>
            <input :id="companyFieldId" v-model="form.company" type="text" class="field-input text-xs" placeholder="e.g. Harborview Coffee" />
          </div>
          <div>
            <label :for="emailFieldId" class="field-label">Email</label>
            <input :id="emailFieldId" v-model="form.email" type="email" class="field-input text-xs" placeholder="billing@client.com" />
          </div>
          <div>
            <label :for="phoneFieldId" class="field-label">Phone</label>
            <input :id="phoneFieldId" v-model="form.phone" type="tel" class="field-input tabular-data text-xs" placeholder="+63 918 555 0198" />
          </div>
          <div class="sm:col-span-2">
            <label :for="taxFieldId" class="field-label">Tax ID / TIN (optional)</label>
            <input :id="taxFieldId" v-model="form.taxId" type="text" class="field-input tabular-data text-xs" placeholder="Client TIN / VAT ID" />
          </div>
          <div class="sm:col-span-2">
            <label :for="addressFieldId" class="field-label">Billing Address</label>
            <textarea :id="addressFieldId" v-model="form.address" rows="2" class="field-input text-xs resize-y" placeholder="Street, City, Postal Code" />
          </div>
        </div>

        <div class="flex justify-end">
          <button type="submit" class="btn-primary min-h-9 text-xs">
            {{ editingId ? 'Update Client' : 'Save Client' }}
          </button>
        </div>
      </form>

      <!-- Directory List -->
      <div class="space-y-2.5">
        <p v-if="profileStore.savedClients.length === 0" class="text-xs text-center py-6" style="color: var(--text-secondary)">
          No saved clients yet. Add one above or from the main editor.
        </p>

        <article
          v-for="client in profileStore.savedClients"
          :key="client.id"
          class="rounded-lg border p-3.5 space-y-2"
          style="background-color: var(--surface-panel); border-color: var(--border-subtle)"
        >
          <div class="min-w-0">
            <p class="text-sm font-semibold truncate">
              {{ client.company || client.name }}
            </p>
            <p v-if="client.company && client.name" class="text-xs truncate" style="color: var(--text-secondary)">
              {{ client.name }}
            </p>
            <p class="text-xs truncate" style="color: var(--text-secondary)">
              {{ [client.email, client.phone].filter(Boolean).join(' · ') || 'No contact info' }}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-1.5 pt-2 border-t" style="border-color: var(--border-subtle)">
            <button type="button" class="btn-secondary min-h-8 px-2.5 text-xs" @click="applyClient(client)">
              Use on Document
            </button>
            <button type="button" class="btn-ghost min-h-8 text-xs" @click="startEdit(client)">
              Edit
            </button>
            <button
              type="button"
              class="btn-ghost min-h-8 text-xs ml-auto"
              style="color: var(--status-danger)"
              @click="removeClient(client)"
            >
              Delete
            </button>
          </div>
        </article>
      </div>
    </div>
  </dialog>
</template>
