import { defineStore } from 'pinia';
import { ref } from 'vue';
import {
  clonePlain,
  createEmptyBusinessProfile,
  createId,
  createSampleSavedClients,
} from '../constants/sampleDocument';
import type { BusinessProfile, ClientInfo, PaymentDetails, SavedClient } from '../types/profile';

export const useProfileStore = defineStore('profile', () => {
  const businessProfile = ref<BusinessProfile>(createEmptyBusinessProfile());
  const savedClients = ref<SavedClient[]>(createSampleSavedClients());

  function hydrate(profile: BusinessProfile, clients: SavedClient[]): void {
    businessProfile.value = clonePlain(profile);
    savedClients.value = clonePlain(clients);
  }

  function updateBusinessProfile(patch: Partial<Omit<BusinessProfile, 'defaultPaymentDetails'>>): void {
    businessProfile.value = {
      ...businessProfile.value,
      ...patch,
    };
  }

  function updateDefaultPaymentDetails(patch: Partial<PaymentDetails>): void {
    businessProfile.value = {
      ...businessProfile.value,
      defaultPaymentDetails: {
        ...businessProfile.value.defaultPaymentDetails,
        ...patch,
      },
    };
  }

  function setLogo(dataUrl: string | null): void {
    businessProfile.value = {
      ...businessProfile.value,
      logoDataUrl: dataUrl,
    };
  }

  /**
   * Saves a client into the reusable directory (deduplicating by case-insensitive email when provided).
   */
  function saveClient(client: ClientInfo): SavedClient {
    const nowIso = new Date().toISOString();
    const normalizedEmail = client.email.trim().toLowerCase();
    const existing = normalizedEmail
      ? savedClients.value.find((item) => item.email.trim().toLowerCase() === normalizedEmail)
      : undefined;

    if (existing) {
      const updated: SavedClient = {
        ...existing,
        ...clonePlain(client),
        updatedAt: nowIso,
      };
      savedClients.value = savedClients.value.map((item) =>
        item.id === existing.id ? updated : item,
      );
      return updated;
    }

    const created: SavedClient = {
      id: createId('cli'),
      ...clonePlain(client),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    savedClients.value = [created, ...savedClients.value];
    return created;
  }

  function updateSavedClient(id: string, patch: Partial<ClientInfo>): void {
    const nowIso = new Date().toISOString();
    savedClients.value = savedClients.value.map((item) =>
      item.id === id ? { ...item, ...clonePlain(patch), updatedAt: nowIso } : item,
    );
  }

  function deleteSavedClient(id: string): SavedClient | null {
    const target = savedClients.value.find((item) => item.id === id) ?? null;
    if (!target) return null;
    savedClients.value = savedClients.value.filter((item) => item.id !== id);
    return clonePlain(target);
  }

  function restoreSavedClient(client: SavedClient): void {
    if (savedClients.value.some((item) => item.id === client.id)) return;
    savedClients.value = [clonePlain(client), ...savedClients.value];
  }

  function mergeImportedClients(incoming: SavedClient[]): void {
    const byId = new Map(savedClients.value.map((c) => [c.id, c]));
    for (const client of incoming) {
      const existing = byId.get(client.id);
      if (!existing || client.updatedAt > existing.updatedAt) {
        byId.set(client.id, clonePlain(client));
      }
    }
    savedClients.value = Array.from(byId.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
  }

  return {
    businessProfile,
    savedClients,
    hydrate,
    updateBusinessProfile,
    updateDefaultPaymentDetails,
    setLogo,
    saveClient,
    updateSavedClient,
    deleteSavedClient,
    restoreSavedClient,
    mergeImportedClients,
  };
});
