import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { InvoiceFilter, InvoiceStatus } from '../../../domain';

@Component({
  selector: 'app-invoice-filter',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './invoice-filter.component.html',
  styleUrls: ['./invoice-filter.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceFilterComponent {
  filter = input.required<InvoiceFilter>();
  filterChange = output<InvoiceFilter>();

  statuses = Object.values(InvoiceStatus);

  onSearchChange(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.filterChange.emit({
      ...this.filter(),
      search: value,
    });
  }

  onStatusChange(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    const status = value === 'ALL' ? null : (value as InvoiceStatus);
    this.filterChange.emit({
      ...this.filter(),
      status,
    });
  }
}
