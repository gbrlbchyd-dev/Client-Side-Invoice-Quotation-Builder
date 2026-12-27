import { DEFAULT_CURRENCY_CODE, isCurrencyCode } from '../constants/currencies';
import { DEFAULT_ACCENT_COLOR, DEFAULT_TEMPLATE_ID, isTemplateId } from '../constants/templates';
import type { CurrencyCode, DateDisplayFormat } from '../types/currency';
import type {
  DiscountType,
  DocumentDisclosureFlags,
  DocumentMode,
  DocumentModel,
  DocumentPricingConfig,
  LineItem,
  PaperSize,
  PaymentTermsPreset,
  TaxMode,
} from '../types/document';
import type { BusinessProfile, ClientInfo, PaymentDetails, SavedClient } from '../types/profile';
import type { BackupPayload, DocumentCounters, PersistedStateV1 } from '../types/storage';
import { isValidIsoDate } from './calculations';
import { normalizeHexColor } from './colorContrast';

export const BACKUP_APP_ID = 'ledgercraft-invoice-builder' as const;
export const CURRENT_SCHEMA_VERSION = 1 as const;

/** Hard ceiling for embedded logo base64 data URLs (~200 KB binary / ~270 KB string). */
export const MAX_LOGO_DATA_URL_LENGTH = 280_000;
/** Hard ceiling for imported backup JSON files (5 MB). */
export const MAX_BACKUP_FILE_BYTES = 5 * 1024 * 1024;

const SAFE_RASTER_DATA_URL_RE = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const DATE_FORMATS: readonly DateDisplayFormat[] = [
  'YYYY-MM-DD',
  'MMM D, YYYY',
  'DD/MM/YYYY',
  'MM/DD/YYYY',
];
const PAYMENT_TERMS: readonly PaymentTermsPreset[] = [
  'due_on_receipt',
  'net_7',
  'net_15',
  'net_30',
  'net_60',
  'custom',
];

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(obj: Record<string, unknown>, key: string, fallback = '', maxLen = 2000): string {
  const val = obj[key];
  if (typeof val !== 'string') return fallback;
  return val.slice(0, maxLen);
}

function readOptionalString(obj: Record<string, unknown>, key: string, maxLen = 2000): string | undefined {
  const val = obj[key];
  if (typeof val !== 'string') return undefined;
  return val.slice(0, maxLen);
}

function readIsoTimestamp(obj: Record<string, unknown>, key: string, fallback: string): string {
  const val = obj[key];
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim().slice(0, 64);
  if (!trimmed || Number.isNaN(Date.parse(trimmed))) return fallback;
  return trimmed;
}

function readNonNegativeInt(obj: Record<string, unknown>, key: string, fallback = 0, max = Number.MAX_SAFE_INTEGER): number {
  const val = obj[key];
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return fallback;
  return Math.min(max, Math.round(val));
}

function readNonNegativeNumber(obj: Record<string, unknown>, key: string, fallback = 0): number {
  const val = obj[key];
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return fallback;
  return val;
}

function readBoolean(obj: Record<string, unknown>, key: string, fallback = false): boolean {
  const val = obj[key];
  return typeof val === 'boolean' ? val : fallback;
}

function isDateDisplayFormat(value: unknown): value is DateDisplayFormat {
  return typeof value === 'string' && DATE_FORMATS.includes(value as DateDisplayFormat);
}

function isPaymentTermsPreset(value: unknown): value is PaymentTermsPreset {
  return typeof value === 'string' && PAYMENT_TERMS.includes(value as PaymentTermsPreset);
}

function isDiscountType(value: unknown): value is DiscountType {
  return value === 'percentage' || value === 'fixed';
}

function isTaxMode(value: unknown): value is TaxMode {
  return value === 'exclusive' || value === 'inclusive';
}

function isDocumentMode(value: unknown): value is DocumentMode {
  return value === 'invoice' || value === 'quotation';
}

function isPaperSize(value: unknown): value is PaperSize {
  return value === 'A4' || value === 'LETTER';
}

/**
 * Strictly validates that a logo is a safe raster data URL (PNG/JPEG/WebP) within size limits.
 * Explicitly rejects `image/svg+xml`, remote URLs, and `javascript:` payloads.
 */
export function isSafeLogoDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length === 0 || value.length > MAX_LOGO_DATA_URL_LENGTH) return false;
  return SAFE_RASTER_DATA_URL_RE.test(value);
}

