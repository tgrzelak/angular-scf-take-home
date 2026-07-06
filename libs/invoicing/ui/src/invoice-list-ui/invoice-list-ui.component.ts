import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Invoice, ApprovedInvoice, isApprovedInvoice } from '../../../domain';

@Component({
  selector: 'app-invoice-list-ui',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './invoice-list-ui.component.html',
  styleUrls: ['./invoice-list-ui.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceListUiComponent {
  invoices = input.required<Invoice[]>();
  hasFinancingPermission = input.required<boolean>();
  requestingFinancingId = input<string | null>(null);

  financeRequest = output<ApprovedInvoice>();

  onFinance(invoice: Invoice) {
    if (!this.hasFinancingPermission() || this.requestingFinancingId() !== null) {
      return;
    }
    if (isApprovedInvoice(invoice)) {
      this.financeRequest.emit(invoice);
    }
  }

  formatMoney(amount: number): string {
    return (amount / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  formatDiscount(rate: number): string {
    return `${(rate * 100).toFixed(0)}%`;
  }
}
