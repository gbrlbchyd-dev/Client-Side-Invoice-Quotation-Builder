import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { getCurrencyConfig } from '../constants/currencies';
import {
  clonePlain,
  createBlankDocument,
  createBlankLineItem,
  createId,
  createSampleInvoice,
} from '../constants/sampleDocument';
import type { CurrencyCode } from '../types/currency';
import type {
  DocumentMode,
  DocumentModel,
  LineItem,
  PaperSize,
  PaymentTermsPreset,
  TemplateId,
} from '../types/document';
import type { BusinessProfile, ClientInfo } from '../types/profile';
import type {
  BackupPayload,
  DocumentCounters,
  ImportResult,
  ImportStrategy,
  PersistedStateV1,
} from '../types/storage';
import { CURRENT_SCHEMA_VERSION, createBackupPayload, validateBackupPayload } from '../utils/backupSchema';
import {
  calculateDocumentTotals,
  calculateDueDate,
  formatSequentialNumber,
  rescaleMinorUnits,
} from '../utils/calculations';
import { getTodayIsoDate } from '../utils/formatting';
import { useProfileStore } from './useProfileStore';

type UndoSnapshot =
  | { kind: 'draft'; draft: DocumentModel }
  | { kind: 'items'; items: LineItem[] }
  | { kind: 'document'; document: DocumentModel };

