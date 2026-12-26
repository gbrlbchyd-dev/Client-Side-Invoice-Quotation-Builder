import type { DocumentModel } from './document';
import type { BusinessProfile, SavedClient } from './profile';

/** Sequential counters for auto-generated document numbers. */
export interface DocumentCounters {
  invoice: number;
  quotation: number;
}

/**
 * Atomic versioned persistence envelope stored under `invq:state:v1`.
 */
export interface PersistedStateV1 {
  schemaVersion: 1;
  updatedAt: string; // ISO 8601 timestamp
  counters: DocumentCounters;
  activeDocumentId: string;
  activeDocument: DocumentModel;
  drafts: DocumentModel[];
  businessProfile: BusinessProfile;
  savedClients: SavedClient[];
}

/**
 * Exported JSON backup payload for device-to-device portability.
 */
export interface BackupPayload {
  app: 'ledgercraft-invoice-builder';
  schemaVersion: 1;
  exportedAt: string; // ISO 8601 timestamp
  data: PersistedStateV1;
}

export type StorageQuotaStatus = 'ok' | 'warning' | 'critical' | 'unavailable';

export interface StorageQuotaInfo {
  usedBytes: number;
  estimatedLimitBytes: number;
  percentUsed: number;
  status: StorageQuotaStatus;
}

export type ImportStrategy = 'merge' | 'replace';

export interface ImportResult {
  ok: boolean;
  message: string;
  draftsCount?: number;
  clientsCount?: number;
}
