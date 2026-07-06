import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthStore } from '../../libs/auth/data-access';
import { InvoiceListFeatureComponent } from '../../libs/invoicing/feature-list';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, InvoiceListFeatureComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  readonly authStore = inject(AuthStore);
}
