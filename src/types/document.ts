import type { CurrencyCode, DateDisplayFormat } from './currency';
import type { BusinessProfile, ClientInfo, PaymentDetails } from './profile';

export type DocumentMode = 'invoice' | 'quotation';
export type PaperSize = 'A4' | 'LETTER';
export type TemplateId = 'minimal' | 'modern-accent' | 'classic-bordered';
export type DiscountType = 'percentage' | 'fixed';
export type TaxMode = 'exclusive' | 'inclusive';
export type PaymentTermsPreset =
  | 'due_on_receipt'
  | 'net_7'
  | 'net_15'
  | 'net_30'
  | 'net_60'
  | 'custom';

/**
 * Individual billed or quoted line item.
 * Monetary values are stored in integer minor units of the document currency.
 */
export interface LineItem {
  id: string;
  description: string;
  /** Progressive disclosure: optional secondary scope/deliverable line */
  details?: string;
  /** Non-negative finite quantity supporting fractional values (up to 4 decimals) */
  quantity: number;
  /** Optional unit label (e.g. "hrs", "days", "pcs") */
  unit?: string;
  /** Unit price in integer minor units (e.g. centavos/cents, or whole yen for JPY) */
  unitPriceMinor: number;
  /** Progressive disclosure: optional per-line discount kind */
  discountType?: DiscountType;
  /**
   * Basis points (0..10000, where 1000 = 10.00%) when discountType === 'percentage',
   * or integer minor units when discountType === 'fixed'.
   */
  discountValue?: number;
}

/**
 * Document-level tax, global discount, and shipping configuration.
 */
export interface DocumentPricingConfig {
  /** Tax rate in basis points (e.g. 1200 = 12.00% VAT, 825 = 8.25% sales tax) */
  taxRateBps: number;
  taxLabel: string;
  taxMode: TaxMode;
  globalDiscountType: DiscountType;
  /** Basis points (0..10000) when percentage, or integer minor units when fixed */
  globalDiscountValue: number;
  /** Progressive disclosure: optional shipping/handling fee in integer minor units */
  shippingMinor: number;
  shippingLabel: string;
}

/**
 * Progressive disclosure flags keeping the default editor uncluttered (Hick's Law).
 */
export interface DocumentDisclosureFlags {
  showLineDiscounts: boolean;
  showShipping: boolean;
  showSecondaryTaxId: boolean;
  showPaymentNotes: boolean;
  showItemDetails: boolean;
}

/**
 * Complete invoice or quotation document model stored in Pinia and localStorage.
 */
export interface DocumentModel {
  id: string;
  mode: DocumentMode;
  /** Sequential document number (e.g. "INV-0001" or "QT-0001") */
  documentNumber: string;
  /** Optional short label used for draft search/filtering */
  title: string;
  /** ISO 8601 calendar date YYYY-MM-DD */
  issueDate: string;
  /** ISO 8601 calendar date YYYY-MM-DD (Due Date for Invoice, Valid Until for Quotation) */
  dueOrValidityDate: string;
  paymentTermsPreset: PaymentTermsPreset;
  /** Sender snapshot on this document (syncable with BusinessProfile) */
  sender: BusinessProfile;
  client: ClientInfo;
  currencyCode: CurrencyCode;
  dateDisplayFormat: DateDisplayFormat;
  paperSize: PaperSize;
  templateId: TemplateId;
  /** Hex accent color (e.g. "#0F766E") checked for WCAG 2.2 AA contrast */
  accentColor: string;
  items: LineItem[];
  pricing: DocumentPricingConfig;
  paymentDetails: PaymentDetails;
  notes: string;
  terms: string;
  disclosure: DocumentDisclosureFlags;
  /** Original quotation ID when created via "Convert Quotation to Invoice" */
  convertedFromId?: string;
  /** Marks the realistic first-visit sample invoice */
  isSample?: boolean;
  createdAt: string; // ISO 8601 timestamp
  updatedAt: string; // ISO 8601 timestamp
}

/**
 * Pure per-line calculation output from src/utils/calculations.ts.
 */
export interface LineItemCalculation {
  id: string;
  grossMinor: number;
  discountMinor: number;
  netMinor: number;
}

/**
 * Pure document totals summary from src/utils/calculations.ts.
 */
export interface DocumentTotals {
  lineResults: readonly LineItemCalculation[];
  /** Sum of line gross amounts before per-line discounts */
  grossSubtotalMinor: number;
  /** Sum of all per-line discounts */
  lineDiscountTotalMinor: number;
  /** Sum of line net amounts after per-line discounts */
  subtotalMinor: number;
  /** Global discount applied to subtotal (clamped <= subtotalMinor) */
  globalDiscountMinor: number;
  /** Subtotal after global discount (equals tax-inclusive base when taxMode === 'inclusive') */
  discountedSubtotalMinor: number;
  /** Net pre-tax taxable base */
  taxableBaseMinor: number;
  /** Computed VAT / sales tax in integer minor units */
  taxMinor: number;
  /** Shipping/handling fee applied in integer minor units */
  shippingMinor: number;
  /** Final grand total due or quoted */
  grandTotalMinor: number;
}
