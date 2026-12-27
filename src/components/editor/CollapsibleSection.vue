<script setup lang="ts">
defineProps<{
  title: string;
  subtitle?: string;
  badge?: string;
  defaultOpen?: boolean;
}>();
</script>

<template>
  <details class="accordion-section" :open="defaultOpen">
    <summary
      class="flex items-center justify-between gap-3 py-5 min-h-12 transition-colors"
    >
      <div class="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
        <h2
          class="text-sm font-semibold"
          style="color: var(--text-primary); letter-spacing: -0.02em"
        >
          {{ title }}
        </h2>
        <span
          v-if="badge"
          class="tabular-data text-[0.6875rem] font-medium"
          style="color: var(--text-secondary)"
        >
          ({{ badge }})
        </span>
        <p
          v-if="subtitle"
          class="w-full text-xs truncate mt-0.5"
          style="color: var(--text-secondary)"
        >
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

    <div class="pb-6 space-y-4">
      <slot />
    </div>
  </details>
</template>
