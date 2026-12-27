import { DEFAULT_CURRENCY_CODE } from './currencies';
import { DEFAULT_ACCENT_COLOR, DEFAULT_TEMPLATE_ID } from './templates';
import type { DocumentMode, DocumentModel, LineItem } from '../types/document';
import type { BusinessProfile, ClientInfo, PaymentDetails, SavedClient } from '../types/profile';
import { calculateDueDate, formatSequentialNumber } from '../utils/calculations';
import { getTodayIsoDate } from '../utils/formatting';

/**
 * Generates a collision-resistant local identifier using Web Crypto when available.
 */
export function createId(prefix = 'id'): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function createEmptyPaymentDetails(): PaymentDetails {
  return {
    methodLabel: 'Bank Transfer',
    accountName: '',
    accountNumber: '',
    bankOrProvider: '',
    routingOrSwift: '',
    instructions: '',
  };
}

export function createEmptyBusinessProfile(): BusinessProfile {
  return {
    name: '',
    email: '',
    phone: '',
    address: '',
    taxId: '',
    secondaryTaxId: '',
    website: '',
    logoDataUrl: null,
    defaultPaymentDetails: createEmptyPaymentDetails(),
  };
}

export function createEmptyClientInfo(): ClientInfo {
  return {
    name: '',
    company: '',
    email: '',
    phone: '',
    address: '',
    taxId: '',
  };
}

export function createBlankLineItem(): LineItem {
  return {
    id: createId('item'),
    description: '',
    details: '',
    quantity: 1,
    unit: 'hrs',
    unitPriceMinor: 0,
    discountType: 'percentage',
    discountValue: 0,
  };
}

/**
 * Deep-clones plain serializable domain objects cleanly without Proxy leakage.
 */
export function clonePlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Creates a clean blank invoice or quotation pre-populated with optional sender defaults.
 */
