<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';

type ThemeChoice = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'invq:theme';
const themeChoice = ref<ThemeChoice>('system');

function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === 'system') {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = choice;
  }
}

function cycleTheme(): void {
  const next: ThemeChoice =
    themeChoice.value === 'system'
      ? 'dark'
      : themeChoice.value === 'dark'
        ? 'light'
        : 'system';

  themeChoice.value = next;
  applyTheme(next);

  try {
    if (next === 'system') {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    }
  } catch {
    // Theme remains active in memory even when storage is restricted.
  }
}

function handleStorage(event: StorageEvent): void {
  if (event.key !== THEME_STORAGE_KEY) return;
  const val = event.newValue;
  themeChoice.value = val === 'light' || val === 'dark' ? val : 'system';
  applyTheme(themeChoice.value);
}

onMounted(() => {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') {
      themeChoice.value = stored;
    }
  } catch {
    // Ignore restricted storage access.
  }
  window.addEventListener('storage', handleStorage);
});

onUnmounted(() => {
  window.removeEventListener('storage', handleStorage);
});
</script>

<template>
  <div class="min-h-dvh flex flex-col">
    <header
      class="sticky top-0 z-10 border-b px-4 py-3 sm:px-6 flex items-center justify-between gap-4"
      style="background-color: var(--surface-panel); border-color: var(--border-subtle)"
    >
      <div class="flex items-center gap-3 min-w-0">
        <img src="/favicon.svg" alt="" width="28" height="28" class="shrink-0 rounded-md" />
        <div class="min-w-0">
          <h1 class="text-sm font-semibold tracking-tight truncate">
            LedgerCraft — Invoice &amp; Quotation Builder
          </h1>
          <p class="text-xs truncate" style="color: var(--text-secondary)">
            Your data never leaves this browser
          </p>
        </div>
      </div>

      <button
        type="button"
        class="min-h-11 min-w-11 px-3 rounded-lg border text-sm font-medium cursor-pointer transition-colors"
        style="
          background-color: var(--surface-elevated);
          border-color: var(--border-subtle);
          color: var(--text-primary);
        "
        :aria-label="`Switch theme (current: ${themeChoice})`"
        @click="cycleTheme"
      >
        Theme: {{ themeChoice }}
      </button>
    </header>

    <main class="flex-1 mx-auto w-full max-w-6xl p-4 sm:p-6 grid gap-6 lg:grid-cols-2 items-start">
      <section
        class="rounded-xl border p-5 space-y-3"
        style="background-color: var(--surface-panel); border-color: var(--border-subtle)"
      >
        <h2 class="text-base font-semibold">Phase 1 Scaffold Ready</h2>
        <p class="text-sm leading-relaxed" style="color: var(--text-secondary)">
          Workspace foundation is configured with Vue 3.5, Pinia 4, Tailwind CSS v4, strict
          TypeScript 6, Vitest 5, and Cloudflare Workers Static Assets
          (<code>wrangler.jsonc</code>).
        </p>
        <p class="text-xs" style="color: var(--text-secondary)">
          Toggle the theme above to verify workspace dark/light adaptation while the printable
          sheet stays crisp white.
        </p>
      </section>

      <section
        aria-label="Printable sheet preview"
        class="paper-sheet rounded-xl shadow-md border border-slate-300 p-8 aspect-[210/297] max-w-md w-full mx-auto flex flex-col justify-between"
      >
        <div class="space-y-2">
          <p class="text-xs font-semibold uppercase tracking-widest text-teal-700">
            Isolated Light Paper
          </p>
          <p class="text-2xl font-bold tracking-tight text-slate-900">INVOICE</p>
          <p class="text-sm text-slate-600">
            A4 / US Letter printable canvas arrives in Phase 5.
          </p>
        </div>
        <p class="text-xs text-slate-500 border-t border-slate-200 pt-3">
          Phase 1 shell • <code>color-scheme: only light</code>
        </p>
      </section>
    </main>
  </div>
</template>
