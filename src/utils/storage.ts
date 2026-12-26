import type { PersistedStateV1, StorageQuotaInfo, StorageQuotaStatus } from '../types/storage';
import { validatePersistedState } from './backupSchema';

export const STATE_STORAGE_KEY = 'invq:state:v1';
export const THEME_STORAGE_KEY = 'invq:theme';
export const CORRUPTED_BACKUP_KEY = 'invq:corrupted-backup';

/** Conservative 5 MB browser localStorage budget in bytes. */
export const ESTIMATED_QUOTA_BYTES = 5 * 1024 * 1024;
export const WARNING_USAGE_RATIO = 0.75;
export const CRITICAL_USAGE_RATIO = 0.9;

/** Minimal Storage interface allowing pure Node unit tests without jsdom. */
export interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface StorageReadResult {
  state: PersistedStateV1 | null;
  recoveredFromCorruption: boolean;
  unavailable: boolean;
  error?: string;
}

export interface StorageWriteResult {
  ok: boolean;
  quotaExceeded: boolean;
  unavailable: boolean;
  error?: string;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Estimates UTF-16 byte footprint for all `invq:*` entries (2 bytes per code unit).
 */
export function estimateStorageUsageBytes(storage?: StorageLike | null): number {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) return 0;

  let totalBytes = 0;
  try {
    for (let i = 0; i < target.length; i += 1) {
      const k = target.key(i);
      if (!k || !k.startsWith('invq:')) continue;
      const v = target.getItem(k) ?? '';
      totalBytes += (k.length + v.length) * 2;
    }
  } catch {
    return 0;
  }
  return totalBytes;
}

/**
 * Computes current localStorage quota telemetry and warning level.
 */
export function getStorageQuotaInfo(storage?: StorageLike | null): StorageQuotaInfo {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) {
    return {
      usedBytes: 0,
      estimatedLimitBytes: ESTIMATED_QUOTA_BYTES,
      percentUsed: 0,
      status: 'unavailable',
    };
  }

  const usedBytes = estimateStorageUsageBytes(target);
  const ratio = usedBytes / ESTIMATED_QUOTA_BYTES;
  const percentUsed = Math.min(100, Math.round(ratio * 100));

  let status: StorageQuotaStatus = 'ok';
  if (ratio >= CRITICAL_USAGE_RATIO) {
    status = 'critical';
  } else if (ratio >= WARNING_USAGE_RATIO) {
    status = 'warning';
  }

  return {
    usedBytes,
    estimatedLimitBytes: ESTIMATED_QUOTA_BYTES,
    percentUsed,
    status,
  };
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: unknown; code?: unknown };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

/**
 * Safely reads, parses, and validates the versioned state envelope from localStorage.
 * Corrupted payloads are backed up best-effort under `invq:corrupted-backup` before recovery.
 */
export function safeReadStorageState(storage?: StorageLike | null): StorageReadResult {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) {
    return { state: null, recoveredFromCorruption: false, unavailable: true };
  }

  let raw: string | null = null;
  try {
    raw = target.getItem(STATE_STORAGE_KEY);
  } catch (err) {
    return {
      state: null,
      recoveredFromCorruption: false,
      unavailable: true,
      error: err instanceof Error ? err.message : 'Unable to access localStorage.',
    };
  }

  if (raw === null || raw.trim() === '') {
    return { state: null, recoveredFromCorruption: false, unavailable: false };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    const validated = validatePersistedState(parsed);
    if (!validated.ok) {
      backupCorruptedRaw(target, raw);
      return {
        state: null,
        recoveredFromCorruption: true,
        unavailable: false,
        error: validated.error,
      };
    }
    return { state: validated.value, recoveredFromCorruption: false, unavailable: false };
  } catch {
    backupCorruptedRaw(target, raw);
    return {
      state: null,
      recoveredFromCorruption: true,
      unavailable: false,
      error: 'Saved browser data was corrupted and could not be parsed.',
    };
  }
}

function backupCorruptedRaw(storage: StorageLike, raw: string): void {
  try {
    // Only keep up to 500 KB of raw diagnostic backup to avoid wasting quota.
    storage.setItem(CORRUPTED_BACKUP_KEY, raw.slice(0, 500_000));
  } catch {
    // Best-effort only.
  }
}

/**
 * Safely serializes and writes the versioned state envelope to localStorage.
 */
export function safeWriteStorageState(
  state: PersistedStateV1,
  storage?: StorageLike | null,
): StorageWriteResult {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) {
    return { ok: false, quotaExceeded: false, unavailable: true, error: 'localStorage is unavailable.' };
  }

  try {
    const serialized = JSON.stringify(state);
    target.setItem(STATE_STORAGE_KEY, serialized);
    return { ok: true, quotaExceeded: false, unavailable: false };
  } catch (err) {
    if (isQuotaExceededError(err)) {
      return {
        ok: false,
        quotaExceeded: true,
        unavailable: false,
        error: 'Browser storage is full. Export a JSON backup and delete old drafts or compress your logo.',
      };
    }
    return {
      ok: false,
      quotaExceeded: false,
      unavailable: true,
      error: err instanceof Error ? err.message : 'Failed to save to localStorage.',
    };
  }
}

/**
 * Formats byte sizes cleanly for storage quota UI labels (e.g. "148 KB", "4.2 MB").
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