export function createBlankDocument(options?: {
  mode?: DocumentMode;
  sequence?: number;
  sender?: BusinessProfile;
  now?: Date;
}): DocumentModel {
  const mode: DocumentMode = options?.mode ?? 'invoice';
  const seq = options?.sequence ?? 1;
  const now = options?.now ?? new Date();
  const timestamp = now.toISOString();
  const issueDate = getTodayIsoDate(now);
  const sender = options?.sender ? clonePlain(options.sender) : createEmptyBusinessProfile();

  return {
    id: createId(mode === 'invoice' ? 'inv' : 'qt'),
    mode,
    documentNumber: formatSequentialNumber(mode === 'invoice' ? 'INV-' : 'QT-', seq),
    title: '',
    issueDate,
    dueOrValidityDate: calculateDueDate(issueDate, mode === 'invoice' ? 'net_15' : 'net_30'),
    paymentTermsPreset: mode === 'invoice' ? 'net_15' : 'net_30',
    sender,
    client: createEmptyClientInfo(),
    currencyCode: DEFAULT_CURRENCY_CODE,
    dateDisplayFormat: 'MMM D, YYYY',
    paperSize: 'A4',
    templateId: DEFAULT_TEMPLATE_ID,
    accentColor: DEFAULT_ACCENT_COLOR,
    items: [createBlankLineItem()],
    pricing: {
      taxRateBps: 0,
      taxLabel: 'VAT',
      taxMode: 'exclusive',
      globalDiscountType: 'percentage',
      globalDiscountValue: 0,
      shippingMinor: 0,
      shippingLabel: 'Shipping & Handling',
    },
    paymentDetails: clonePlain(sender.defaultPaymentDetails),
    notes: '',
    terms:
      mode === 'invoice'
        ? 'Thank you for your business. Please remit payment by the due date.'
        : 'This quotation is valid until the date stated above.',
    disclosure: {
      showLineDiscounts: false,
      showShipping: false,
      showSecondaryTaxId: false,
      showPaymentNotes: false,
      showItemDetails: false,
    },
    isSample: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

/**
 * Realistic sample invoice loaded on first visit so users see immediate value.
 * Marked with `isSample: true` so the UI offers a one-click "Clear & Start Blank" action.
 */
export function createSampleInvoice(now: Date = new Date()): DocumentModel {
  const timestamp = now.toISOString();
  const issueDate = getTodayIsoDate(now);
  const dueDate = calculateDueDate(issueDate, 'net_15');

  const sender: BusinessProfile = {
    name: 'Mabuhay Digital Studio',
    email: 'hello@mabuhaystudio.example',
    phone: '+63 917 555 0142',
    address: 'Unit 4B, Ayala Triangle Suites, Makati City, Metro Manila 1226',
    taxId: 'TIN 009-412-883-000',
    secondaryTaxId: '',
    website: 'mabuhaystudio.example',
    logoDataUrl: null,
    defaultPaymentDetails: {
      methodLabel: 'Bank Transfer / InstaPay',
      bankOrProvider: 'Ayala Commercial Bank (Sample)',
      accountName: 'Mabuhay Digital Studio',
      accountNumber: '0042-8190-5521',
      routingOrSwift: '',
      instructions: 'Please include the invoice number as your transfer reference.',
    },
  };

  return {
    id: createId('inv'),
    mode: 'invoice',
    documentNumber: 'INV-0001',
    title: 'Website Redesign — Sprint 2',
    issueDate,
    dueOrValidityDate: dueDate,
    paymentTermsPreset: 'net_15',
    sender,
    client: {
      name: 'Elena Reyes',
      company: 'Harborview Coffee Roasters',
      email: 'ap@harborviewcoffee.example',
      phone: '+63 918 555 0198',
      address: '28 Bonifacio High Street, Taguig, Metro Manila 1634',
      taxId: '',
    },
    currencyCode: DEFAULT_CURRENCY_CODE,
    dateDisplayFormat: 'MMM D, YYYY',
    paperSize: 'A4',
    templateId: DEFAULT_TEMPLATE_ID,
    accentColor: DEFAULT_ACCENT_COLOR,
    items: [
      {
        id: createId('item'),
        description: 'UX Architecture & Responsive Design System',
        details: 'Wireframes, desktop/mobile UI kit, and WCAG 2.2 AA contrast audit',
        quantity: 12,
        unit: 'hrs',
        unitPriceMinor: 150_000, // ₱1,500.00/hr -> ₱18,000.00
        discountType: 'percentage',
        discountValue: 0,
      },
      {
        id: createId('item'),
        description: 'Vue 3 Frontend Implementation & Deployment',
        details: 'Component build, performance optimization, and Cloudflare Workers setup',
        quantity: 16,
        unit: 'hrs',
        unitPriceMinor: 185_000, // ₱1,850.00/hr -> ₱29,600.00
        discountType: 'percentage',
        discountValue: 0,
      },
      {
        id: createId('item'),
        description: 'QA Testing & Launch Handover Documentation',
        details: 'Cross-browser verification and editor onboarding guide',
        quantity: 1,
        unit: 'lot',
        unitPriceMinor: 450_000, // ₱4,500.00
        discountType: 'percentage',
        discountValue: 0,
      },
    ],
    pricing: {
      taxRateBps: 1200, // 12% VAT
      taxLabel: 'VAT',
      taxMode: 'exclusive',
      globalDiscountType: 'percentage',
      globalDiscountValue: 0,
      shippingMinor: 0,
      shippingLabel: 'Shipping & Handling',
    },
    paymentDetails: clonePlain(sender.defaultPaymentDetails),
    notes: 'Sample invoice — click "Clear & Start Blank" anytime to enter your own details.',
    terms: 'Payment is due within 15 days of issue date. Late balances may incur a 1.5% monthly fee.',
    disclosure: {
      showLineDiscounts: false,
      showShipping: false,
      showSecondaryTaxId: false,
      showPaymentNotes: true,
      showItemDetails: true,
    },
    isSample: true,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function createSampleSavedClients(now: Date = new Date()): SavedClient[] {
  const timestamp = now.toISOString();
  return [
    {
      id: createId('cli'),
      name: 'Elena Reyes',
      company: 'Harborview Coffee Roasters',
      email: 'ap@harborviewcoffee.example',
      phone: '+63 918 555 0198',
      address: '28 Bonifacio High Street, Taguig, Metro Manila 1634',
      taxId: '',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ];
}
