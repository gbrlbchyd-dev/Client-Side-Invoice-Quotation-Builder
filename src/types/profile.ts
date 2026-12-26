/**
 * Payment settlement details printed on the document.
 */
export interface PaymentDetails {
  /** Label such as "Bank Transfer", "GCash", or "Wise" */
  methodLabel: string;
  accountName: string;
  accountNumber: string;
  bankOrProvider: string;
  /** Progressive disclosure: SWIFT/BIC, routing number, or branch code */
  routingOrSwift?: string;
  /** Progressive disclosure: payment reference or custom instructions */
  instructions?: string;
}

/**
 * Reusable sender / business identity stored locally.
 */
export interface BusinessProfile {
  name: string;
  email: string;
  phone: string;
  address: string;
  /** Primary Tax / TIN / VAT / EIN registration number */
  taxId: string;
  /** Progressive disclosure: secondary registration or business permit ID */
  secondaryTaxId?: string;
  website?: string;
  /** Canvas-compressed raster data URL (WebP/PNG <= 200 KB) */
  logoDataUrl: string | null;
  defaultPaymentDetails: PaymentDetails;
}

/**
 * Recipient / client details embedded inside a document snapshot.
 */
export interface ClientInfo {
  name: string;
  company: string;
  email: string;
  phone: string;
  address: string;
  /** Progressive disclosure: recipient TIN / VAT ID */
  taxId?: string;
}

/**
 * Reusable saved client entry persisted in the local client directory.
 */
export interface SavedClient extends ClientInfo {
  id: string;
  createdAt: string; // ISO 8601 timestamp
  updatedAt: string; // ISO 8601 timestamp
}
