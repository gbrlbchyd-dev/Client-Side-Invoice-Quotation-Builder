<script setup lang="ts">
defineProps<{
  title: string;
  subtitle?: string;
  badge?: string;
  defaultOpen?: boolean;
}>();
</script>

<template>
  <details class="workspace-card accordion-card overflow-hidden" :open="defaultOpen">
    <summary
      class="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 min-h-12 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
    >
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-2 flex-wrap">
          <h2 class="text-sm font-semibold tracking-tight">{{ title }}</h2>
          <span
            v-if="badge"
            class="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
            style="
              background-color: var(--surface-elevated);
              color: var(--text-secondary);
              border: 1px solid var(--border-subtle);
            "
          >
            {{ badge }}
          </span>
        </div>
        <p v-if="subtitle" class="text-xs mt-0.5 truncate" style="color: var(--text-muted)">
          {{ subtitle }}
        </p>
      </div>

      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="currentColor"
        class="accordion-chevron w-4 h-4 shrink-0"
        style="color: var(--text-muted)"
      >
        <path
          fill-rule="evenodd"
          d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
          clip-rule="evenodd"
        />
      </svg>
    </summary>

    <div
      class="border-t px-4 py-4 sm:px-5 space-y-4"
      style="border-color: var(--border-subtle)"
    >
      <slot />
    </div>
  </details>
</template>
