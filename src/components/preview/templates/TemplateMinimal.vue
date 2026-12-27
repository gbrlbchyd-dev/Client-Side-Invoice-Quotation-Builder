<script setup lang="ts">
import { computed } from 'vue';
import {
  buildLineCalcMap,
  formatDocDate,
  formatDocMoney,
  formatGlobalDiscountLabel,
  formatLineDiscountLabel,
  formatTaxRowLabel,
  getDateFieldLabel,
  getDiscountColumnLabel,
  getDocumentHeading,
  getPaymentHeading,
  getRateColumnLabel,
  getRecipientHeading,
  getTermsHeading,
  getTotalLabel,
  hasPaymentInfo,
  type PrintableTemplateProps,
} from './templateHelpers';

const props = defineProps<PrintableTemplateProps>();
const lineCalcMap = computed(() => buildLineCalcMap(props.totals));
</script>

<template>
  <article class="doc-print-root doc-sheet-inner p-8 sm:p-11 flex flex-col justify-between gap-8 text-slate-900">
    <div class="space-y-8">
      <!-- Top Header: Sender Top-Left, Meta Top-Right (Jakob's Law) -->
      <header class="flex items-start justify-between gap-6 border-b border-slate-200 pb-6 print-avoid-break">
        <div class="space-y-1.5 max-w-[55%]">
          <img
            v-if="props.doc.sender.logoDataUrl"
            :src="props.doc.sender.logoDataUrl"
            alt="Business logo"
            class="max-h-12 max-w-44 object-contain mb-2"
          />
          <p class="text-lg font-bold tracking-tight text-slate-950">
            {{ props.doc.sender.name || 'Your Business Name' }}
          </p>
          <p v-if="props.doc.sender.address" class="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
            {{ props.doc.sender.address }}
          </p>
          <p class="text-xs text-slate-600">
            {{ [props.doc.sender.email, props.doc.sender.phone, props.doc.sender.website].filter(Boolean).join(' · ') }}
          </p>
          <p v-if="props.doc.sender.taxId" class="text-xs text-slate-500">
            {{ props.doc.sender.taxId }}
          </p>
          <p
            v-if="props.doc.disclosure.showSecondaryTaxId && props.doc.sender.secondaryTaxId"
            class="text-xs text-slate-500"
          >
            {{ props.doc.sender.secondaryTaxId }}
          </p>
        </div>

        <div class="text-right space-y-1.5 shrink-0">
          <h2 class="text-2xl font-light tracking-[0.2em] uppercase doc-accent-text print-heading">
            {{ getDocumentHeading(props.doc) }}
          </h2>
          <p class="text-sm font-mono font-semibold text-slate-900">
            # {{ props.doc.documentNumber || '—' }}
          </p>
          <dl class="text-xs text-slate-600 space-y-0.5 pt-1 tabular-nums">
            <div class="flex justify-end gap-3">
              <dt class="text-slate-600">Issue Date</dt>
              <dd class="font-medium text-slate-800">{{ formatDocDate(props.doc, props.doc.issueDate) }}</dd>
            </div>
            <div class="flex justify-end gap-3">
              <dt class="text-slate-600">{{ getDateFieldLabel(props.doc) }}</dt>
              <dd class="font-medium text-slate-800">{{ formatDocDate(props.doc, props.doc.dueOrValidityDate) }}</dd>
            </div>
            <div class="flex justify-end gap-3">
              <dt class="text-slate-600">Currency</dt>
              <dd class="font-medium text-slate-800">{{ props.doc.currencyCode }}</dd>
            </div>
          </dl>
        </div>
      </header>

      <!-- Recipient -->
      <section class="print-avoid-break space-y-1">
        <p class="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-600">
          {{ getRecipientHeading(props.doc) }}
        </p>
        <p class="text-sm font-semibold text-slate-950">
          {{ props.doc.client.company || props.doc.client.name || 'Client Name' }}
        </p>
        <p v-if="props.doc.client.company && props.doc.client.name" class="text-xs text-slate-700">
          Attn: {{ props.doc.client.name }}
        </p>
        <p v-if="props.doc.client.address" class="text-xs text-slate-600 whitespace-pre-line leading-relaxed max-w-md">
          {{ props.doc.client.address }}
        </p>
        <p class="text-xs text-slate-600">
          {{ [props.doc.client.email, props.doc.client.phone].filter(Boolean).join(' · ') }}
        </p>
        <p
          v-if="props.doc.disclosure.showSecondaryTaxId && props.doc.client.taxId"
          class="text-xs text-slate-500"
        >
          {{ props.doc.client.taxId }}
        </p>
      </section>

      <!-- Line Items Table -->
      <table class="doc-table w-full text-sm border-collapse">
        <thead>
          <tr class="border-b doc-accent-border text-[11px] uppercase tracking-wider text-slate-600">
            <th class="py-2.5 pr-3 text-left font-semibold">Description</th>
            <th class="py-2.5 px-2 text-right font-semibold whitespace-nowrap">Qty</th>
            <th class="py-2.5 px-2 text-right font-semibold whitespace-nowrap">{{ getRateColumnLabel() }}</th>
            <th
              v-if="props.doc.disclosure.showLineDiscounts"
              class="py-2.5 px-2 text-right font-semibold whitespace-nowrap"
            >
              {{ getDiscountColumnLabel() }}
            </th>
            <th class="py-2.5 pl-3 text-right font-semibold whitespace-nowrap">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in props.doc.items"
            :key="item.id"
            class="border-b border-slate-100 align-top"
          >
            <td class="py-3 pr-3">
              <p class="font-medium text-slate-900">{{ item.description || 'Untitled item' }}</p>
              <p
                v-if="props.doc.disclosure.showItemDetails && item.details"
                class="text-xs text-slate-600 mt-0.5 leading-relaxed"
              >
                {{ item.details }}
              </p>
            </td>
            <td class="py-3 px-2 text-right tabular-nums text-slate-700 whitespace-nowrap">
              {{ item.quantity }} <span v-if="item.unit" class="text-xs text-slate-500">{{ item.unit }}</span>
            </td>
            <td class="py-3 px-2 text-right tabular-nums text-slate-700 whitespace-nowrap">
              {{ formatDocMoney(props.doc, item.unitPriceMinor) }}
            </td>
            <td
              v-if="props.doc.disclosure.showLineDiscounts"
              class="py-3 px-2 text-right tabular-nums text-slate-600 whitespace-nowrap"
            >
              {{ formatLineDiscountLabel(props.doc, item) || '—' }}
            </td>
            <td class="py-3 pl-3 text-right tabular-nums font-medium text-slate-900 whitespace-nowrap">
              {{ formatDocMoney(props.doc, lineCalcMap.get(item.id)?.netMinor ?? 0) }}
            </td>
          </tr>
          <tr v-if="props.doc.items.length === 0">
            <td :colspan="props.doc.disclosure.showLineDiscounts ? 5 : 4" class="py-6 text-center text-xs text-slate-600">
              No line items added yet.
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Totals Bottom-Right -->
      <div class="flex justify-end totals-keep-together">
        <dl class="w-full max-w-xs space-y-1.5 text-sm tabular-nums">
          <template v-if="props.totals.lineDiscountTotalMinor > 0">
            <div class="flex justify-between text-xs text-slate-600">
              <dt>Gross Subtotal</dt>
              <dd>{{ formatDocMoney(props.doc, props.totals.grossSubtotalMinor) }}</dd>
            </div>
            <div class="flex justify-between text-xs text-slate-600">
              <dt>Line Discounts</dt>
              <dd>-{{ formatDocMoney(props.doc, props.totals.lineDiscountTotalMinor) }}</dd>
            </div>
          </template>
          <div class="flex justify-between text-slate-600">
            <dt>Subtotal</dt>
            <dd>{{ formatDocMoney(props.doc, props.totals.subtotalMinor) }}</dd>
          </div>
          <div v-if="props.totals.globalDiscountMinor > 0" class="flex justify-between text-slate-600">
            <dt>{{ formatGlobalDiscountLabel(props.doc) }}</dt>
            <dd>-{{ formatDocMoney(props.doc, props.totals.globalDiscountMinor) }}</dd>
          </div>
          <div v-if="props.totals.taxMinor > 0 && props.doc.pricing.taxMode === 'inclusive'" class="flex justify-between text-xs text-slate-600">
            <dt>Taxable Base (ex-tax)</dt>
            <dd>{{ formatDocMoney(props.doc, props.totals.taxableBaseMinor) }}</dd>
          </div>
          <div v-if="props.totals.taxMinor > 0" class="flex justify-between text-slate-600">
            <dt>{{ formatTaxRowLabel(props.doc) }}</dt>
            <dd>{{ formatDocMoney(props.doc, props.totals.taxMinor) }}</dd>
          </div>
          <div v-if="props.totals.shippingMinor > 0" class="flex justify-between text-slate-600">
            <dt>{{ props.doc.pricing.shippingLabel || 'Shipping' }}</dt>
            <dd>{{ formatDocMoney(props.doc, props.totals.shippingMinor) }}</dd>
          </div>
          <div class="flex justify-between border-t-2 doc-accent-border pt-2.5 text-base font-bold text-slate-950">
            <dt>{{ getTotalLabel(props.doc) }}</dt>
            <dd class="doc-accent-text">{{ formatDocMoney(props.doc, props.totals.grandTotalMinor) }}</dd>
          </div>
        </dl>
      </div>
    </div>

    <!-- Footer: Payment & Notes -->
    <footer
      v-if="hasPaymentInfo(props.doc) || props.doc.notes || props.doc.terms"
      class="border-t border-slate-200 pt-5 grid gap-5 sm:grid-cols-2 text-xs text-slate-600 payment-keep-together"
    >
      <div v-if="hasPaymentInfo(props.doc)" class="space-y-1">
        <p class="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-600">
          {{ getPaymentHeading() }}
        </p>
        <p v-if="props.doc.paymentDetails.methodLabel" class="font-semibold text-slate-800">
          {{ props.doc.paymentDetails.methodLabel }}
        </p>
        <p v-if="props.doc.paymentDetails.bankOrProvider">{{ props.doc.paymentDetails.bankOrProvider }}</p>
        <p v-if="props.doc.paymentDetails.accountName">Account Name: {{ props.doc.paymentDetails.accountName }}</p>
        <p v-if="props.doc.paymentDetails.accountNumber" class="font-mono">
          Account No.: {{ props.doc.paymentDetails.accountNumber }}
        </p>
        <p
          v-if="props.doc.disclosure.showPaymentNotes && props.doc.paymentDetails.routingOrSwift"
          class="font-mono"
        >
          SWIFT / Routing: {{ props.doc.paymentDetails.routingOrSwift }}
        </p>
        <p
          v-if="props.doc.disclosure.showPaymentNotes && props.doc.paymentDetails.instructions"
          class="text-slate-600 pt-1 whitespace-pre-line"
        >
          {{ props.doc.paymentDetails.instructions }}
        </p>
      </div>

      <div v-if="props.doc.notes || props.doc.terms" class="space-y-2.5">
        <div v-if="props.doc.notes">
          <p class="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-600 mb-0.5">Notes</p>
          <p class="whitespace-pre-line leading-relaxed">{{ props.doc.notes }}</p>
        </div>
        <div v-if="props.doc.terms">
          <p class="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-600 mb-0.5">{{ getTermsHeading() }}</p>
          <p class="whitespace-pre-line leading-relaxed text-slate-600">{{ props.doc.terms }}</p>
        </div>
      </div>
    </footer>
  </article>
</template>