function sanitizePaymentDetails(raw: unknown): PaymentDetails {
  const obj = isPlainRecord(raw) ? raw : {};
  return {
    methodLabel: readString(obj, 'methodLabel', 'Bank Transfer', 120),
    accountName: readString(obj, 'accountName', '', 160),
    accountNumber: readString(obj, 'accountNumber', '', 120),
    bankOrProvider: readString(obj, 'bankOrProvider', '', 160),
    routingOrSwift: readOptionalString(obj, 'routingOrSwift', 120),
    instructions: readOptionalString(obj, 'instructions', 1000),
  };
}

export function validateBusinessProfile(raw: unknown): ValidationResult<BusinessProfile> {
  if (!isPlainRecord(raw)) {
    return { ok: false, error: 'Business profile must be an object.' };
  }
  const logoRaw = raw['logoDataUrl'];
  const logoDataUrl = logoRaw === null || logoRaw === undefined
    ? null
    : isSafeLogoDataUrl(logoRaw)
      ? logoRaw
      : null;

  return {
    ok: true,
    value: {
      name: readString(raw, 'name', '', 200),
      email: readString(raw, 'email', '', 200),
      phone: readString(raw, 'phone', '', 80),
      address: readString(raw, 'address', '', 600),
      taxId: readString(raw, 'taxId', '', 120),
      secondaryTaxId: readOptionalString(raw, 'secondaryTaxId', 120),
      website: readOptionalString(raw, 'website', 240),
      logoDataUrl,
      defaultPaymentDetails: sanitizePaymentDetails(raw['defaultPaymentDetails']),
    },
  };
}

function sanitizeClientInfo(raw: unknown): ClientInfo {
  const obj = isPlainRecord(raw) ? raw : {};
  return {
    name: readString(obj, 'name', '', 200),
    company: readString(obj, 'company', '', 200),
    email: readString(obj, 'email', '', 200),
    phone: readString(obj, 'phone', '', 80),
    address: readString(obj, 'address', '', 600),
    taxId: readOptionalString(obj, 'taxId', 120),
  };
}

function validateSavedClient(raw: unknown): ValidationResult<SavedClient> {
  if (!isPlainRecord(raw)) return { ok: false, error: 'Saved client entry must be an object.' };
  const id = readString(raw, 'id', '', 120);
  if (!id) return { ok: false, error: 'Saved client is missing an id.' };
  const nowIso = new Date().toISOString();
  return {
    ok: true,
    value: {
      id,
      ...sanitizeClientInfo(raw),
      createdAt: readIsoTimestamp(raw, 'createdAt', nowIso),
      updatedAt: readIsoTimestamp(raw, 'updatedAt', nowIso),
    },
  };
}

const MAX_LINE_ITEM_QUANTITY = 1_000_000_000;

function validateLineItem(raw: unknown): ValidationResult<LineItem> {
  if (!isPlainRecord(raw)) return { ok: false, error: 'Line item must be an object.' };
  const id = readString(raw, 'id', '', 120);
  if (!id) return { ok: false, error: 'Line item is missing an id.' };
  const discountType = isDiscountType(raw['discountType']) ? raw['discountType'] : undefined;
  const maxDiscount = discountType === 'percentage' ? 10_000 : Number.MAX_SAFE_INTEGER;

  return {
    ok: true,
    value: {
      id,
      description: readString(raw, 'description', '', 400),
      details: readOptionalString(raw, 'details', 1000),
      quantity: Math.min(MAX_LINE_ITEM_QUANTITY, readNonNegativeNumber(raw, 'quantity', 0)),
      unit: readOptionalString(raw, 'unit', 40),
      unitPriceMinor: readNonNegativeInt(raw, 'unitPriceMinor', 0),
      discountType,
      discountValue: discountType
        ? readNonNegativeInt(raw, 'discountValue', 0, maxDiscount)
        : undefined,
    },
  };
}

function sanitizePricing(raw: unknown): DocumentPricingConfig {
  const obj = isPlainRecord(raw) ? raw : {};
  const globalDiscountType: DiscountType = isDiscountType(obj['globalDiscountType'])
    ? obj['globalDiscountType']
    : 'percentage';
  const maxGlobalDiscount = globalDiscountType === 'percentage' ? 10_000 : Number.MAX_SAFE_INTEGER;

  return {
    taxRateBps: readNonNegativeInt(obj, 'taxRateBps', 0, 10_000),
    taxLabel: readString(obj, 'taxLabel', 'VAT', 40) || 'VAT',
    taxMode: isTaxMode(obj['taxMode']) ? obj['taxMode'] : 'exclusive',
    globalDiscountType,
    globalDiscountValue: readNonNegativeInt(obj, 'globalDiscountValue', 0, maxGlobalDiscount),
    shippingMinor: readNonNegativeInt(obj, 'shippingMinor', 0),
    shippingLabel: readString(obj, 'shippingLabel', 'Shipping & Handling', 80) || 'Shipping & Handling',
  };
}

