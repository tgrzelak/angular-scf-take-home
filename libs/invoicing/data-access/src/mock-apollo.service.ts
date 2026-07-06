import { Injectable } from '@angular/core';
import { Observable, of, delay } from 'rxjs';
import { Invoice, InvoiceStatus, RequestFinancingResult, FinancingErrorCode, InvoiceFilter } from '../../domain';

const INITIAL_INVOICES: Invoice[] = [
  {
    id: '1',
    invoiceNumber: 'INV-2026-001',
    supplierName: 'Coffee & Tea Supplier S.A.',
    buyerName: 'Daisy Supermarket',
    amount: 15000000, // 150,000.00 USD (in minor units)
    currency: 'USD',
    dueDate: '2026-10-15T12:00:00Z',
    status: InvoiceStatus.APPROVED,
    financingOffer: {
      discountRate: 0.05, // 5%
      netAmount: 14250000, // 142,500.00 USD
      expiresAt: '2026-08-01T12:00:00Z', // Active offer
    },
  },
  {
    id: '2',
    invoiceNumber: 'INV-2026-002',
    supplierName: 'Coffee & Tea Supplier S.A.',
    buyerName: 'Green Shop Chain',
    amount: 8500000, // 85,000.00 USD
    currency: 'USD',
    dueDate: '2026-09-01T12:00:00Z',
    status: InvoiceStatus.APPROVED,
    financingOffer: {
      discountRate: 0.03, // 3%
      netAmount: 8245000, // 82,450.00 USD
      expiresAt: '2026-07-01T12:00:00Z', // EXPIRED offer (relative to current date 2026-07-06)
    },
  },
  {
    id: '3',
    invoiceNumber: 'INV-2026-003',
    supplierName: 'Coffee & Tea Supplier S.A.',
    buyerName: 'Gessler Restaurant',
    amount: 2500000, // 25,000.00 USD
    currency: 'USD',
    dueDate: '2026-08-20T12:00:00Z',
    status: InvoiceStatus.DRAFT,
  },
  {
    id: '4',
    invoiceNumber: 'INV-2026-004',
    supplierName: 'Coffee & Tea Supplier S.A.',
    buyerName: 'Daisy Supermarket',
    amount: 45000000, // 450,000.00 USD
    currency: 'USD',
    dueDate: '2026-11-30T12:00:00Z',
    status: InvoiceStatus.FINANCED,
    financingOffer: {
      discountRate: 0.04,
      netAmount: 43200000,
      expiresAt: '2026-07-30T12:00:00Z',
    },
  },
  {
    id: '5',
    invoiceNumber: 'INV-2026-005',
    supplierName: 'Coffee & Tea Supplier S.A.',
    buyerName: 'Peter & Paul Retail',
    amount: 12000000, // 120,000.00 USD
    currency: 'USD',
    dueDate: '2026-12-10T12:00:00Z',
    status: InvoiceStatus.REJECTED,
  },
];

@Injectable({
  providedIn: 'root',
})
export class MockApolloService {
  private db: Invoice[] = [...INITIAL_INVOICES];

  getInvoices(filter?: InvoiceFilter): Observable<Invoice[]> {
    let result = [...this.db];

    if (filter) {
      if (filter.status) {
        result = result.filter((inv) => inv.status === filter.status);
      }
      if (filter.search) {
        const query = filter.search.toLowerCase();
        result = result.filter(
          (inv) =>
            inv.invoiceNumber.toLowerCase().includes(query) ||
            inv.buyerName.toLowerCase().includes(query)
        );
      }
    }

    return of(result).pipe(delay(300));
  }

  requestFinancing(invoiceId: string): Observable<RequestFinancingResult> {
    const invoice = this.db.find((inv) => inv.id === invoiceId);
    if (!invoice) {
      return of({
        __typename: 'FinancingError',
        code: FinancingErrorCode.UNKNOWN,
        message: 'Invoice does not exist in the system.',
      } as RequestFinancingResult).pipe(delay(400));
    }

    if (invoice.status !== InvoiceStatus.APPROVED) {
      return of({
        __typename: 'FinancingError',
        code: FinancingErrorCode.INVOICE_NOT_APPROVED,
        message: 'Financing requests are only allowed for APPROVED invoices.',
      } as RequestFinancingResult).pipe(delay(400));
    }

    // Expiry mock evaluation (reference date: 2026-07-06)
    if (
      invoice.financingOffer &&
      new Date(invoice.financingOffer.expiresAt) < new Date('2026-07-06T11:36:00Z')
    ) {
      return of({
        __typename: 'FinancingError',
        code: FinancingErrorCode.OFFER_EXPIRED,
        message: 'The financing offer for this invoice has expired and is no longer active.',
      } as RequestFinancingResult).pipe(delay(400));
    }

    // Update DB status to FINANCING_REQUESTED
    const updatedInvoice: Invoice = {
      ...invoice,
      status: InvoiceStatus.FINANCING_REQUESTED,
    };

    this.db = this.db.map((inv) => (inv.id === invoiceId ? updatedInvoice : inv));

    return of({
      __typename: 'FinancingRequested',
      invoice: updatedInvoice,
    } as RequestFinancingResult).pipe(delay(400));
  }

  resetDatabase(): void {
    this.db = [...INITIAL_INVOICES];
  }
}
