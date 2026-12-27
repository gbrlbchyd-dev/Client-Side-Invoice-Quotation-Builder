import { describe, expect, it } from 'vitest';
import { createSampleInvoice, createSampleSavedClients } from '../src/constants/sampleDocument';
import type { PersistedStateV1 } from '../src/types/storage';
import {
  CORRUPTED_BACKUP_KEY,
  ESTIMATED_QUOTA_BYTES,
  LOGO_REF_SENTINEL,
  STATE_STORAGE_KEY,
  clearCorruptedBackup,
  compactStateLogos,
  estimateStorageUsageBytes,
  expandStateLogos,
  formatBytes,
  getStorageQuotaInfo,
  safeReadStorageState,
  safeWriteStorageState,
  type StorageLike,
} from '../src/utils/storage';

function createMemoryStorage(initial?: Record<string, string>): StorageLike {
  const map = new Map<string, string>(Object.entries(initial ?? {}));
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

function makeSampleState(): PersistedStateV1 {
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

describe('safe localStorage persistence', () => {
  it('writes and reads back a valid versioned state envelope', () => {
    const store = createMemoryStorage();
    const state = makeSampleState();

    const writeRes = safeWriteStorageState(state, store);
    expect(writeRes.ok).toBe(true);
    expect(writeRes.quotaExceeded).toBe(false);

    const readRes = safeReadStorageState(store);
    expect(readRes.recoveredFromCorruption).toBe(false);
    expect(readRes.state?.schemaVersion).toBe(1);
    expect(readRes.state?.activeDocument.documentNumber).toBe('INV-0001');
  });

  it('backs up corrupted JSON and recovers cleanly without throwing', () => {
    const corrupt = '{not valid json!!!';
    const store = createMemoryStorage({ [STATE_STORAGE_KEY]: corrupt });

    const readRes = safeReadStorageState(store);
    expect(readRes.state).toBeNull();
    expect(readRes.recoveredFromCorruption).toBe(true);
    expect(store.getItem(CORRUPTED_BACKUP_KEY)).toBe(corrupt);
  });

  it('backs up invalid schema envelopes and recovers cleanly', () => {
    const wrongVersion = JSON.stringify({ schemaVersion: 99 });
    const store = createMemoryStorage({ [STATE_STORAGE_KEY]: wrongVersion });

    const readRes = safeReadStorageState(store);
    expect(readRes.state).toBeNull();
    expect(readRes.recoveredFromCorruption).toBe(true);
    expect(store.getItem(CORRUPTED_BACKUP_KEY)).toBe(wrongVersion);
  });

  it('reports QuotaExceededError gracefully when storage is full', () => {
    const fullStore: StorageLike = {
      length: 0,
      key: () => null,
      getItem: () => null,
      removeItem: () => undefined,
      setItem: () => {
        const err = new Error('Storage full');
        err.name = 'QuotaExceededError';
        throw err;
      },
    };

    const res = safeWriteStorageState(makeSampleState(), fullStore);
    expect(res.ok).toBe(false);
    expect(res.quotaExceeded).toBe(true);
    expect(res.unavailable).toBe(false);
  });

  it('reports unavailable cleanly when storage is null', () => {
    expect(safeReadStorageState(null).unavailable).toBe(true);
    expect(safeWriteStorageState(makeSampleState(), null).unavailable).toBe(true);
    expect(getStorageQuotaInfo(null).status).toBe('unavailable');
  });
});

describe('storage quota estimation and formatting', () => {
  it('measures only invq:* keys using UTF-16 byte width', () => {
    const store = createMemoryStorage({
      'invq:theme': 'dark',
      'unrelated:key': 'x'.repeat(1000),
    });
    const expected = ('invq:theme'.length + 'dark'.length) * 2;
    expect(estimateStorageUsageBytes(store)).toBe(expected);
  });

  it('flags warning at >=75% and critical at >=90%', () => {
    const key = 'invq:state:v1';
    const warnChars = Math.ceil((ESTIMATED_QUOTA_BYTES * 0.76) / 2);
    const critChars = Math.ceil((ESTIMATED_QUOTA_BYTES * 0.92) / 2);

    const warnStore = createMemoryStorage({ [key]: 'a'.repeat(warnChars) });
    expect(getStorageQuotaInfo(warnStore).status).toBe('warning');

    const critStore = createMemoryStorage({ [key]: 'a'.repeat(critChars) });
    expect(getStorageQuotaInfo(critStore).status).toBe('critical');
  });

  it('formats byte counts cleanly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(200 * 1024)).toBe('200 KB');
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2.50 MB');
  });
});

describe('logo deduplication and corrupted backup cleanup', () => {
  it('stores matching profile logo once on disk and restores it on read', () => {
    const logo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ';
    const state = makeSampleState();
    state.businessProfile.logoDataUrl = logo;
    state.activeDocument.sender.logoDataUrl = logo;
    state.drafts = [
      { ...state.activeDocument, id: 'd1', sender: { ...state.activeDocument.sender, logoDataUrl: logo } },
      { ...state.activeDocument, id: 'd2', sender: { ...state.activeDocument.sender, logoDataUrl: logo } },
      { ...state.activeDocument, id: 'd3', sender: { ...state.activeDocument.sender, logoDataUrl: null } },
    ];

    const compacted = compactStateLogos(state);
    expect(compacted.businessProfile.logoDataUrl).toBe(logo);
    expect(compacted.activeDocument.sender.logoDataUrl).toBe(LOGO_REF_SENTINEL);
    expect(compacted.drafts[0]?.sender.logoDataUrl).toBe(LOGO_REF_SENTINEL);
    expect(compacted.drafts[2]?.sender.logoDataUrl).toBeNull();

    const expanded = expandStateLogos(compacted) as PersistedStateV1;
    expect(expanded.activeDocument.sender.logoDataUrl).toBe(logo);
    expect(expanded.drafts[0]?.sender.logoDataUrl).toBe(logo);
    expect(expanded.drafts[2]?.sender.logoDataUrl).toBeNull();

    const store = createMemoryStorage();
    expect(safeWriteStorageState(state, store).ok).toBe(true);
    const rawOnDisk = store.getItem(STATE_STORAGE_KEY) ?? '';
    expect(rawOnDisk.includes(LOGO_REF_SENTINEL)).toBe(true);

    const readBack = safeReadStorageState(store);
    expect(readBack.state?.activeDocument.sender.logoDataUrl).toBe(logo);
    expect(readBack.state?.drafts[1]?.sender.logoDataUrl).toBe(logo);
    expect(readBack.state?.drafts[2]?.sender.logoDataUrl).toBeNull();
  });

  it('does not expand non-raster SVG data URLs from profile logos', () => {
    const svgLogo = 'data:image/svg+xml;base64,PHN2Zy8+';
    const state = makeSampleState();
    state.businessProfile.logoDataUrl = svgLogo;
    state.activeDocument.sender.logoDataUrl = LOGO_REF_SENTINEL;

    const expanded = expandStateLogos(state) as PersistedStateV1;
    expect(expanded.activeDocument.sender.logoDataUrl).toBe(LOGO_REF_SENTINEL);
  });

  it('clears retained corrupted backup diagnostic key cleanly', () => {
    const store = createMemoryStorage({ [CORRUPTED_BACKUP_KEY]: '{broken' });
    clearCorruptedBackup(store);
    expect(store.getItem(CORRUPTED_BACKUP_KEY)).toBeNull();
  });
});
