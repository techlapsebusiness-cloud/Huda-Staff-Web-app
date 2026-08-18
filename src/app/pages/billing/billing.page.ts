import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule, ToastController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Bill, ListMeta } from '../../core/models';
import {
  HudaAvatarComponent,
  HudaBadgeComponent,
  HudaEmptyStateComponent,
  HudaPageHeaderComponent,
  hudaStatusBadge,
} from '../../shared/ui';

@Component({
  selector: 'app-billing',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    RouterModule,
    HudaPageHeaderComponent,
    HudaEmptyStateComponent,
    HudaAvatarComponent,
    HudaBadgeComponent,
  ],
  templateUrl: './billing.page.html',
  styleUrls: ['./billing.page.scss'],
})
export class BillingPage implements OnInit {
  bills: Bill[] = [];
  meta: ListMeta | null = null;
  status: '' | 'pending_review' | 'issued' | 'void' | 'to_collect' = 'to_collect';
  page = 1;
  loading = false;

  constructor(private api: ApiService, private toast: ToastController) {}

  ngOnInit(): void {
    void this.load(true);
  }

  async load(reset: boolean, event?: CustomEvent): Promise<void> {
    if (reset) {
      this.page = 1;
      this.bills = [];
    }
    this.loading = true;
    try {
      const params: {
        page: number;
        limit: number;
        status?: string;
        paymentStatus?: string;
      } = {
        page: this.page,
        limit: 25,
      };
      if (this.status === 'to_collect') {
        params.status = 'issued';
        params.paymentStatus = 'unpaid,partial';
      } else if (this.status) {
        params.status = this.status;
      }
      const res = await firstValueFrom(
        this.api.get<{ data: Bill[]; meta: ListMeta }>('/bills', params)
      );
      this.bills = reset ? res.data : [...this.bills, ...res.data];
      this.meta = res.meta;
    } catch {
      const t = await this.toast.create({
        message: 'Could not load bills.',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    } finally {
      this.loading = false;
      (event?.target as HTMLIonInfiniteScrollElement | undefined)?.complete();
    }
  }

  loadMore(event: CustomEvent): void {
    if (this.meta && this.page < this.meta.totalPages) {
      this.page += 1;
      void this.load(false, event);
    } else {
      (event.target as HTMLIonInfiniteScrollElement).complete();
      (event.target as HTMLIonInfiniteScrollElement).disabled = true;
    }
  }

  rupees(paise: number): string {
    return `₹${(paise / 100).toFixed(2)}`;
  }

  statusColor(bill: Bill): string {
    if (bill.status === 'void') return 'medium';
    if (bill.status === 'pending_review') return 'warning';
    return bill.paymentStatus === 'paid'
      ? 'success'
      : bill.paymentStatus === 'partial'
        ? 'tertiary'
        : 'primary';
  }

  statusLabel(bill: Bill): string {
    if (bill.status !== 'issued') return bill.status.replace('_', ' ');
    return `issued · ${bill.paymentStatus ?? 'unpaid'}`;
  }

  remaining(bill: Bill): number {
    return Math.max(0, bill.grandTotalPaise - (bill.amountPaidPaise ?? 0));
  }

  typeLabel(bill: Bill): string {
    return bill.type === 'pharmacy' ? 'Medicines' : 'Consultation';
  }

  badge(bill: Bill) {
    if (bill.status === 'void') return hudaStatusBadge('void');
    if (bill.status === 'pending_review') return hudaStatusBadge('pending-review');
    return hudaStatusBadge(bill.paymentStatus ?? 'unpaid');
  }
}
