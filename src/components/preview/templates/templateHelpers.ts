import type { DocumentModel, DocumentTotals, LineItem, LineItemCalculation } from '../../../types/document';
import { formatBpsToPercentString } from '../../../utils/calculations';
import { formatCurrency, formatDateDisplay } from '../../../utils/formatting';

export interface PrintableTemplateProps {
  doc: DocumentModel;
  totals: DocumentTotals;
  accentHex: string;
  accentInk: string;
}

export function getDocumentHeading(doc: DocumentModel): string {
  return doc.mode === 'invoice' ? 'INVOICE' : 'QUOTATION';
}

export function getDateFieldLabel(doc: DocumentModel): string {
  return doc.mode === 'invoice' ? 'Due Date' : 'Valid Until';
}

export function getTotalLabel(doc: DocumentModel): string {
  return doc.mode === 'invoice' ? 'Total Due' : 'Quoted Total';
}

export function getRecipientHeading(doc: DocumentModel): string {
  return doc.mode === 'invoice' ? 'Bill To' : 'Prepared For';
}

export function getRateColumnLabel(): string {
  return 'Unit Price';
}

export function getDiscountColumnLabel(): string {
  return 'Discount';
}

export function getPaymentHeading(): string {
  return 'Payment Details';
}

export function getTermsHeading(): string {
  return 'Terms & Conditions';
}

export function buildLineCalcMap(totals: DocumentTotals): Map<string, LineItemCalculation> {
  const map = new Map<string, LineItemCalculation>();
  for (const res of totals.lineResults) {
    map.set(res.id, res);
  }
  return map;
}

export function formatDocMoney(doc: DocumentModel, minor: number): string {
  return formatCurrency(minor, doc.currencyCode);
}

export function formatDocDate(doc: DocumentModel, iso: string): string {
  return formatDateDisplay(iso, doc.dateDisplayFormat);
}

export function formatLineDiscountLabel(doc: DocumentModel, item: LineItem): string {
  if (!doc.disclosure.showLineDiscounts || !item.discountValue) return '';
  if ((item.discountType ?? 'percentage') === 'percentage') {
    return `-${formatBpsToPercentString(item.discountValue)}%`;
  }
  return `-${formatDocMoney(doc, item.discountValue)}`;
}

export function formatTaxRowLabel(doc: DocumentModel): string {
  const rate = formatBpsToPercentString(doc.pricing.taxRateBps);
  const modeNote = doc.pricing.taxMode === 'inclusive' ? 'incl.' : `${rate}%`;
  return doc.pricing.taxMode === 'inclusive'
    ? `${doc.pricing.taxLabel} (${rate}% ${modeNote})`
    : `${doc.pricing.taxLabel} (${modeNote})`;
}

export function formatGlobalDiscountLabel(doc: DocumentModel): string {
  if (doc.pricing.globalDiscountType === 'percentage') {
    return `Discount (${formatBpsToPercentString(doc.pricing.globalDiscountValue)}%)`;
  }
  return 'Discount';
}

export function hasPaymentInfo(doc: DocumentModel): boolean {
  const p = doc.paymentDetails;
  return Boolean(
    p.bankOrProvider.trim() ||
      p.accountName.trim() ||
      p.accountNumber.trim() ||
      (doc.disclosure.showPaymentNotes && (p.routingOrSwift?.trim() || p.instructions?.trim())),
  );
}
