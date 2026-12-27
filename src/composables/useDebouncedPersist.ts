import { nextTick, onMounted, onUnmounted, watch } from 'vue';
import { useDocumentStore } from '../stores/useDocumentStore';
import { useProfileStore } from '../stores/useProfileStore';
import { useUiStore } from '../stores/useUiStore';
import {
  STATE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  type StorageWriteResult,
  safeReadStorageState,
  safeWriteStorageState,
} from '../utils/storage';

const PERSIST_DEBOUNCE_MS = 300;

/**
 * Hydrates Pinia stores from versioned localStorage on mount and persists
 * state changes atomically with a 300 ms debounce (Doherty Threshold < 100 ms UI updates).
 * Also flushes immediately on `pagehide`/`visibilitychange` and syncs across browser tabs.
 */
export function useDebouncedPersist(): {
  flushNow: (force?: boolean) => StorageWriteResult | null;
} {
  const documentStore = useDocumentStore();
  const profileStore = useProfileStore();
  const uiStore = useUiStore();

  let timerId: number | null = null;
  let dirty = false;
  let isHydrating = false;
  let warnedUnavailable = false;

  function flushNow(force = false): StorageWriteResult | null {
    if (timerId !== null) {
      window.clearTimeout(timerId);
      timerId = null;
    }
    if ((!dirty && !force) || isHydrating) return null;
    dirty = false;

    const result = safeWriteStorageState(documentStore.serializeState());
    if (result.quotaExceeded) {
      uiStore.markQuotaExceeded();
      uiStore.pushToast({
        text: 'Browser storage is full. Export a JSON backup to prevent losing edits.',
        variant: 'error',
        durationMs: 0,
      });
      return result;
    }
    if (result.unavailable && !warnedUnavailable) {
      warnedUnavailable = true;
      uiStore.pushToast({
        text: 'Browser storage is unavailable. Changes will stay in memory — download a JSON backup before closing this tab.',
        variant: 'warning',
        durationMs: 0,
      });
    }
    uiStore.refreshStorageQuota();
    return result;
  }

  function schedulePersist(): void {
    if (isHydrating || typeof window === 'undefined') return;
    dirty = true;
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
    timerId = window.setTimeout(() => {
      flushNow();
    }, PERSIST_DEBOUNCE_MS);
  }

  function hydrateFromStorage(): void {
    isHydrating = true;
    const read = safeReadStorageState();
    if (read.state) {
      documentStore.hydrate(read.state);
      profileStore.hydrate(read.state.businessProfile, read.state.savedClients);
    } else {
      // First visit: keep realistic sample invoice active and mirror sender profile defaults.
      profileStore.hydrate(
        documentStore.activeDocument.sender,
        profileStore.savedClients,
      );
      if (read.recoveredFromCorruption) {
        uiStore.setRecoveryNotice(
          'Previous browser data was corrupted and could not be read. A fresh workspace was loaded.',
        );
      }
    }
    uiStore.refreshStorageQuota();
    void nextTick(() => {
      isHydrating = false;
    });
  }

  function handleStorageEvent(event: StorageEvent): void {
    if (event.key === THEME_STORAGE_KEY) {
      uiStore.hydrateTheme();
      return;
    }
    if (event.key !== STATE_STORAGE_KEY) return;
    if (dirty) {
      uiStore.pushToast({
        text: 'Another tab updated saved data. Reload to pull those changes without losing current edits.',
        variant: 'info',
        durationMs: 6000,
      });
      return;
    }
    const read = safeReadStorageState();
    if (!read.state) return;
    isHydrating = true;
    documentStore.hydrate(read.state);
    profileStore.hydrate(read.state.businessProfile, read.state.savedClients);
    uiStore.refreshStorageQuota();
    void nextTick(() => {
      isHydrating = false;
    });
  }

  function handleVisibilityChange(): void {
    if (document.visibilityState === 'hidden') {
      flushNow();
    }
  }

  function handlePageHide(): void {
    flushNow();
  }

  const stopWatching = watch(
    () => [
      documentStore.activeDocument,
      documentStore.drafts,
      documentStore.counters,
      profileStore.businessProfile,
      profileStore.savedClients,
    ],
    schedulePersist,
    { deep: true },
  );

  onMounted(() => {
    uiStore.hydrateTheme();
    hydrateFromStorage();
    window.addEventListener('storage', handleStorageEvent);
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);
  });

  onUnmounted(() => {
    flushNow();
    stopWatching();
    window.removeEventListener('storage', handleStorageEvent);
    window.removeEventListener('pagehide', handlePageHide);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  });

  return { flushNow };
}
