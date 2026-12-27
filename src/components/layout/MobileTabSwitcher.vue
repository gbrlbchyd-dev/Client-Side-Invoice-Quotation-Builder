<script setup lang="ts">
import { useUiStore } from '../../stores/useUiStore';
import type { WorkspaceTab } from '../../types/ui';

const uiStore = useUiStore();

const tabs: readonly { id: WorkspaceTab; label: string }[] = [
  { id: 'edit', label: 'Edit Form' },
  { id: 'preview', label: 'Live Preview' },
];

function handleKeydown(event: KeyboardEvent, index: number): void {
  let nextIndex: number | null = null;
  if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
  else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
  else if (event.key === 'Home') nextIndex = 0;
  else if (event.key === 'End') nextIndex = tabs.length - 1;

  if (nextIndex === null) return;
  event.preventDefault();
  const nextTab = tabs[nextIndex];
  if (!nextTab) return;
  uiStore.setMobileTab(nextTab.id);
  const btn = document.getElementById(`workspace-tab-${nextTab.id}`);
  btn?.focus();
}
</script>

<template>
  <div
    role="tablist"
    aria-label="Workspace view"
    class="lg:hidden relative grid grid-cols-2 border-b"
    style="background-color: var(--bg-surface); border-color: var(--border-hairline)"
  >
    <button
      v-for="(tab, index) in tabs"
      :id="`workspace-tab-${tab.id}`"
      :key="tab.id"
      type="button"
      role="tab"
      :aria-selected="uiStore.mobileTab === tab.id"
      :aria-controls="`workspace-panel-${tab.id}`"
      :tabindex="uiStore.mobileTab === tab.id ? 0 : -1"
      class="min-h-11 text-sm font-medium cursor-pointer transition-colors"
      :style="
        uiStore.mobileTab === tab.id
          ? { color: 'var(--text-primary)', fontWeight: 600 }
          : { color: 'var(--text-secondary)' }
      "
      @click="uiStore.setMobileTab(tab.id)"
      @keydown="handleKeydown($event, index)"
    >
      {{ tab.label }}
    </button>

    <!-- Restrained cobalt sliding underline indicator -->
    <span
      aria-hidden="true"
      class="tab-underline pointer-events-none absolute bottom-0 left-0 h-[2px] w-1/2"
      :style="{
        backgroundColor: 'var(--accent-active)',
        transform: uiStore.mobileTab === 'preview' ? 'translateX(100%)' : 'translateX(0%)',
      }"
    />
  </div>
</template>
