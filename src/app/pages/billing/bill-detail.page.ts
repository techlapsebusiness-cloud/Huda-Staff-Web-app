import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { AlertController, IonicModule, ModalController, ToastController } from '@ionic/angular';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Bill, PERMISSIONS, Payment } from '../../core/models';
import { HudaBadgeComponent, HudaPageHeaderComponent } from '../../shared/ui';
import { RecordPaymentModal } from './record-payment.modal';

@Component({
  selector: 'app-bill-detail',
  standalone: true,
  imports: [CommonModule, IonicModule, HudaPageHeaderComponent, HudaBadgeComponent],
  templateUrl: './bill-detail.page.html',
  styleUrls: ['./bill-detail.page.scss'],
})
export class BillDetailPage implements OnInit {
  billId = '';
  bill: Bill | null = null;
  payments: Payment[] = [];
  loading = true;
  acting = false;
  canRecordPayments = false;

  constructor(
    private route: ActivatedRoute,
    private api: ApiService,
    private auth: AuthService,
    private modalCtrl: ModalController,
    private alertCtrl: AlertController,
    private toast: ToastController
  ) {}

  ngOnInit(): void {
    this.billId = this.route.snapshot.paramMap.get('billId') ?? '';
    this.canRecordPayments = this.auth.hasPermission(PERMISSIONS.recordPayments);
    void this.load();
  }

  async load(): Promise<void> {
    this.loading = true;
    try {
      const [bill, payments] = await Promise.all([
        firstValueFrom(this.api.get<{ data: Bill }>(`/bills/${this.billId}`)),
        firstValueFrom(
          this.api.get<{ data: Payment[] }>(`/bills/${this.billId}/payments`)
        ).catch(() => ({ data: [] as Payment[] })),
      ]);
      this.bill = bill.data;
      this.payments = payments.data;
    } catch {
      await this.showToast('Could not load the bill.', 'danger');
    } finally {
      this.loading = false;
    }
  }

  rupees(paise: number): string {
    return `₹${(paise / 100).toFixed(2)}`;
  }

  get remainingPaise(): number {
    if (!this.bill) return 0;
    return this.bill.grandTotalPaise - (this.bill.amountPaidPaise ?? 0);
  }

  async approveAndIssue(): Promise<void> {
    if (this.acting || !this.bill) return;
    this.acting = true;
    try {
      const res = await firstValueFrom(
        this.api.post<{ data: Bill }>(`/bills/${this.bill.id}/accept`)
      );
      this.bill = res.data;
      await this.showToast(`Bill #${res.data.billNumber} issued.`, 'success');
    } catch (e) {
      const err = e as HttpErrorResponse;
      await this.showToast(err.error?.error?.message ?? 'Could not issue the bill.', 'danger');
    } finally {
      this.acting = false;
    }
  }

  async voidBill(): Promise<void> {
    if (!this.bill) return;
    const alert = await this.alertCtrl.create({
      header: 'Void this bill?',
      inputs: [{ name: 'reason', type: 'textarea', placeholder: 'Reason (optional)' }],
      buttons: [
        { text: 'Back', role: 'cancel' },
        {
          text: 'Void bill',
          role: 'destructive',
          handler: (data: { reason?: string }) => {
            void (async () => {
              try {
                await firstValueFrom(
                  this.api.post(`/bills/${this.bill!.id}/void`, {
                    reason: data.reason?.trim() || undefined,
                  })
                );
                await this.load();
              } catch (e) {
                const err = e as HttpErrorResponse;
                await this.showToast(
                  err.error?.error?.message ?? 'Could not void the bill.',
                  'danger'
                );
              }
            })();
          },
        },
      ],
    });
    await alert.present();
  }

  async recordPayment(): Promise<void> {
    if (!this.bill) return;
    const modal = await this.modalCtrl.create({
      component: RecordPaymentModal,
      componentProps: { bill: this.bill },
    });
    await modal.present();
    const { role } = await modal.onWillDismiss();
    if (role === 'saved') await this.load();
  }

  private async showToast(message: string, color: 'success' | 'danger'): Promise<void> {
    const t = await this.toast.create({ message, duration: 3000, color });
    await t.present();
  }
}
