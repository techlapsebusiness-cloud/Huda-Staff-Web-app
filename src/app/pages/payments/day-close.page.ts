import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AlertController, IonicModule, ToastController } from '@ionic/angular';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { DayCloseSummary } from '../../core/models';
import { HudaPageHeaderComponent } from '../../shared/ui';

@Component({
  selector: 'app-day-close',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, HudaPageHeaderComponent],
  templateUrl: './day-close.page.html',
  styleUrls: ['./day-close.page.scss'],
})
export class DayClosePage implements OnInit {
  date = new Date().toISOString().slice(0, 10);
  summary: DayCloseSummary | null = null;
  loading = true;
  closing = false;

  readonly methods: { key: string; label: string; icon: string }[] = [
    { key: 'cash', label: 'Cash', icon: 'cash-outline' },
    { key: 'upi', label: 'UPI', icon: 'qr-code-outline' },
    { key: 'card', label: 'Card', icon: 'card-outline' },
    { key: 'link', label: 'Payment link', icon: 'link-outline' },
  ];

  constructor(
    private api: ApiService,
    private alertCtrl: AlertController,
    private toast: ToastController
  ) {}

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading = true;
    try {
      const res = await firstValueFrom(
        this.api.get<{ data: DayCloseSummary }>('/payments/day-close', { date: this.date })
      );
      this.summary = res.data;
    } catch {
      this.summary = null;
      const t = await this.toast.create({
        message: 'Could not load the day summary.',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    } finally {
      this.loading = false;
    }
  }

  rupees(paise: number): string {
    return `₹${(paise / 100).toFixed(2)}`;
  }

  async confirmClose(): Promise<void> {
    if (!this.summary || this.summary.locked) return;
    const alert = await this.alertCtrl.create({
      header: `Close ${this.date}?`,
      message: `Total ${this.rupees(this.summary.totalPaise)} across ${this.summary.paymentCount} payments. No further payments can be recorded for this day.`,
      buttons: [
        { text: 'Back', role: 'cancel' },
        {
          text: 'Lock day',
          role: 'destructive',
          handler: () => {
            void this.close();
          },
        },
      ],
    });
    await alert.present();
  }

  private async close(): Promise<void> {
    if (this.closing) return;
    this.closing = true;
    try {
      const res = await firstValueFrom(
        this.api.post<{ data: DayCloseSummary }>('/payments/day-close', { date: this.date })
      );
      this.summary = res.data;
      const t = await this.toast.create({
        message: `Day ${this.date} closed.`,
        duration: 2500,
        color: 'success',
      });
      await t.present();
    } catch (e) {
      const err = e as HttpErrorResponse;
      const t = await this.toast.create({
        message: err.error?.error?.message ?? 'Could not close the day.',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
      await this.load();
    } finally {
      this.closing = false;
    }
  }
}
