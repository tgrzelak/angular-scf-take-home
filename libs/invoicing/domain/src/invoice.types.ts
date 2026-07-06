export enum InvoiceStatus {
  DRAFT = 'DRAFT',
  APPROVED = 'APPROVED',
  FINANCING_REQUESTED = 'FINANCING_REQUESTED',
  FINANCED = 'FINANCED',
  PAID = 'PAID',
  REJECTED = 'REJECTED',
}

export interface FinancingOffer {
  discountRate: number; // 0.0 – 1.0
  netAmount: number; // Money (e.g. 150000 = 1500.00)
  expiresAt: string; // ISO DateTime
}

export interface BaseInvoice {
  id: string;
  invoiceNumber: string;
  supplierName: string;
  buyerName: string;
  amount: number; // Money
  currency: string; // ISO 4217
  dueDate: string; // ISO DateTime
}

export interface DraftInvoice extends BaseInvoice {
  status: InvoiceStatus.DRAFT;
  financingOffer?: undefined;
}

export interface ApprovedInvoice extends BaseInvoice {
  status: InvoiceStatus.APPROVED;
  financingOffer: FinancingOffer; // Must be present
}

export interface FinancingRequestedInvoice extends BaseInvoice {
  status: InvoiceStatus.FINANCING_REQUESTED;
  financingOffer: FinancingOffer; // Must be present
}

export interface FinancedInvoice extends BaseInvoice {
  status: InvoiceStatus.FINANCED;
  financingOffer?: FinancingOffer;
}

export interface PaidInvoice extends BaseInvoice {
  status: InvoiceStatus.PAID;
  financingOffer?: FinancingOffer;
}

export interface RejectedInvoice extends BaseInvoice {
  status: InvoiceStatus.REJECTED;
  financingOffer?: undefined;
}

/**
 * Discriminated union representing an invoice.
 * The type system enforces constraints linking invoice status to financingOffer presence.
 */
export type Invoice =
  | DraftInvoice
  | ApprovedInvoice
  | FinancingRequestedInvoice
  | FinancedInvoice
  | PaidInvoice
  | RejectedInvoice;

export interface InvoiceFilter {
  status?: InvoiceStatus | null;
  search?: string | null;
}

export enum FinancingErrorCode {
  INVOICE_NOT_APPROVED = 'INVOICE_NOT_APPROVED',
  OFFER_EXPIRED = 'OFFER_EXPIRED',
  FORBIDDEN = 'FORBIDDEN',
  UNKNOWN = 'UNKNOWN',
}

export interface FinancingRequested {
  __typename: 'FinancingRequested';
  invoice: Invoice;
}

export interface FinancingError {
  __typename: 'FinancingError';
  code: FinancingErrorCode;
  message: string;
}

/**
 * Union result for requestFinancing mutation.
 */
export type RequestFinancingResult = FinancingRequested | FinancingError;
