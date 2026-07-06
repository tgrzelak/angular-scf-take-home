import { signalStore, withState, withComputed, withMethods, patchState } from '@ngrx/signals';
import { computed, inject } from '@angular/core';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { pipe, switchMap, tap, catchError, of } from 'rxjs';
import { Invoice, InvoiceFilter, ApprovedInvoice, RequestFinancingResult, FinancingErrorCode, InvoiceStatus } from '../../domain';
import { SupplierFinancingPermission } from '../../../auth/data-access';
import { MockApolloService } from './mock-apollo.service';

export interface InvoicingState {
  invoices: Invoice[];
  loading: boolean;
  filter: InvoiceFilter;
  requestingFinancingId: string | null;
  error: string | null;
}

const initialState: InvoicingState = {
  invoices: [],
  loading: false,
  filter: {
    status: null,
    search: '',
  },
  requestingFinancingId: null,
  error: null,
};

export const InvoiceStore = signalStore(
  withState<InvoicingState>(initialState),
  withComputed((store) => ({
    /**
     * Derived state containing the filtered list of invoices.
     * Reacts automatically to changes in invoices, filter.status and filter.search.
     */
    filteredInvoices: computed(() => {
      const allInvoices = store.invoices();
      const filter = store.filter();
      const statusFilter = filter.status;
      const searchFilter = filter.search;

      return allInvoices.filter((inv) => {
        const matchesStatus = !statusFilter || inv.status === statusFilter;

        const matchesSearch =
          !searchFilter ||
          inv.invoiceNumber.toLowerCase().includes(searchFilter.toLowerCase()) ||
          inv.buyerName.toLowerCase().includes(searchFilter.toLowerCase());

        return matchesStatus && matchesSearch;
      });
    }),
  })),
  withMethods((store, apollo = inject(MockApolloService)) => {
    // Backup copy for rollback stored in method scope
    let rollbackBackup: Invoice[] = [];

    return {
      loadInvoices: rxMethod<void>(
        pipe(
          tap(() => patchState(store, { loading: true, error: null })),
          switchMap(() =>
            apollo.getInvoices().pipe(
              tap((invoices) => patchState(store, { invoices, loading: false })),
              catchError((err) => {
                patchState(store, { loading: false, error: 'Error loading invoices.' });
                return of([]);
              })
            )
          )
        )
      ),

      updateFilter(filter: Partial<InvoiceFilter>) {
        patchState(store, (state) => ({
          filter: { ...state.filter, ...filter },
        }));
      },

      clearError() {
        patchState(store, { error: null });
      },

      resetDatabase() {
        apollo.resetDatabase();
        patchState(store, { error: null });
        this.loadInvoices();
      },

      /**
       * Financing request method. Demands ApprovedInvoice and SupplierFinancingPermission.
       * The method signature enforces business invariants at compile time.
       */
      requestFinancing: rxMethod<{ invoice: ApprovedInvoice; permission: SupplierFinancingPermission }>(
        pipe(
          tap(({ invoice }) => {
            // 1. Back up current state for rollback in case of mutation failure
            rollbackBackup = [...store.invoices()];

            // 2. Perform optimistic update of status to FINANCING_REQUESTED
            const optimisticInvoices: Invoice[] = store.invoices().map((inv) =>
              inv.id === invoice.id
                ? ({
                    ...invoice,
                    status: InvoiceStatus.FINANCING_REQUESTED,
                  } as Invoice)
                : inv
            );

            patchState(store, {
              invoices: optimisticInvoices,
              requestingFinancingId: invoice.id,
              error: null,
            });
          }),
          switchMap(({ invoice }) =>
            apollo.requestFinancing(invoice.id).pipe(
              tap((result: RequestFinancingResult) => {
                patchState(store, { requestingFinancingId: null });

                // 3. Exhaustive handling of the union result
                if (result.__typename === 'FinancingRequested') {
                  // Success: server returned updated invoice, apply to store
                  const updatedInvoices = store.invoices().map((inv) =>
                    inv.id === result.invoice.id ? result.invoice : inv
                  );
                  patchState(store, { invoices: updatedInvoices });
                } else if (result.__typename === 'FinancingError') {
                  // Failure: restore state and show the specific error message
                  let errorMsg = '';

                  switch (result.code) {
                    case FinancingErrorCode.INVOICE_NOT_APPROVED:
                      errorMsg = `Request rejected: Invoice is not approved.`;
                      break;
                    case FinancingErrorCode.OFFER_EXPIRED:
                      errorMsg = `Request rejected: The financing offer has expired.`;
                      break;
                    case FinancingErrorCode.FORBIDDEN:
                      errorMsg = `Request rejected: Missing permissions for this action.`;
                      break;
                    case FinancingErrorCode.UNKNOWN:
                      errorMsg = `Request rejected: Unknown system error: ${result.message}`;
                      break;
                    default:
                      // Enforces exhaustive error codes compilation checks
                      const _exhaustiveCheck: never = result.code;
                      errorMsg = `Unsupported error code: ${_exhaustiveCheck}`;
                  }

                  patchState(store, {
                    invoices: rollbackBackup,
                    error: errorMsg,
                  });
                } else {
                  // Enforces exhaustive union variants compilation checks
                  const _exhaustiveCheck: never = result;
                  patchState(store, {
                    invoices: rollbackBackup,
                    error: `Unhandled result type: ${_exhaustiveCheck}`,
                  });
                }
              }),
              catchError((err) => {
                // Rollback on network failure
                patchState(store, {
                  invoices: rollbackBackup,
                  requestingFinancingId: null,
                  error: 'An unexpected network error occurred while communicating with the server.',
                });
                return of(null);
              })
            )
          )
        )
      ),
    };
  })
);

export type InvoiceStoreType = InstanceType<typeof InvoiceStore>;
