import { nextTick, ref } from 'vue';

export type DropPosition = 'before' | 'after' | null;

/**
 * Provides accessible drag-and-drop AND button/keyboard line-item reordering
 * with drop indicators, reduced-motion-safe updates, and polite screen-reader feedback.
 */
export function useLineItemReorder(
  onMove: (fromIndex: number, toIndex: number) => boolean,
  getCount: () => number,
) {
  const draggedIndex = ref<number | null>(null);
  const dropTargetIndex = ref<number | null>(null);
  const dropPosition = ref<DropPosition>(null);
  const reorderAnnouncement = ref('');

  let announceTimer: number | null = null;

  function announce(message: string): void {
    if (typeof window === 'undefined') return;
    if (announceTimer !== null) {
      window.clearTimeout(announceTimer);
    }
    announceTimer = window.setTimeout(() => {
      reorderAnnouncement.value = '';
      window.requestAnimationFrame(() => {
        reorderAnnouncement.value = message;
      });
    }, 180);
  }

  function clearDragState(): void {
    draggedIndex.value = null;
    dropTargetIndex.value = null;
    dropPosition.value = null;
  }

  function onDragStart(index: number, event: DragEvent): void {
    draggedIndex.value = index;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(index));
    }
  }

  function onDragOver(index: number, event: DragEvent): void {
    if (draggedIndex.value === null || draggedIndex.value === index) {
      dropTargetIndex.value = null;
      dropPosition.value = null;
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    const target = event.currentTarget as HTMLElement | null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const isUpperHalf = event.clientY < rect.top + rect.height / 2;
    dropTargetIndex.value = index;
    dropPosition.value = isUpperHalf ? 'before' : 'after';
  }

  function onDragLeave(index: number, event: DragEvent): void {
    const current = event.currentTarget as HTMLElement | null;
    const related = event.relatedTarget as Node | null;
    if (current && related && current.contains(related)) return;
    if (dropTargetIndex.value === index) {
      dropTargetIndex.value = null;
      dropPosition.value = null;
    }
  }

  function onDrop(targetIndex: number, event: DragEvent): void {
    event.preventDefault();
    const from = draggedIndex.value;
    const position = dropPosition.value ?? 'before';
    clearDragState();

    if (from === null || from === targetIndex) return;
    let to = position === 'after' ? targetIndex + 1 : targetIndex;
    if (from < to) to -= 1;

    if (onMove(from, to)) {
      announce(`Moved item to position ${to + 1} of ${getCount()}.`);
    }
  }

  function onDragEnd(): void {
    clearDragState();
  }

  async function moveByButton(
    fromIndex: number,
    delta: -1 | 1,
    itemId: string,
    buttonKind: 'up' | 'down',
  ): Promise<void> {
    const toIndex = fromIndex + delta;
    if (!onMove(fromIndex, toIndex)) return;
    announce(`Moved item to position ${toIndex + 1} of ${getCount()}.`);
    await nextTick();
    // Preserve keyboard focus on the matching control after DOM reorder.
    const nextBtn = document.querySelector<HTMLButtonElement>(
      `button[data-reorder-btn="${itemId}-${buttonKind}"]`,
    );
    if (nextBtn && !nextBtn.disabled) {
      nextBtn.focus({ preventScroll: true });
    } else {
      const altKind = buttonKind === 'up' ? 'down' : 'up';
      const altBtn = document.querySelector<HTMLButtonElement>(
        `button[data-reorder-btn="${itemId}-${altKind}"]`,
      );
      altBtn?.focus({ preventScroll: true });
    }
  }

  function getDropAttr(index: number): 'before' | 'after' | undefined {
    if (dropTargetIndex.value !== index || draggedIndex.value === index) return undefined;
    return dropPosition.value ?? undefined;
  }

  return {
    draggedIndex,
    reorderAnnouncement,
    onDragStart,
    onDragOver,
    onDragLeave,
    onDrop,
    onDragEnd,
    moveByButton,
    getDropAttr,
  };
}
