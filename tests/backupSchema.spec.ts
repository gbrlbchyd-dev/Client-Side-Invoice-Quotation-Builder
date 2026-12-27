import { describe, expect, it } from 'vitest';
import { createSampleInvoice, createSampleSavedClients } from '../src/constants/sampleDocument';
import type { PersistedStateV1 } from '../src/types/storage';
import {
  BACKUP_APP_ID,
  MAX_LOGO_DATA_URL_LENGTH,
  createBackupPayload,
  isSafeLogoDataUrl,
  validateBackupPayload,
  validateDocumentModel,
  validatePersistedState,
} from '../src/utils/backupSchema';

function makeValidState(): PersistedStateV1 {
  const doc = createSampleInvoice(new Date('2026-12-26T00:00:00.000Z'));
  return {
    schemaVersion: 1,
    updatedAt: doc.updatedAt,
    counters: { invoice: 2, quotation: 1 },
    activeDocumentId: doc.id,
    activeDocument: doc,
    drafts: [doc],
    businessProfile: doc.sender,
    savedClients: createSampleSavedClients(new Date('2026-12-26T00:00:00.000Z')),
  };
}

describe('isSafeLogoDataUrl', () => {
  it('accepts safe raster PNG/JPEG/WebP base64 data URLs', () => {
    expect(isSafeLogoDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(isSafeLogoDataUrl('data:image/jpeg;base64,/9j/4AAQ')).toBe(true);
    expect(isSafeLogoDataUrl('data:image/webp;base64,UklGRh4A')).toBe(true);
  });

  it('rejects SVG, remote URLs, javascript URLs, and oversized payloads', () => {
    expect(isSafeLogoDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isSafeLogoDataUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeLogoDataUrl('https://evil.example/logo.png')).toBe(false);
    expect(isSafeLogoDataUrl(`data:image/png;base64,${'A'.repeat(MAX_LOGO_DATA_URL_LENGTH)}`)).toBe(false);
  });
});

describe('validateDocumentModel', () => {
  it('sanitizes invalid currency, accent hex, impossible date, and unsafe logo', () => {
    const raw = createSampleInvoice(new Date('2026-12-26T00:00:00.000Z'));
    const mutated: unknown = {
      ...raw,
      currencyCode: 'ZZZ',
      accentColor: 'not-a-color',
      issueDate: '2026-02-29', // invalid non-leap date
      dueOrValidityDate: 'bad-date',
      sender: {
        ...raw.sender,
        logoDataUrl: 'data:image/svg+xml;base64,PHN2Zz48c2NyaXB0Lz48L3N2Zz4=',
      },
      pricing: {
        ...raw.pricing,
        taxRateBps: 99_999, // clamped to 10,000
      },
    };

    const res = validateDocumentModel(mutated);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.currencyCode).toBe('PHP');
    expect(res.value.accentColor).toBe('#0F766E');
    expect(res.value.sender.logoDataUrl).toBeNull();
    expect(res.value.pricing.taxRateBps).toBe(10_000);
    expect(res.value.issueDate).not.toBe('2026-02-29');
  });

  it('rejects documents missing id or items array', () => {
    expect(validateDocumentModel(null).ok).toBe(false);
    expect(validateDocumentModel({ items: [] }).ok).toBe(false);
    expect(validateDocumentModel({ id: 'x', items: 'bad' }).ok).toBe(false);
  });

  it('clamps extreme imported line-item quantities', () => {
    const raw = createSampleInvoice(new Date('2026-12-26T00:00:00.000Z'));
    const first = raw.items[0]!;
    const mutated = {
      ...raw,
      items: [{ ...first, quantity: 1e20 }],
    };
    const res = validateDocumentModel(mutated);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.items[0]?.quantity).toBe(1_000_000_000);
  });
});

describe('validateBackupPayload & validatePersistedState', () => {
  it('round-trips a freshly created BackupPayload cleanly', () => {
    const payload = createBackupPayload(makeValidState());
    expect(payload.app).toBe(BACKUP_APP_ID);

    const validated = validateBackupPayload(JSON.parse(JSON.stringify(payload)));
    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.value.data.drafts.length).toBe(1);
    expect(validated.value.data.savedClients.length).toBe(1);
  });

  it('rejects unrecognized apps, unsupported schema versions, and malformed structures', () => {
    const valid = createBackupPayload(makeValidState());
    expect(validateBackupPayload({ ...valid, app: 'other-app' }).ok).toBe(false);
    expect(validateBackupPayload({ ...valid, schemaVersion: 2 }).ok).toBe(false);
    expect(validateBackupPayload('raw string').ok).toBe(false);
    expect(validatePersistedState({ schemaVersion: 1, drafts: 'oops' }).ok).toBe(false);
  });

  it('rejects duplicate draft IDs and duplicate saved client IDs', () => {
    const state = makeValidState();
    const dupDrafts = {
      ...state,
      drafts: [state.activeDocument, { ...state.activeDocument }],
    };
    expect(validatePersistedState(dupDrafts).ok).toBe(false);

    const firstClient = state.savedClients[0]!;
    const dupClients = {
      ...state,
      savedClients: [firstClient, { ...firstClient }],
    };
    expect(validatePersistedState(dupClients).ok).toBe(false);
  });

  it('normalizes invalid createdAt/updatedAt timestamps to valid ISO strings', () => {
    const raw = createSampleInvoice(new Date('2026-12-26T00:00:00.000Z'));
    const res = validateDocumentModel({
      ...raw,
      createdAt: 'not-a-timestamp',
      updatedAt: 'also-invalid',
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(Number.isNaN(Date.parse(res.value.createdAt))).toBe(false);
    expect(Number.isNaN(Date.parse(res.value.updatedAt))).toBe(false);
  });
});
