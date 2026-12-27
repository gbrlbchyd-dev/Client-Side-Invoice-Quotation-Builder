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
  <article class="doc-print-root flex flex-col justify-between gap-7 text-slate-900">
    <div class="space-y-7">
      <!-- Accent Header Band with Automatic WCAG Contrast Ink -->
      <header class="doc-accent-band px-8 py-7 sm:px-10 print-avoid-break">
        <div class="flex items-start justify-between gap-6">
          <div class="space-y-1.5 max-w-[58%]">
            <div v-if="props.doc.sender.logoDataUrl" class="inline-block rounded bg-white p-1.5 mb-1">
              <img
                :src="props.doc.sender.logoDataUrl"
                alt="Business logo"
                class="max-h-11 max-w-40 object-contain"
              />
            </div>
            <p class="text-xl font-bold tracking-tight">
              {{ props.doc.sender.name || 'Your Business Name' }}
            </p>
            <p v-if="props.doc.sender.address" class="text-xs opacity-95 whitespace-pre-line leading-relaxed">
              {{ props.doc.sender.address }}
            </p>
            <p class="text-xs opacity-95">
              {{ [props.doc.sender.email, props.doc.sender.phone, props.doc.sender.website].filter(Boolean).join(' · ') }}
            </p>
            <p v-if="props.doc.sender.taxId" class="text-[11px] opacity-95">
              {{ props.doc.sender.taxId }}
            </p>
            <p
              v-if="props.doc.disclosure.showSecondaryTaxId && props.doc.sender.secondaryTaxId"
              class="text-[11px] opacity-95"
            >
              {{ props.doc.sender.secondaryTaxId }}
            </p>
          </div>

          <div class="text-right space-y-1 shrink-0">
            <h2 class="text-2xl sm:text-3xl font-extrabold tracking-wide uppercase print-heading">
              {{ getDocumentHeading(props.doc) }}
            </h2>
            <p class="text-sm font-mono font-semibold opacity-95">
              # {{ props.doc.documentNumber || '—' }}
            </p>
          </div>
        </div>
      </header>

      <div class="doc-sheet-inner doc-sheet-inner--accent-pad px-8 sm:px-10 space-y-7">
        <!-- Recipient & Key Dates Strip -->
        <section class="grid sm:grid-cols-[1.3fr_1fr] gap-6 print-avoid-break">
          <div class="space-y-1">
            <p class="text-[10px] font-bold uppercase tracking-widest doc-accent-text">
              {{ getRecipientHeading(props.doc) }}
            </p>
            <p class="text-base font-bold text-slate-950">
              {{ props.doc.client.company || props.doc.client.name || 'Client Name' }}
            </p>
            <p v-if="props.doc.client.company && props.doc.client.name" class="text-xs text-slate-700">
              Attn: {{ props.doc.client.name }}
            </p>
            <p v-if="props.doc.client.address" class="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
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
          </div>

          <dl class="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs space-y-2 tabular-nums self-start">
            <div class="flex justify-between gap-4">
              <dt class="text-slate-600">Issue Date</dt>
              <dd class="font-semibold text-slate-900">{{ formatDocDate(props.doc, props.doc.issueDate) }}</dd>
            </div>
            <div class="flex justify-between gap-4">
              <dt class="text-slate-600">{{ getDateFieldLabel(props.doc) }}</dt>
              <dd class="font-semibold text-slate-900">{{ formatDocDate(props.doc, props.doc.dueOrValidityDate) }}</dd>
            </div>
            <div class="flex justify-between gap-4 border-t border-slate-200 pt-2">
              <dt class="text-slate-600">Currency</dt>
              <dd class="font-semibold text-slate-900">{{ props.doc.currencyCode }}</dd>
            </div>
          </dl>
        </section>

        <!-- Line Items Table -->
        <table class="doc-table w-full text-sm border-collapse">
          <thead>
            <tr class="bg-slate-100 text-[11px] uppercase tracking-wider text-slate-700">
              <th class="py-2.5 px-3 text-left font-semibold rounded-l-md">Description</th>
              <th class="py-2.5 px-2 text-right font-semibold whitespace-nowrap">Qty</th>
              <th class="py-2.5 px-2 text-right font-semibold whitespace-nowrap">{{ getRateColumnLabel() }}</th>
              <th
                v-if="props.doc.disclosure.showLineDiscounts"
                class="py-2.5 px-2 text-right font-semibold whitespace-nowrap"
              >
                {{ getDiscountColumnLabel() }}
              </th>
              <th class="py-2.5 px-3 text-right font-semibold whitespace-nowrap rounded-r-md">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in props.doc.items"
              :key="item.id"
              class="border-b border-slate-200 align-top"
            >
              <td class="py-3 px-3">
                <p class="font-semibold text-slate-900">{{ item.description || 'Untitled item' }}</p>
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
              <td class="py-3 px-3 text-right tabular-nums font-semibold text-slate-950 whitespace-nowrap">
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

        <!-- Totals Box -->
        <div class="flex justify-end totals-keep-together">
          <div class="w-full max-w-xs space-y-2 tabular-nums text-sm">
            <dl class="space-y-1.5 px-1">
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
            </dl>
            <div class="doc-accent-band rounded-lg px-4 py-3 flex items-center justify-between font-bold text-base">
              <span>{{ getTotalLabel(props.doc) }}</span>
              <span>{{ formatDocMoney(props.doc, props.totals.grandTotalMinor) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <footer
      v-if="hasPaymentInfo(props.doc) || props.doc.notes || props.doc.terms"
      class="doc-sheet-inner doc-sheet-inner--accent-pad px-8 pb-8 sm:px-10 sm:pb-10 pt-4 border-t border-slate-200 grid gap-5 sm:grid-cols-2 text-xs text-slate-600 payment-keep-together"
    >
      <div v-if="hasPaymentInfo(props.doc)" class="space-y-1">
        <p class="text-[10px] font-bold uppercase tracking-widest doc-accent-text">
          {{ getPaymentHeading() }}
        </p>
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

      <div v-if="props.doc.notes || props.doc.terms" class="space-y-2.5">
        <div v-if="props.doc.notes">
          <p class="text-[10px] font-bold uppercase tracking-widest doc-accent-text mb-0.5">Notes</p>
          <p class="whitespace-pre-line leading-relaxed">{{ props.doc.notes }}</p>
        </div>
        <div v-if="props.doc.terms">
          <p class="text-[10px] font-bold uppercase tracking-widest doc-accent-text mb-0.5">{{ getTermsHeading() }}</p>
          <p class="whitespace-pre-line leading-relaxed text-slate-600">{{ props.doc.terms }}</p>
        </div>
      </div>
    </footer>
  </article>
</template>
