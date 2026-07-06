import { Invoice, ApprovedInvoice, InvoiceStatus } from './invoice.types';

/**
 * Type guard narrowing an Invoice to an ApprovedInvoice.
 * Used for validation before sending a financing request.
 */
export function isApprovedInvoice(invoice: Invoice): invoice is ApprovedInvoice {
  return invoice.status === InvoiceStatus.APPROVED && invoice.financingOffer !== undefined;
}

/**
 * Helper function for compile-time exhaustiveness checking.
 * If any case in a switch/if check is left unhandled,
 * TypeScript will throw a compilation error.
 */
export function assertNever(value: never): never {
  throw new Error(`Unhandled case (exhaustive check failed): ${JSON.stringify(value)}`);
}
