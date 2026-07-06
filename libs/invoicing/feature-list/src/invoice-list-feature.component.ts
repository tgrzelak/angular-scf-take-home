import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { InvoiceStore } from '../../data-access';
import { AuthStore } from '../../../auth/data-access';
import { InvoiceFilterComponent, InvoiceListUiComponent } from '../../ui';
import { ApprovedInvoice, InvoiceFilter } from '../../domain';

@Component({
  selector: 'app-invoice-list-feature',
  standalone: true,
  imports: [CommonModule, InvoiceFilterComponent, InvoiceListUiComponent],
  providers: [InvoiceStore],
  templateUrl: './invoice-list-feature.component.html',
  styleUrls: ['./invoice-list-feature.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceListFeatureComponent implements OnInit {
  readonly invoiceStore = inject(InvoiceStore);
  readonly authStore = inject(AuthStore);

  ngOnInit() {
    this.invoiceStore.loadInvoices();
  }

  onFilterChange(filter: InvoiceFilter) {
    this.invoiceStore.updateFilter(filter);
  }

  onFinanceRequest(invoice: ApprovedInvoice) {
    const permission = this.authStore.supplierFinancingPermission();
    if (permission) {
      // Pass both the ApprovedInvoice and the permission token.
      // This enforces domain boundaries preventing wrong status or missing credentials.
      this.invoiceStore.requestFinancing({ invoice, permission });
    } else {
      console.warn('Request rejected: Missing permission token.');
    }
  }

  onClearError() {
    this.invoiceStore.clearError();
  }
}