function sanitizeDisclosure(raw: unknown): DocumentDisclosureFlags {
  const obj = isPlainRecord(raw) ? raw : {};
  return {
    showLineDiscounts: readBoolean(obj, 'showLineDiscounts', false),
    showShipping: readBoolean(obj, 'showShipping', false),
    showSecondaryTaxId: readBoolean(obj, 'showSecondaryTaxId', false),
    showPaymentNotes: readBoolean(obj, 'showPaymentNotes', false),
    showItemDetails: readBoolean(obj, 'showItemDetails', false),
  };
}

export function validateDocumentModel(raw: unknown): ValidationResult<DocumentModel> {
  if (!isPlainRecord(raw)) {
    return { ok: false, error: 'Document must be an object.' };
  }
  const id = readString(raw, 'id', '', 120);
  if (!id) {
    return { ok: false, error: 'Document is missing a valid id.' };
  }
  if (!Array.isArray(raw['items'])) {
    return { ok: false, error: `Document "${id}" is missing a line items array.` };
  }
  if (raw['items'].length > 500) {
    return { ok: false, error: `Document "${id}" exceeds maximum line items limit (500).` };
  }

  const items: LineItem[] = [];
  for (const itemRaw of raw['items']) {
    const itemRes = validateLineItem(itemRaw);
    if (!itemRes.ok) return itemRes;
    items.push(itemRes.value);
  }

  const senderRes = validateBusinessProfile(raw['sender']);
  if (!senderRes.ok) return senderRes;

  const nowIso = new Date().toISOString();
  const fallbackDate = nowIso.slice(0, 10);
  const issueDateRaw = readString(raw, 'issueDate', fallbackDate, 10);
  const dueDateRaw = readString(raw, 'dueOrValidityDate', issueDateRaw, 10);
  const issueDate = isValidIsoDate(issueDateRaw) ? issueDateRaw : fallbackDate;
  const dueOrValidityDate = isValidIsoDate(dueDateRaw) ? dueDateRaw : issueDate;

  const currencyCode: CurrencyCode = isCurrencyCode(raw['currencyCode'])
    ? raw['currencyCode']
    : DEFAULT_CURRENCY_CODE;
  const accentRaw = readString(raw, 'accentColor', DEFAULT_ACCENT_COLOR, 16);
  const accentColor = normalizeHexColor(accentRaw) ?? DEFAULT_ACCENT_COLOR;

  return {
    ok: true,
    value: {
      id,
      mode: isDocumentMode(raw['mode']) ? raw['mode'] : 'invoice',
      documentNumber: readString(raw, 'documentNumber', 'INV-0001', 64),
      title: readString(raw, 'title', '', 200),
      issueDate,
      dueOrValidityDate,
      paymentTermsPreset: isPaymentTermsPreset(raw['paymentTermsPreset'])
        ? raw['paymentTermsPreset']
        : 'net_15',
      sender: senderRes.value,
      client: sanitizeClientInfo(raw['client']),
      currencyCode,
      dateDisplayFormat: isDateDisplayFormat(raw['dateDisplayFormat'])
        ? raw['dateDisplayFormat']
        : 'MMM D, YYYY',
      paperSize: isPaperSize(raw['paperSize']) ? raw['paperSize'] : 'A4',
      templateId: isTemplateId(raw['templateId']) ? raw['templateId'] : DEFAULT_TEMPLATE_ID,
      accentColor,
      items,
      pricing: sanitizePricing(raw['pricing']),
      paymentDetails: sanitizePaymentDetails(raw['paymentDetails']),
      notes: readString(raw, 'notes', '', 4000),
      terms: readString(raw, 'terms', '', 4000),
      disclosure: sanitizeDisclosure(raw['disclosure']),
      convertedFromId: readOptionalString(raw, 'convertedFromId', 120),
      isSample: readBoolean(raw, 'isSample', false),
      createdAt: readIsoTimestamp(raw, 'createdAt', nowIso),
      updatedAt: readIsoTimestamp(raw, 'updatedAt', nowIso),
    },
  };
}

