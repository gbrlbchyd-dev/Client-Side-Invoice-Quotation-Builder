import { defineStore } from 'pinia';
import { ref } from 'vue';
import { createId } from '../constants/sampleDocument';
import type { StorageQuotaInfo } from '../types/storage';
import type { ThemeMode, ToastAction, ToastMessage, ToastVariant, WorkspaceTab } from '../types/ui';
import { ESTIMATED_QUOTA_BYTES, THEME_STORAGE_KEY, getStorageQuotaInfo } from '../utils/storage';

export interface PushToastOptions {
  text: string;
  variant?: ToastVariant;
  durationMs?: number;
  action?: ToastAction;
}

export const useUiStore = defineStore('ui', () => {
  const themeMode = ref<ThemeMode>('system');
  const mobileTab = ref<WorkspaceTab>('edit');
  const isExportingPdf = ref(false);
  const recoveryNotice = ref<string | null>(null);
  const quotaBannerDismissed = ref(false);
  const toasts = ref<ToastMessage[]>([]);
  const storageQuota = ref<StorageQuotaInfo>({
    usedBytes: 0,
    estimatedLimitBytes: ESTIMATED_QUOTA_BYTES,
    percentUsed: 0,
    status: 'ok',
  });

  function applyThemeToDom(mode: ThemeMode): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (mode === 'system') {
      delete root.dataset.theme;
    } else {
      root.dataset.theme = mode;
    }
  }

  function hydrateTheme(): void {
    try {
      if (typeof window === 'undefined') return;
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      themeMode.value = stored === 'light' || stored === 'dark' ? stored : 'system';
    } catch {
      themeMode.value = 'system';
    }
    applyThemeToDom(themeMode.value);
  }

  function setThemeMode(mode: ThemeMode): void {
    themeMode.value = mode;
    applyThemeToDom(mode);
    try {
      if (typeof window === 'undefined') return;
      if (mode === 'system') {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, mode);
      }
    } catch {
      // Theme remains applied in memory if storage is blocked.
    }
  }

  function cycleThemeMode(): void {
    const next: ThemeMode =
      themeMode.value === 'system'
        ? 'dark'
        : themeMode.value === 'dark'
          ? 'light'
          : 'system';
    setThemeMode(next);
  }

  function setMobileTab(tab: WorkspaceTab): void {
    mobileTab.value = tab;
  }

  function setExportingPdf(exporting: boolean): void {
    isExportingPdf.value = exporting;
  }

  function refreshStorageQuota(): void {
    const info = getStorageQuotaInfo();
    storageQuota.value = info;
    if (info.status === 'ok') {
      quotaBannerDismissed.value = false;
    }
  }

  function markQuotaExceeded(): void {
    storageQuota.value = {
      ...storageQuota.value,
      percentUsed: 100,
      status: 'critical',
    };
    quotaBannerDismissed.value = false;
  }

  function dismissQuotaWarning(): void {
    if (storageQuota.value.status === 'warning') {
      quotaBannerDismissed.value = true;
    }
  }

  function setRecoveryNotice(message: string | null): void {
    recoveryNotice.value = message;
  }

  function pushToast(options: PushToastOptions): string {
    const id = createId('toast');
    const toast: ToastMessage = {
      id,
      text: options.text,
      variant: options.variant ?? 'info',
      durationMs: options.durationMs ?? 5000,
      action: options.action,
    };
    // Keep at most 4 stacked notifications visible to minimize visual noise.
    toasts.value = [...toasts.value.slice(-3), toast];
    return id;
  }

  function dismissToast(id: string): void {
    toasts.value = toasts.value.filter((item) => item.id !== id);
  }

  function clearToasts(): void {
    toasts.value = [];
  }

  return {
    themeMode,
    mobileTab,
    isExportingPdf,
    recoveryNotice,
    quotaBannerDismissed,
    toasts,
    storageQuota,
    hydrateTheme,
    setThemeMode,
    cycleThemeMode,
    setMobileTab,
    setExportingPdf,
    refreshStorageQuota,
    markQuotaExceeded,
    dismissQuotaWarning,
    setRecoveryNotice,
    pushToast,
    dismissToast,
    clearToasts,
  };
});
