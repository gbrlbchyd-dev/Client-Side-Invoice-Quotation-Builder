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
  <article class="doc-print-root doc-sheet-inner p-7 sm:p-10 text-slate-900">
    <div class="classic-outer-frame border-2 border-slate-800 p-6 sm:p-7 space-y-6">
      <!-- Classic Header -->
      <header class="flex items-start justify-between gap-6 border-b-2 doc-accent-border pb-5 print-avoid-break">
        <div class="space-y-1 max-w-[55%]">
          <img
            v-if="props.doc.sender.logoDataUrl"
            :src="props.doc.sender.logoDataUrl"
            alt="Business logo"
            class="max-h-12 max-w-44 object-contain mb-2"
          />
          <p class="text-lg font-bold text-slate-950 uppercase tracking-wide">
            {{ props.doc.sender.name || 'Your Business Name' }}
          </p>
          <p v-if="props.doc.sender.taxId" class="text-xs font-medium text-slate-700">
            {{ props.doc.sender.taxId }}
          </p>
          <p
            v-if="props.doc.disclosure.showSecondaryTaxId && props.doc.sender.secondaryTaxId"
            class="text-xs text-slate-600"
          >
            {{ props.doc.sender.secondaryTaxId }}
          </p>
        </div>

        <div class="text-right shrink-0">
          <h2 class="text-2xl font-bold tracking-widest uppercase doc-accent-text print-heading">
            {{ getDocumentHeading(props.doc) }}
          </h2>
          <p class="text-xs uppercase tracking-wider text-slate-600 mt-1">Document No.</p>
          <p class="text-sm font-mono font-bold text-slate-950">
            {{ props.doc.documentNumber || '—' }}
          </p>
        </div>
      </header>

      <!-- Structured Sender / Recipient / Meta Grid -->
      <section class="grid sm:grid-cols-2 border border-slate-400 print-avoid-break">
        <div class="p-3.5 border-b sm:border-b-0 sm:border-r border-slate-400 space-y-1 text-xs">
          <p class="text-[10px] font-bold uppercase tracking-wider text-slate-600">From</p>
          <p v-if="props.doc.sender.address" class="whitespace-pre-line text-slate-700 leading-relaxed">
            {{ props.doc.sender.address }}
          </p>
          <p class="text-slate-700">
            {{ [props.doc.sender.email, props.doc.sender.phone, props.doc.sender.website].filter(Boolean).join(' · ') }}
          </p>
        </div>

        <div class="p-3.5 space-y-1 text-xs">
          <p class="text-[10px] font-bold uppercase tracking-wider text-slate-600">
            {{ getRecipientHeading(props.doc) }}
          </p>
          <p class="font-bold text-slate-950 text-sm">
            {{ props.doc.client.company || props.doc.client.name || 'Client Name' }}
          </p>
          <p v-if="props.doc.client.company && props.doc.client.name" class="text-slate-700">
            Attn: {{ props.doc.client.name }}
          </p>
          <p v-if="props.doc.client.address" class="whitespace-pre-line text-slate-700 leading-relaxed">
            {{ props.doc.client.address }}
          </p>
          <p class="text-slate-700">
            {{ [props.doc.client.email, props.doc.client.phone].filter(Boolean).join(' · ') }}
          </p>
          <p
            v-if="props.doc.disclosure.showSecondaryTaxId && props.doc.client.taxId"
            class="text-slate-600"
          >
            {{ props.doc.client.taxId }}
          </p>
        </div>

        <div class="sm:col-span-2 grid grid-cols-3 border-t border-slate-400 text-xs tabular-nums bg-slate-50">
          <div class="p-2.5 border-r border-slate-400">
            <span class="block text-[10px] uppercase tracking-wider text-slate-600">Issue Date</span>
            <strong class="text-slate-900">{{ formatDocDate(props.doc, props.doc.issueDate) }}</strong>
          </div>
          <div class="p-2.5 border-r border-slate-400">
            <span class="block text-[10px] uppercase tracking-wider text-slate-600">{{ getDateFieldLabel(props.doc) }}</span>
            <strong class="text-slate-900">{{ formatDocDate(props.doc, props.doc.dueOrValidityDate) }}</strong>
          </div>
          <div class="p-2.5">
            <span class="block text-[10px] uppercase tracking-wider text-slate-600">Currency</span>
            <strong class="text-slate-900">{{ props.doc.currencyCode }}</strong>
          </div>
        </div>
      </section>

      <!-- Bordered Table -->
      <table class="doc-table w-full text-sm border-collapse border border-slate-500">
        <thead>
          <tr class="doc-accent-band text-[11px] uppercase tracking-wider">
            <th class="py-2 px-3 text-left font-semibold border border-slate-500">Description</th>
            <th class="py-2 px-2 text-right font-semibold border border-slate-500 whitespace-nowrap">Qty</th>
            <th class="py-2 px-2 text-right font-semibold border border-slate-500 whitespace-nowrap">{{ getRateColumnLabel() }}</th>
            <th
              v-if="props.doc.disclosure.showLineDiscounts"
              class="py-2 px-2 text-right font-semibold border border-slate-500 whitespace-nowrap"
            >
              {{ getDiscountColumnLabel() }}
            </th>
            <th class="py-2 px-3 text-right font-semibold border border-slate-500 whitespace-nowrap">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in props.doc.items"
            :key="item.id"
            class="align-top"
          >
            <td class="py-2.5 px-3 border border-slate-300">
              <p class="font-medium text-slate-900">{{ item.description || 'Untitled item' }}</p>
              <p
                v-if="props.doc.disclosure.showItemDetails && item.details"
                class="text-xs text-slate-600 mt-0.5 leading-relaxed"
              >
                {{ item.details }}
              </p>
            </td>
            <td class="py-2.5 px-2 text-right tabular-nums text-slate-800 border border-slate-300 whitespace-nowrap">
              {{ item.quantity }} <span v-if="item.unit" class="text-xs text-slate-600">{{ item.unit }}</span>
            </td>
            <td class="py-2.5 px-2 text-right tabular-nums text-slate-800 border border-slate-300 whitespace-nowrap">
              {{ formatDocMoney(props.doc, item.unitPriceMinor) }}
            </td>
            <td
              v-if="props.doc.disclosure.showLineDiscounts"
              class="py-2.5 px-2 text-right tabular-nums text-slate-600 border border-slate-300 whitespace-nowrap"
            >
              {{ formatLineDiscountLabel(props.doc, item) || '—' }}
            </td>
            <td class="py-2.5 px-3 text-right tabular-nums font-semibold text-slate-950 border border-slate-300 whitespace-nowrap">
              {{ formatDocMoney(props.doc, lineCalcMap.get(item.id)?.netMinor ?? 0) }}
            </td>
          </tr>
          <tr v-if="props.doc.items.length === 0">
            <td
              :colspan="props.doc.disclosure.showLineDiscounts ? 5 : 4"
              class="py-6 text-center text-xs text-slate-600 border border-slate-300"
            >
              No line items added yet.
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Ledger Totals -->
      <div class="flex justify-end totals-keep-together">
        <table class="w-full max-w-xs text-sm tabular-nums border-collapse border border-slate-500">
          <tbody>
            <template v-if="props.totals.lineDiscountTotalMinor > 0">
              <tr>
                <th class="py-1.5 px-3 text-left text-xs font-normal text-slate-600 border border-slate-300">Gross Subtotal</th>
                <td class="py-1.5 px-3 text-right text-xs text-slate-800 border border-slate-300">
                  {{ formatDocMoney(props.doc, props.totals.grossSubtotalMinor) }}
                </td>
              </tr>
              <tr>
                <th class="py-1.5 px-3 text-left text-xs font-normal text-slate-600 border border-slate-300">Line Discounts</th>
                <td class="py-1.5 px-3 text-right text-xs text-slate-800 border border-slate-300">
                  -{{ formatDocMoney(props.doc, props.totals.lineDiscountTotalMinor) }}
                </td>
              </tr>
            </template>
            <tr>
              <th class="py-1.5 px-3 text-left font-normal text-slate-600 border border-slate-300">Subtotal</th>
              <td class="py-1.5 px-3 text-right text-slate-900 border border-slate-300">
                {{ formatDocMoney(props.doc, props.totals.subtotalMinor) }}
              </td>
            </tr>
            <tr v-if="props.totals.globalDiscountMinor > 0">
              <th class="py-1.5 px-3 text-left font-normal text-slate-600 border border-slate-300">
                {{ formatGlobalDiscountLabel(props.doc) }}
              </th>
              <td class="py-1.5 px-3 text-right text-slate-900 border border-slate-300">
                -{{ formatDocMoney(props.doc, props.totals.globalDiscountMinor) }}
              </td>
            </tr>
            <tr v-if="props.totals.taxMinor > 0 && props.doc.pricing.taxMode === 'inclusive'">
              <th class="py-1.5 px-3 text-left text-xs font-normal text-slate-600 border border-slate-300">
                Taxable Base (ex-tax)
              </th>
              <td class="py-1.5 px-3 text-right text-xs text-slate-700 border border-slate-300">
                {{ formatDocMoney(props.doc, props.totals.taxableBaseMinor) }}
              </td>
            </tr>
            <tr v-if="props.totals.taxMinor > 0">
              <th class="py-1.5 px-3 text-left font-normal text-slate-600 border border-slate-300">
                {{ formatTaxRowLabel(props.doc) }}
              </th>
              <td class="py-1.5 px-3 text-right text-slate-900 border border-slate-300">
                {{ formatDocMoney(props.doc, props.totals.taxMinor) }}
              </td>
            </tr>
            <tr v-if="props.totals.shippingMinor > 0">
              <th class="py-1.5 px-3 text-left font-normal text-slate-600 border border-slate-300">
                {{ props.doc.pricing.shippingLabel || 'Shipping' }}
              </th>
              <td class="py-1.5 px-3 text-right text-slate-900 border border-slate-300">
                {{ formatDocMoney(props.doc, props.totals.shippingMinor) }}
              </td>
            </tr>
            <tr class="bg-slate-100 font-bold text-slate-950">
              <th class="py-2.5 px-3 text-left border border-slate-500">{{ getTotalLabel(props.doc) }}</th>
              <td class="py-2.5 px-3 text-right border border-slate-500 doc-accent-text text-base">
                {{ formatDocMoney(props.doc, props.totals.grandTotalMinor) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Footer -->
      <footer
        v-if="hasPaymentInfo(props.doc) || props.doc.notes || props.doc.terms"
        class="border-t border-slate-400 pt-4 grid gap-4 sm:grid-cols-2 text-xs text-slate-700 payment-keep-together"
      >
        <div v-if="hasPaymentInfo(props.doc)" class="space-y-0.5">
          <p class="text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">{{ getPaymentHeading() }}</p>
          <p v-if="props.doc.paymentDetails.methodLabel" class="font-semibold text-slate-900">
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

        <div v-if="props.doc.notes || props.doc.terms" class="space-y-2">
          <div v-if="props.doc.notes">
            <p class="text-[10px] font-bold uppercase tracking-wider text-slate-600">Notes</p>
            <p class="whitespace-pre-line leading-relaxed">{{ props.doc.notes }}</p>
          </div>
          <div v-if="props.doc.terms">
            <p class="text-[10px] font-bold uppercase tracking-wider text-slate-600">{{ getTermsHeading() }}</p>
            <p class="whitespace-pre-line leading-relaxed text-slate-600">{{ props.doc.terms }}</p>
          </div>
        </div>
      </footer>
    </div>
  </article>
</template>