function sanitizeCounters(raw: unknown): DocumentCounters {
  const obj = isPlainRecord(raw) ? raw : {};
  return {
    invoice: Math.max(1, readNonNegativeInt(obj, 'invoice', 1, 9_999_999)),
    quotation: Math.max(1, readNonNegativeInt(obj, 'quotation', 1, 9_999_999)),
  };
}

/**
 * Validates and normalizes the versioned localStorage envelope (`PersistedStateV1`).
 * Acts as the single migration entry point for future schema versions.
 */
export function validatePersistedState(raw: unknown): ValidationResult<PersistedStateV1> {
  if (!isPlainRecord(raw)) {
    return { ok: false, error: 'State payload must be a JSON object.' };
  }
  if (raw['schemaVersion'] !== CURRENT_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported schemaVersion: expected ${CURRENT_SCHEMA_VERSION}.`,
    };
  }

  const activeRes = validateDocumentModel(raw['activeDocument']);
  if (!activeRes.ok) {
    return { ok: false, error: `Invalid active document: ${activeRes.error}` };
  }

  const profileRes = validateBusinessProfile(raw['businessProfile']);
  if (!profileRes.ok) {
    return { ok: false, error: `Invalid business profile: ${profileRes.error}` };
  }

  if (!Array.isArray(raw['drafts']) || raw['drafts'].length > 500) {
    return { ok: false, error: 'Drafts list must be an array (max 500 entries).' };
  }
  const drafts: DocumentModel[] = [];
  const seenDraftIds = new Set<string>();
  for (const draftRaw of raw['drafts']) {
    const draftRes = validateDocumentModel(draftRaw);
    if (!draftRes.ok) return { ok: false, error: `Invalid draft: ${draftRes.error}` };
    if (seenDraftIds.has(draftRes.value.id)) {
      return { ok: false, error: `Duplicate draft id "${draftRes.value.id}" found in backup.` };
    }
    seenDraftIds.add(draftRes.value.id);
    drafts.push(draftRes.value);
  }

  if (!Array.isArray(raw['savedClients']) || raw['savedClients'].length > 500) {
    return { ok: false, error: 'Saved clients list must be an array (max 500 entries).' };
  }
  const savedClients: SavedClient[] = [];
  const seenClientIds = new Set<string>();
  for (const clientRaw of raw['savedClients']) {
    const clientRes = validateSavedClient(clientRaw);
    if (!clientRes.ok) return { ok: false, error: `Invalid saved client: ${clientRes.error}` };
    if (seenClientIds.has(clientRes.value.id)) {
      return { ok: false, error: `Duplicate saved client id "${clientRes.value.id}" found in backup.` };
    }
    seenClientIds.add(clientRes.value.id);
    savedClients.push(clientRes.value);
  }

  const nowIso = new Date().toISOString();
  const activeDocumentId = readString(raw, 'activeDocumentId', activeRes.value.id, 120) || activeRes.value.id;

  return {
    ok: true,
    value: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      updatedAt: readIsoTimestamp(raw, 'updatedAt', nowIso),
      counters: sanitizeCounters(raw['counters']),
      activeDocumentId,
      activeDocument: activeRes.value,
      drafts,
      businessProfile: profileRes.value,
      savedClients,
    },
  };
}

/**
 * Validates an imported `.json` backup envelope strictly before modifying store state.
 */
export function validateBackupPayload(raw: unknown): ValidationResult<BackupPayload> {
  if (!isPlainRecord(raw)) {
    return { ok: false, error: 'Backup file must contain a valid JSON object.' };
  }
  if (raw['app'] !== BACKUP_APP_ID) {
    return {
      ok: false,
      error: 'Unrecognized backup format (expected a LedgerCraft JSON backup file).',
    };
  }
  if (raw['schemaVersion'] !== CURRENT_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported backup schema version (expected v${CURRENT_SCHEMA_VERSION}).`,
    };
  }

  const dataRes = validatePersistedState(raw['data']);
  if (!dataRes.ok) {
    return { ok: false, error: dataRes.error };
  }

  return {
    ok: true,
    value: {
      app: BACKUP_APP_ID,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: readIsoTimestamp(raw, 'exportedAt', new Date().toISOString()),
      data: dataRes.value,
    },
  };
}

/**
 * Constructs a versioned BackupPayload envelope ready for `.json` download.
 */
export function createBackupPayload(state: PersistedStateV1): BackupPayload {
  return {
    app: BACKUP_APP_ID,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: state,
  };
}

/**
 * Triggers a client-side `.json` file download via Blob object URL.
 */
export function downloadJsonBackup(payload: BackupPayload, filename: string): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
