import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { useDocumentStore } from '../src/stores/useDocumentStore';
import { useProfileStore } from '../src/stores/useProfileStore';

describe('useDocumentStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('rescales monetary minor units when switching between 2-decimal and 0-decimal currencies', () => {
    const store = useDocumentStore();
    store.activeDocument.currencyCode = 'PHP';
    const item = store.activeDocument.items[0]!;
    item.unitPriceMinor = 15_050; // ₱150.50
    item.discountType = 'fixed';
    item.discountValue = 1_000; // ₱10.00
    store.activeDocument.pricing.globalDiscountType = 'percentage';
    store.activeDocument.pricing.globalDiscountValue = 1_000; // 10% (must NOT rescale)
    store.activeDocument.pricing.shippingMinor = 2_549; // ₱25.49

    store.setCurrency('JPY');
    expect(store.activeDocument.currencyCode).toBe('JPY');
    expect(item.unitPriceMinor).toBe(151); // half-away-from-zero
    expect(item.discountValue).toBe(10);
    expect(store.activeDocument.pricing.globalDiscountValue).toBe(1_000);
    expect(store.activeDocument.pricing.shippingMinor).toBe(25);

    store.setCurrency('USD');
    expect(store.activeDocument.currencyCode).toBe('USD');
    expect(item.unitPriceMinor).toBe(15_100);
    expect(item.discountValue).toBe(1_000);
    expect(store.activeDocument.pricing.globalDiscountValue).toBe(1_000);
    expect(store.activeDocument.pricing.shippingMinor).toBe(2_500);
  });

  it('preserves terms preset and syncs unsaved edits when converting a quotation to an invoice', () => {
    const store = useDocumentStore();
    store.setMode('quotation');
    store.applyPaymentTermsPreset('net_30');
    store.saveCurrentAsDraft();
    const quoteId = store.activeDocument.id;

    // Modify quotation after saving before converting
    store.activeDocument.title = 'Updated Proposal Title';

    const invoice = store.convertQuotationToInvoice();
    expect(invoice).not.toBeNull();
    expect(invoice?.mode).toBe('invoice');
    expect(invoice?.documentNumber.startsWith('INV-')).toBe(true);
    expect(invoice?.convertedFromId).toBe(quoteId);
    expect(invoice?.paymentTermsPreset).toBe('net_30');
    expect(invoice?.title).toBe('Updated Proposal Title');

    const savedQuote = store.drafts.find((d) => d.id === quoteId);
    expect(savedQuote?.title).toBe('Updated Proposal Title');
  });

  it('supports undo after deleting a single line item', () => {
    const store = useDocumentStore();
    const initialCount = store.activeDocument.items.length;
    const firstId = store.activeDocument.items[0]!.id;

    expect(store.removeLineItem(firstId)).toBe(true);
    expect(store.activeDocument.items.length).toBe(initialCount - 1);

    expect(store.undoLastDeletion()).toBe(true);
    expect(store.activeDocument.items.length).toBe(initialCount);
    expect(store.activeDocument.items[0]?.id).toBe(firstId);
  });

  it('clears isSample via setTemplate and setPaperSize', () => {
    const store = useDocumentStore();
    expect(store.activeDocument.isSample).toBe(true);
    store.setTemplate('minimal');
    expect(store.activeDocument.templateId).toBe('minimal');
    expect(store.activeDocument.isSample).toBe(false);

    store.activeDocument.isSample = true;
    store.setPaperSize('LETTER');
    expect(store.activeDocument.paperSize).toBe('LETTER');
    expect(store.activeDocument.isSample).toBe(false);
  });

  it('preserves saved business profile defaults on clearToBlank', () => {
    const docStore = useDocumentStore();
    const profileStore = useProfileStore();
    profileStore.updateBusinessProfile({ name: 'Acme Studio', email: 'hi@acme.example' });

    const blank = docStore.clearToBlank();
    expect(blank.sender.name).toBe('Acme Studio');
    expect(blank.sender.email).toBe('hi@acme.example');
    expect(blank.isSample).toBe(false);
  });

  it('merges and replaces backups cleanly', () => {
    const docStore = useDocumentStore();
    docStore.saveCurrentAsDraft();
    const backup = docStore.exportFullBackup();

    docStore.createNewDocument('quotation');
    docStore.saveCurrentAsDraft();
    expect(docStore.drafts.length).toBe(2);

    const mergeRes = docStore.importFullBackup(backup, 'merge');
    expect(mergeRes.ok).toBe(true);
    expect(docStore.drafts.length).toBe(2);

    const replaceRes = docStore.importFullBackup(backup, 'replace');
    expect(replaceRes.ok).toBe(true);
    expect(docStore.drafts.length).toBe(1);
  });

  it('tracks schemaVersion and refuses to overwrite state on invalid backup imports', () => {
    const docStore = useDocumentStore();
    docStore.activeDocument.title = 'Protected Work';
    docStore.saveCurrentAsDraft();

    const serialized = docStore.serializeState();
    expect(serialized.schemaVersion).toBe(1);

    const badRes = docStore.importFullBackup({ app: 'wrong', schemaVersion: 99, data: {} }, 'replace');
    expect(badRes.ok).toBe(false);
    expect(docStore.activeDocument.title).toBe('Protected Work');
    expect(docStore.drafts.length).toBe(1);
  });

  it('preserves existing defaultPaymentDetails when merging an imported profile name', () => {
    const docStore = useDocumentStore();
    const profileStore = useProfileStore();
    const backup = docStore.exportFullBackup();
    backup.data.businessProfile.name = 'Imported Studio';
    backup.data.businessProfile.defaultPaymentDetails.bankOrProvider = 'Imported Bank';

    profileStore.updateBusinessProfile({ name: '' });
    profileStore.updateDefaultPaymentDetails({
      bankOrProvider: 'Local Bank',
      accountName: 'Local Owner',
      accountNumber: '1234',
    });

    const res = docStore.importFullBackup(backup, 'merge');
    expect(res.ok).toBe(true);
    expect(profileStore.businessProfile.name).toBe('Imported Studio');
    expect(profileStore.businessProfile.defaultPaymentDetails.bankOrProvider).toBe('Local Bank');
  });
});
