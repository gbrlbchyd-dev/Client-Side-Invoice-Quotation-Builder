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
    class="lg:hidden grid grid-cols-2 border-b p-1.5 gap-1.5"
    style="background-color: var(--surface-panel); border-color: var(--border-subtle)"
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
      class="min-h-11 rounded-lg text-sm font-semibold cursor-pointer transition-colors"
      :style="
        uiStore.mobileTab === tab.id
          ? { backgroundColor: 'var(--brand-accent)', color: 'var(--brand-accent-ink)' }
          : { backgroundColor: 'var(--surface-elevated)', color: 'var(--text-secondary)' }
      "
      @click="uiStore.setMobileTab(tab.id)"
      @keydown="handleKeydown($event, index)"
    >
      {{ tab.label }}
    </button>
  </div>
</template>
