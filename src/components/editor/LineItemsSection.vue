<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue';
import { useLineItemReorder } from '../../composables/useLineItemReorder';
import { useDocumentStore } from '../../stores/useDocumentStore';
import { useUiStore } from '../../stores/useUiStore';
import type { DiscountType, LineItem } from '../../types/document';
import {
  formatBpsToPercentString,
  formatMinorToPlainString,
  parseMajorToMinor,
  parsePercentToBps,
  parseQuantity,
} from '../../utils/calculations';
import { formatCurrency } from '../../utils/formatting';
import CollapsibleSection from './CollapsibleSection.vue';

const documentStore = useDocumentStore();
const uiStore = useUiStore();

const detailsToggleId = useId();
const discountToggleId = useId();
const addBtnRef = ref<HTMLButtonElement | null>(null);

const {
  draggedIndex,
  reorderAnnouncement,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  moveByButton,
  getDropAttr,
} = useLineItemReorder(
  (from, to) => documentStore.reorderLineItems(from, to),
  () => documentStore.activeDocument.items.length,
);

/**
 * Local in-focus text buffers prevent cursor jumps while typing decimals (e.g. "19."),
 * while still parsing immediately into integer minor units / bps for live preview.
 */
const activeBuffers = ref<Record<string, string>>({});

const lineTotalsById = computed(() => {
  const map = new Map<string, number>();
  for (const res of documentStore.totals.lineResults) {
    map.set(res.id, res.netMinor);
  }
  return map;
});

function bufferKey(itemId: string, field: string): string {
  return `${itemId}:${field}`;
}

function getPriceDisplay(item: LineItem): string {
  const key = bufferKey(item.id, 'price');
  if (key in activeBuffers.value) return activeBuffers.value[key] ?? '';
  return item.unitPriceMinor === 0
    ? ''
    : formatMinorToPlainString(item.unitPriceMinor, documentStore.currencyConfig.minorUnitDigits);
}

function onPriceInput(item: LineItem, event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  activeBuffers.value[bufferKey(item.id, 'price')] = raw;
  item.unitPriceMinor = parseMajorToMinor(raw, documentStore.currencyConfig.minorUnitDigits);
}

function onPriceBlur(item: LineItem): void {
  delete activeBuffers.value[bufferKey(item.id, 'price')];
}

function getDiscountDisplay(item: LineItem): string {
  const key = bufferKey(item.id, 'discount');
  if (key in activeBuffers.value) return activeBuffers.value[key] ?? '';
  const value = item.discountValue ?? 0;
  if (value === 0) return '';
  if ((item.discountType ?? 'percentage') === 'percentage') {
    return formatBpsToPercentString(value);
  }
  return formatMinorToPlainString(value, documentStore.currencyConfig.minorUnitDigits);
}

function onDiscountInput(item: LineItem, event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  activeBuffers.value[bufferKey(item.id, 'discount')] = raw;
  item.discountValue =
    (item.discountType ?? 'percentage') === 'percentage'
      ? parsePercentToBps(raw)
      : parseMajorToMinor(raw, documentStore.currencyConfig.minorUnitDigits);
}

function onDiscountBlur(item: LineItem): void {
  delete activeBuffers.value[bufferKey(item.id, 'discount')];
}

function onDiscountTypeChange(item: LineItem, event: Event): void {
  const nextType = (event.target as HTMLSelectElement).value as DiscountType;
  item.discountType = nextType;
  item.discountValue = 0;
  delete activeBuffers.value[bufferKey(item.id, 'discount')];
}

function getQuantityDisplay(item: LineItem): string {
  const key = bufferKey(item.id, 'qty');
  if (key in activeBuffers.value) return activeBuffers.value[key] ?? '';
  return String(item.quantity);
}

function onQuantityInput(item: LineItem, event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  activeBuffers.value[bufferKey(item.id, 'qty')] = raw;
  item.quantity = parseQuantity(raw);
}

function onQuantityBlur(item: LineItem): void {
  delete activeBuffers.value[bufferKey(item.id, 'qty')];
}

async function handleAddItem(): Promise<void> {
  const created = documentStore.addLineItem();
  await nextTick();
  const input = document.getElementById(`item-desc-${created.id}`) as HTMLInputElement | null;
  input?.focus();
}

async function handleRemoveItem(item: LineItem, index: number): Promise<void> {
  const label = item.description.trim() || `Item ${index + 1}`;
  if (!documentStore.removeLineItem(item.id)) return;
  uiStore.pushToast({
    text: `Removed "${label}".`,
    variant: 'info',
    durationMs: 5000,
    action: {
      label: 'Undo',
      handler: () => {
        documentStore.undoLastDeletion();
      },
    },
  });
  await nextTick();
  const items = documentStore.activeDocument.items;
  const fallback = items[Math.min(index, items.length - 1)];
  if (fallback) {
    const descEl = document.getElementById(`item-desc-${fallback.id}`) as HTMLInputElement | null;
    descEl?.focus();
  } else {
    addBtnRef.value?.focus();
  }
}