export const useDocumentStore = defineStore('document', () => {
  const initialSample = createSampleInvoice();
  const activeDocument = ref<DocumentModel>(initialSample);
  const drafts = ref<DocumentModel[]>([]);
  const counters = ref<DocumentCounters>({ invoice: 2, quotation: 1 });
  const searchQuery = ref('');
  const modeFilter = ref<'all' | DocumentMode>('all');
  const undoSnapshot = ref<UndoSnapshot | null>(null);

  const totals = computed(() => calculateDocumentTotals(activeDocument.value));
  const currencyConfig = computed(() => getCurrencyConfig(activeDocument.value.currencyCode));
  const documentHeading = computed(() =>
    activeDocument.value.mode === 'invoice' ? 'INVOICE' : 'QUOTATION',
  );
  const dateFieldLabel = computed(() =>
    activeDocument.value.mode === 'invoice' ? 'Due Date' : 'Valid Until',
  );

  const filteredDrafts = computed(() => {
    const q = searchQuery.value.trim().toLowerCase();
    return [...drafts.value]
      .filter((draft) => {
        if (modeFilter.value !== 'all' && draft.mode !== modeFilter.value) return false;
        if (!q) return true;
        return (
          draft.documentNumber.toLowerCase().includes(q) ||
          draft.title.toLowerCase().includes(q) ||
          draft.client.name.toLowerCase().includes(q) ||
          draft.client.company.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  });

  function touchActive(): void {
    activeDocument.value.updatedAt = new Date().toISOString();
    if (activeDocument.value.isSample) {
      activeDocument.value.isSample = false;
    }
  }

  function hydrate(state: PersistedStateV1): void {
    activeDocument.value = clonePlain(state.activeDocument);
    drafts.value = clonePlain(state.drafts);
    counters.value = clonePlain(state.counters);
  }

  function allocateNumber(mode: DocumentMode): string {
    const key = mode === 'invoice' ? 'invoice' : 'quotation';
    const seq = counters.value[key];
    counters.value = {
      ...counters.value,
      [key]: seq + 1,
    };
    return formatSequentialNumber(mode === 'invoice' ? 'INV-' : 'QT-', seq);
  }

  function setMode(mode: DocumentMode): void {
    if (activeDocument.value.mode === mode) return;
    activeDocument.value.mode = mode;

    const currentNumber = activeDocument.value.documentNumber;
    if (mode === 'quotation' && currentNumber.startsWith('INV-')) {
      activeDocument.value.documentNumber = `QT-${currentNumber.slice(4)}`;
    } else if (mode === 'invoice' && currentNumber.startsWith('QT-')) {
      activeDocument.value.documentNumber = `INV-${currentNumber.slice(4)}`;
    }
    touchActive();
  }

  function setIssueDate(isoDate: string): void {
    activeDocument.value.issueDate = isoDate;
    if (activeDocument.value.paymentTermsPreset !== 'custom') {
      activeDocument.value.dueOrValidityDate = calculateDueDate(
        isoDate,
        activeDocument.value.paymentTermsPreset,
      );
    }
    touchActive();
  }

  function applyPaymentTermsPreset(preset: PaymentTermsPreset): void {
    activeDocument.value.paymentTermsPreset = preset;
    if (preset !== 'custom') {
      activeDocument.value.dueOrValidityDate = calculateDueDate(
        activeDocument.value.issueDate,
        preset,
      );
    }
    touchActive();
  }

  function setCurrency(code: CurrencyCode): void {
    const prevDigits = getCurrencyConfig(activeDocument.value.currencyCode).minorUnitDigits;
    const nextDigits = getCurrencyConfig(code).minorUnitDigits;
    if (prevDigits !== nextDigits) {
      for (const item of activeDocument.value.items) {
        item.unitPriceMinor = rescaleMinorUnits(item.unitPriceMinor, prevDigits, nextDigits);
        if (item.discountType === 'fixed' && item.discountValue !== undefined) {
          item.discountValue = rescaleMinorUnits(item.discountValue, prevDigits, nextDigits);
        }
      }
      if (activeDocument.value.pricing.globalDiscountType === 'fixed') {
        activeDocument.value.pricing.globalDiscountValue = rescaleMinorUnits(
          activeDocument.value.pricing.globalDiscountValue,
          prevDigits,
          nextDigits,
        );
      }
      activeDocument.value.pricing.shippingMinor = rescaleMinorUnits(
        activeDocument.value.pricing.shippingMinor,
        prevDigits,
        nextDigits,
      );
    }
    activeDocument.value.currencyCode = code;
    touchActive();
  }

  function setTemplate(id: TemplateId): void {
    if (activeDocument.value.templateId === id) return;
    activeDocument.value.templateId = id;
    touchActive();
  }

  function setPaperSize(size: PaperSize): void {
    if (activeDocument.value.paperSize === size) return;
    activeDocument.value.paperSize = size;
    touchActive();
  }

  function addLineItem(): LineItem {
    const item = createBlankLineItem();
    activeDocument.value.items.push(item);
    touchActive();
    return item;
  }

  function duplicateLineItem(id: string): LineItem | null {
    const index = activeDocument.value.items.findIndex((item) => item.id === id);
    if (index < 0) return null;
    const source = activeDocument.value.items[index];
    if (!source) return null;
    const copy: LineItem = {
      ...clonePlain(source),
      id: createId('item'),
    };
    activeDocument.value.items.splice(index + 1, 0, copy);
    touchActive();
    return copy;
  }

  function removeLineItem(id: string): boolean {
    const index = activeDocument.value.items.findIndex((item) => item.id === id);
    if (index < 0) return false;
    undoSnapshot.value = {
      kind: 'items',
      items: clonePlain(activeDocument.value.items),
    };
    activeDocument.value.items.splice(index, 1);
    touchActive();
    return true;
  }

  function reorderLineItems(fromIndex: number, toIndex: number): boolean {
    const items = activeDocument.value.items;
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= items.length ||
      toIndex >= items.length
    ) {
      return false;
    }
    const [moved] = items.splice(fromIndex, 1);
    if (!moved) return false;
    items.splice(toIndex, 0, moved);
    touchActive();
    return true;
  }

  function clearAllLineItems(): void {
    undoSnapshot.value = {
      kind: 'items',
      items: clonePlain(activeDocument.value.items),
    };
    activeDocument.value.items = [];
    touchActive();
  }

  function saveCurrentAsDraft(): DocumentModel {
    const nowIso = new Date().toISOString();
    activeDocument.value.updatedAt = nowIso;
    const snapshot = clonePlain(activeDocument.value);
    const existingIdx = drafts.value.findIndex((d) => d.id === snapshot.id);

    if (existingIdx >= 0) {
      drafts.value.splice(existingIdx, 1, snapshot);
    } else {
      drafts.value.unshift(snapshot);
    }
    return snapshot;
  }

  function loadDraft(id: string): boolean {
    const target = drafts.value.find((d) => d.id === id);
    if (!target) return false;
    activeDocument.value = clonePlain(target);
    return true;
  }

  function duplicateDraft(id: string): DocumentModel | null {
    const source = drafts.value.find((d) => d.id === id);
    if (!source) return null;
    const nowIso = new Date().toISOString();
    const copy: DocumentModel = {
      ...clonePlain(source),
      id: createId(source.mode === 'invoice' ? 'inv' : 'qt'),
      documentNumber: allocateNumber(source.mode),
      title: source.title ? `${source.title} (Copy)` : `${source.documentNumber} Copy`,
      isSample: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    drafts.value.unshift(copy);
    return copy;
  }

  function deleteDraft(id: string): DocumentModel | null {
    const target = drafts.value.find((d) => d.id === id);
    if (!target) return null;
    undoSnapshot.value = {
      kind: 'draft',
      draft: clonePlain(target),
    };
    drafts.value = drafts.value.filter((d) => d.id !== id);
    return target;
  }

  /**
   * Converts a saved quotation (or the active quotation) into a fresh Invoice draft
   * with the next sequential INV- number, today's issue date, preserved terms preset,
   * and linked `convertedFromId`.
   */
  function convertQuotationToInvoice(draftId?: string): DocumentModel | null {
    const source = draftId
      ? drafts.value.find((d) => d.id === draftId)
      : activeDocument.value;
    if (!source || source.mode !== 'quotation') return null;

    // Ensure the latest version of the active quotation stays saved in drafts before switching.
    if (!draftId) {
      const existingIdx = drafts.value.findIndex((d) => d.id === source.id);
      if (existingIdx >= 0) {
        drafts.value.splice(existingIdx, 1, clonePlain(source));
      } else {
        drafts.value.unshift(clonePlain(source));
      }
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const issueDate = getTodayIsoDate(now);
    const termsPreset: PaymentTermsPreset =
      source.paymentTermsPreset === 'custom' ? 'net_15' : source.paymentTermsPreset;
    const invoice: DocumentModel = {
      ...clonePlain(source),
      id: createId('inv'),
      mode: 'invoice',
      documentNumber: allocateNumber('invoice'),
      issueDate,
      dueOrValidityDate: calculateDueDate(issueDate, termsPreset),
      paymentTermsPreset: termsPreset,
      convertedFromId: source.id,
      isSample: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    drafts.value.unshift(clonePlain(invoice));
    activeDocument.value = invoice;
    return invoice;
  }

  function createNewDocument(mode?: DocumentMode): DocumentModel {
    const profileStore = useProfileStore();
    const targetMode = mode ?? activeDocument.value.mode;
    const seq = counters.value[targetMode];
    counters.value = {
      ...counters.value,
      [targetMode]: seq + 1,
    };
    const nextDoc = createBlankDocument({
      mode: targetMode,
      sequence: seq,
      sender: profileStore.businessProfile,
    });
    activeDocument.value = nextDoc;
    return nextDoc;
  }

  /**
   * Clears the active workspace to a clean blank document (preserving saved business profile defaults)
   * while saving an undo snapshot.
   */
  function clearToBlank(): DocumentModel {
    const profileStore = useProfileStore();
    undoSnapshot.value = {
      kind: 'document',
      document: clonePlain(activeDocument.value),
    };
    const mode = activeDocument.value.mode;
    const seq = counters.value[mode];
    const blank = createBlankDocument({
      mode,
      sequence: seq,
      sender: profileStore.businessProfile,
    });
    activeDocument.value = blank;
    return blank;
  }

  function undoLastDeletion(): boolean {
    const snap = undoSnapshot.value;
    if (!snap) return false;
    undoSnapshot.value = null;

    if (snap.kind === 'draft') {
      if (!drafts.value.some((d) => d.id === snap.draft.id)) {
        drafts.value.unshift(clonePlain(snap.draft));
      }
      return true;
    }

    if (snap.kind === 'items') {
      activeDocument.value.items = clonePlain(snap.items);
      activeDocument.value.updatedAt = new Date().toISOString();
      return true;
    }

    activeDocument.value = clonePlain(snap.document);
    return true;
  }

  function applyBusinessProfileToActive(profile: BusinessProfile): void {
    activeDocument.value.sender = clonePlain(profile);
    activeDocument.value.paymentDetails = clonePlain(profile.defaultPaymentDetails);
    touchActive();
  }

  function applySavedClientToActive(client: ClientInfo): void {
    activeDocument.value.client = {
      name: client.name,
      company: client.company,
      email: client.email,
      phone: client.phone,
      address: client.address,
      taxId: client.taxId,
    };
    touchActive();
  }

  function serializeState(): PersistedStateV1 {
    const profileStore = useProfileStore();
    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: new Date().toISOString(),
      counters: clonePlain(counters.value),
      activeDocumentId: activeDocument.value.id,
      activeDocument: clonePlain(activeDocument.value),
      drafts: clonePlain(drafts.value),
      businessProfile: clonePlain(profileStore.businessProfile),
      savedClients: clonePlain(profileStore.savedClients),
    };
  }

  function exportFullBackup(): BackupPayload {
    return createBackupPayload(serializeState());
  }

  function importFullBackup(raw: unknown, strategy: ImportStrategy): ImportResult {
    const validated = validateBackupPayload(raw);
    if (!validated.ok) {
      return { ok: false, message: validated.error };
    }

    const incoming = validated.value.data;
    const profileStore = useProfileStore();

    if (strategy === 'replace') {
      hydrate(incoming);
      profileStore.hydrate(incoming.businessProfile, incoming.savedClients);
      return {
        ok: true,
        message: 'Backup restored successfully.',
        draftsCount: incoming.drafts.length,
        clientsCount: incoming.savedClients.length,
      };
    }

    // Merge strategy: keep newer updatedAt per draft ID and merge counters upward.
    const byId = new Map(drafts.value.map((d) => [d.id, d]));
    for (const draft of incoming.drafts) {
      const existing = byId.get(draft.id);
      if (!existing || draft.updatedAt > existing.updatedAt) {
        byId.set(draft.id, clonePlain(draft));
      }
    }
    drafts.value = Array.from(byId.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
    counters.value = {
      invoice: Math.max(counters.value.invoice, incoming.counters.invoice),
      quotation: Math.max(counters.value.quotation, incoming.counters.quotation),
    };
    profileStore.mergeImportedClients(incoming.savedClients);
    if (!profileStore.businessProfile.name && incoming.businessProfile.name) {
      const { defaultPaymentDetails, ...profileFields } = incoming.businessProfile;
      profileStore.updateBusinessProfile(profileFields);
      const localPay = profileStore.businessProfile.defaultPaymentDetails;
      if (!localPay.bankOrProvider && !localPay.accountName && !localPay.accountNumber) {
        profileStore.updateDefaultPaymentDetails(defaultPaymentDetails);
      }
    }

    return {
      ok: true,
      message: 'Backup merged cleanly with your local data.',
      draftsCount: incoming.drafts.length,
      clientsCount: incoming.savedClients.length,
    };
  }

  return {
    activeDocument,
    drafts,
    counters,
    searchQuery,
    modeFilter,
    undoSnapshot,
    totals,
    currencyConfig,
    documentHeading,
    dateFieldLabel,
    filteredDrafts,
    hydrate,
    setMode,
    setIssueDate,
    applyPaymentTermsPreset,
    setCurrency,
    setTemplate,
    setPaperSize,
    addLineItem,
    duplicateLineItem,
    removeLineItem,
    reorderLineItems,
    clearAllLineItems,
    saveCurrentAsDraft,
    loadDraft,
    duplicateDraft,
    deleteDraft,
    convertQuotationToInvoice,
    createNewDocument,
    clearToBlank,
    undoLastDeletion,
    applyBusinessProfileToActive,
    applySavedClientToActive,
    serializeState,
    exportFullBackup,
    importFullBackup,
  };
});
