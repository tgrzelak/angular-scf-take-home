import { TestBed } from '@angular/core/testing';
import { InvoiceStore } from '../../libs/invoicing/data-access';
import { AuthStore, checkSupplierFinancingPermission, User } from '../../libs/auth/data-access';
import { InvoiceStatus, Invoice, ApprovedInvoice } from '../../libs/invoicing/domain';
import { of } from 'rxjs';
import { MockApolloService } from '../../libs/invoicing/data-access/src/mock-apollo.service';

describe('Supply Chain Finance Invariants & State Tests', () => {
  let apolloMock: any;

  beforeEach(() => {
    apolloMock = {
      getInvoices: jest.fn(),
      requestFinancing: jest.fn(),
      resetDatabase: jest.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        InvoiceStore,
        AuthStore,
        { provide: MockApolloService, useValue: apolloMock },
      ],
    });
  });

  describe('Permission Invariant', () => {
    it('should generate permission token only when user has "supplier:financing"', () => {
      const userWithPermission: User = {
        username: 'test-supplier',
        permissions: ['supplier:financing'],
      };

      const userWithoutPermission: User = {
        username: 'test-supplier-basic',
        permissions: ['invoices:read'],
      };

      const tokenSuccess = checkSupplierFinancingPermission(userWithPermission);
      const tokenFail = checkSupplierFinancingPermission(userWithoutPermission);

      expect(tokenSuccess).not.toBeNull();
      expect(tokenFail).toBeNull();
    });
  });

  describe('Filtering and Derived State', () => {
    it('should correctly filter invoices based on status and search query', () => {
      const store = TestBed.inject(InvoiceStore);

      const mockInvoices: Invoice[] = [
        {
          id: '1',
          invoiceNumber: 'INV-100',
          supplierName: 'Supplier X',
          buyerName: 'Buyer A',
          amount: 100,
          currency: 'USD',
          dueDate: '',
          status: InvoiceStatus.APPROVED,
          financingOffer: { discountRate: 0.1, netAmount: 90, expiresAt: '' },
        },
        {
          id: '2',
          invoiceNumber: 'INV-200',
          supplierName: 'Supplier X',
          buyerName: 'Buyer B',
          amount: 200,
          currency: 'USD',
          dueDate: '',
          status: InvoiceStatus.DRAFT,
        },
        {
          id: '3',
          invoiceNumber: 'INV-300',
          supplierName: 'Supplier X',
          buyerName: 'Buyer A',
          amount: 300,
          currency: 'USD',
          dueDate: '',
          status: InvoiceStatus.FINANCED,
        },
      ];

      // Set store value directly for testing
      (store as any).invoices.set(mockInvoices);

      // 1. No filters active
      expect(store.filteredInvoices().length).toBe(3);

      // 2. Filter by search query
      store.updateFilter({ search: 'Buyer A' });
      expect(store.filteredInvoices().length).toBe(2);
      expect(store.filteredInvoices().map((i) => i.id)).toEqual(['1', '3']);

      // 3. Filter by status
      store.updateFilter({ search: '', status: InvoiceStatus.DRAFT });
      expect(store.filteredInvoices().length).toBe(1);
      expect(store.filteredInvoices()[0].id).toBe('2');
    });
  });

  describe('Financing Request & Rollback', () => {
    const approvedInvoice: ApprovedInvoice = {
      id: '1',
      invoiceNumber: 'INV-100',
      supplierName: 'Supplier X',
      buyerName: 'Buyer Y',
      amount: 100000,
      currency: 'USD',
      dueDate: '',
      status: InvoiceStatus.APPROVED,
      financingOffer: {
        discountRate: 0.05,
        netAmount: 95000,
        expiresAt: '2026-12-31T23:59:59Z',
      },
    };

    it('should apply optimistic update and persist status on server success', () => {
      const store = TestBed.inject(InvoiceStore);
      const authStore = TestBed.inject(AuthStore);

      const mockInvoices: Invoice[] = [approvedInvoice];
      (store as any).invoices.set(mockInvoices);

      const updatedInvoice = { ...approvedInvoice, status: InvoiceStatus.FINANCING_REQUESTED };
      apolloMock.requestFinancing.mockReturnValue(
        of({
          __typename: 'FinancingRequested',
          invoice: updatedInvoice,
        })
      );

      const permission = authStore.supplierFinancingPermission();
      expect(permission).not.toBeNull();

      if (permission) {
        store.requestFinancing({ invoice: approvedInvoice, permission });
        expect(store.invoices()[0].status).toBe(InvoiceStatus.FINANCING_REQUESTED);
        expect(store.error()).toBeNull();
      }
    });

    it('should perform rollback and set error when server returns union error', () => {
      const store = TestBed.inject(InvoiceStore);
      const authStore = TestBed.inject(AuthStore);

      const mockInvoices: Invoice[] = [approvedInvoice];
      (store as any).invoices.set(mockInvoices);

      apolloMock.requestFinancing.mockReturnValue(
        of({
          __typename: 'FinancingError',
          code: 'OFFER_EXPIRED',
          message: 'Offer expired',
        })
      );

      const permission = authStore.supplierFinancingPermission();
      expect(permission).not.toBeNull();

      if (permission) {
        store.requestFinancing({ invoice: approvedInvoice, permission });
        // Rollback status back to APPROVED
        expect(store.invoices()[0].status).toBe(InvoiceStatus.APPROVED);
        // Assert correct error message from union error
        expect(store.error()).toContain('expired');
      }
    });
  });
});