function handleClearAll(): void {
  if (documentStore.activeDocument.items.length === 0) return;
  documentStore.clearAllLineItems();
  uiStore.pushToast({
    text: 'All line items cleared.',
    variant: 'warning',
    durationMs: 5000,
    action: {
      label: 'Undo',
      handler: () => {
        documentStore.undoLastDeletion();
      },
    },
  });
}

function itemNetFormatted(itemId: string): string {
  const net = lineTotalsById.value.get(itemId) ?? 0;
  return formatCurrency(net, documentStore.activeDocument.currencyCode);
}
</script>

<template>
  <CollapsibleSection
    title="Line Items"
    :subtitle="`${documentStore.activeDocument.items.length} item(s) · Subtotal ${formatCurrency(documentStore.totals.subtotalMinor, documentStore.activeDocument.currencyCode)}`"
    :badge="String(documentStore.activeDocument.items.length)"
    :default-open="true"
  >
    <!-- Progressive disclosure toggles (Hick's Law) -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-4">
        <label
          :for="detailsToggleId"
          class="inline-flex items-center gap-2 text-xs font-medium cursor-pointer"
          style="color: var(--text-secondary)"
        >
          <input
            :id="detailsToggleId"
            v-model="documentStore.activeDocument.disclosure.showItemDetails"
            type="checkbox"
            class="w-4 h-4 rounded"
          />
          Item details
        </label>

        <label
          :for="discountToggleId"
          class="inline-flex items-center gap-2 text-xs font-medium cursor-pointer"
          style="color: var(--text-secondary)"
        >
          <input
            :id="discountToggleId"
            v-model="documentStore.activeDocument.disclosure.showLineDiscounts"
            type="checkbox"
            class="w-4 h-4 rounded"
          />
          Per-line discounts
        </label>
      </div>

      <button
        v-if="documentStore.activeDocument.items.length > 0"
        type="button"
        class="btn-ghost text-xs font-medium"
        style="color: var(--status-danger)"
        @click="handleClearAll"
      >
        Clear Items
      </button>
    </div>

    <div
      v-if="documentStore.activeDocument.items.length === 0"
      class="rounded-lg border border-dashed p-6 text-center space-y-2"
      style="border-color: var(--border-strong); background-color: var(--bg-canvas)"
    >
      <p class="text-sm font-medium">No line items yet</p>
      <p class="text-xs" style="color: var(--text-secondary)">
        Add a product or service row below to start calculating totals.
      </p>
    </div>

    <ul class="space-y-2.5" aria-label="Line items list">
      <li
        v-for="(item, index) in documentStore.activeDocument.items"
        :key="item.id"
        draggable="true"
        class="reorder-item rounded-md border p-3.5 space-y-3"
        :data-dragging="draggedIndex === index ? 'true' : undefined"
        :data-drop="getDropAttr(index)"
        style="
          background-color: var(--bg-canvas);
          border-color: var(--border-hairline);
        "
        @dragstart="onDragStart(index, $event)"
        @dragover="onDragOver(index, $event)"
        @dragleave="onDragLeave(index, $event)"
        @drop="onDrop(index, $event)"
        @dragend="onDragEnd"
      >
        <div class="flex items-start gap-2">
          <!-- Drag handle -->
          <button
            type="button"
            class="drag-handle btn-ghost px-1 cursor-grab active:cursor-grabbing shrink-0"
            :aria-label="`Drag to reorder item ${index + 1}`"
            title="Drag to reorder (or use Up/Down arrows)"
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
              <path
                d="M7 4a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm6 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM7 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm6 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM7 13a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm6 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z"
              />
            </svg>
          </button>

          <div class="flex-1 min-w-0 space-y-2">
            <label :for="`item-desc-${item.id}`" class="sr-only">
              Item {{ index + 1 }} description
            </label>
            <input
              :id="`item-desc-${item.id}`"
              v-model="item.description"
              type="text"
              class="field-input font-medium"
              placeholder="Item or service description"
            />

            <template v-if="documentStore.activeDocument.disclosure.showItemDetails">
              <label :for="`item-det-${item.id}`" class="sr-only">
                Item {{ index + 1 }} details
              </label>
              <input
                :id="`item-det-${item.id}`"
                v-model="item.details"
                type="text"
                class="field-input text-xs"
                placeholder="Optional deliverable scope or notes"
              />
            </template>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end">
          <div class="sm:col-span-3">
            <label :for="`item-qty-${item.id}`" class="field-label text-xs">Qty</label>
            <input
              :id="`item-qty-${item.id}`"
              :value="getQuantityDisplay(item)"
              type="text"
              inputmode="decimal"
              class="field-input tabular-data"
              placeholder="1"
              @input="onQuantityInput(item, $event)"
              @blur="onQuantityBlur(item)"
            />
          </div>

          <div class="sm:col-span-3">
            <label :for="`item-unit-${item.id}`" class="field-label text-xs">Unit</label>
            <input
              :id="`item-unit-${item.id}`"
              v-model="item.unit"
              type="text"
              class="field-input"
              placeholder="hrs / pcs"
            />
          </div>

          <div class="col-span-2 sm:col-span-6">
            <label :for="`item-price-${item.id}`" class="field-label text-xs">
              Unit Price ({{ documentStore.currencyConfig.symbol }})
            </label>
            <input
              :id="`item-price-${item.id}`"
              :value="getPriceDisplay(item)"
              type="text"
              inputmode="decimal"
              class="field-input tabular-data"
              :placeholder="documentStore.currencyConfig.minorUnitDigits === 0 ? '0' : '0.00'"
              @input="onPriceInput(item, $event)"
              @blur="onPriceBlur(item)"
            />
          </div>
        </div>

        <div
          v-if="documentStore.activeDocument.disclosure.showLineDiscounts"
          class="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end"
        >
          <div class="sm:col-span-5">
            <label :for="`item-dtype-${item.id}`" class="field-label text-xs">Line Discount Type</label>
            <select
              :id="`item-dtype-${item.id}`"
              :value="item.discountType ?? 'percentage'"
              class="field-input text-xs"
              @change="onDiscountTypeChange(item, $event)"
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed ({{ documentStore.currencyConfig.symbol }})</option>
            </select>
          </div>

          <div class="sm:col-span-7">
            <label :for="`item-dval-${item.id}`" class="field-label text-xs">
              Discount Value ({{ (item.discountType ?? 'percentage') === 'percentage' ? '%' : documentStore.currencyConfig.symbol }})
            </label>
            <input
              :id="`item-dval-${item.id}`"
              :value="getDiscountDisplay(item)"
              type="text"
              inputmode="decimal"
              class="field-input tabular-data"
              placeholder="0"
              @input="onDiscountInput(item, $event)"
              @blur="onDiscountBlur(item)"
            />
          </div>
        </div>

        <div
          class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t"
          style="border-color: var(--border-hairline)"
        >
          <div class="flex items-center gap-1">
            <button
              type="button"
              class="btn-ghost px-2"
              :data-reorder-btn="`${item.id}-up`"
              :disabled="index === 0"
              :aria-label="`Move item ${index + 1} up`"
              title="Move up"
              @click="moveByButton(index, -1, item.id, 'up')"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                <path
                  fill-rule="evenodd"
                  d="M10 17a.75.75 0 0 1-.75-.75V5.612L5.29 9.77a.75.75 0 0 1-1.08-1.04l5.25-5.5a.75.75 0 0 1 1.08 0l5.25 5.5a.75.75 0 1 1-1.08 1.04l-3.96-4.158V16.25A.75.75 0 0 1 10 17Z"
                  clip-rule="evenodd"
                />
              </svg>
            </button>
            <button
              type="button"
              class="btn-ghost px-2"
              :data-reorder-btn="`${item.id}-down`"
              :disabled="index === documentStore.activeDocument.items.length - 1"
              :aria-label="`Move item ${index + 1} down`"
              title="Move down"
              @click="moveByButton(index, 1, item.id, 'down')"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
                <path
                  fill-rule="evenodd"
                  d="M10 3a.75.75 0 0 1 .75.75v10.638l3.96-4.158a.75.75 0 1 1 1.08 1.04l-5.25 5.5a.75.75 0 0 1-1.08 0l-5.25-5.5a.75.75 0 1 1 1.08-1.04l3.96 4.158V3.75A.75.75 0 0 1 10 3Z"
                  clip-rule="evenodd"
                />
              </svg>
            </button>
            <button
              type="button"
              class="btn-ghost text-xs"
              :aria-label="`Duplicate item ${index + 1}`"
              @click="documentStore.duplicateLineItem(item.id)"
            >
              Duplicate
            </button>
            <button
              type="button"
              class="btn-ghost text-xs font-medium"
              style="color: var(--status-danger)"
              :aria-label="`Delete item ${index + 1}`"
              @click="handleRemoveItem(item, index)"
            >
              Delete
            </button>
          </div>

          <div class="text-right">
            <span class="text-[11px] block" style="color: var(--text-secondary)">Line total</span>
            <span class="tabular-data text-sm font-semibold">{{ itemNetFormatted(item.id) }}</span>
          </div>
        </div>
      </li>
    </ul>

    <div aria-live="polite" class="sr-only">{{ reorderAnnouncement }}</div>

    <!-- Fitts's Law: generous full-width >=44px primary add action -->
    <button
      ref="addBtnRef"
      type="button"
      class="btn-secondary w-full min-h-11 font-medium border-dashed"
      style="border-color: var(--border-strong); color: var(--text-primary)"
      @click="handleAddItem"
    >
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
        <path
          d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z"
        />
      </svg>
      Add Line Item
    </button>
  </CollapsibleSection>
</template>
