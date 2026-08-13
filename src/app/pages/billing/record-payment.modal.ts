import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ModalController, ToastController } from '@ionic/angular';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Bill } from '../../core/models';

@Component({
  selector: 'app-record-payment-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Record payment</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="dismiss()">Close</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-grid>
        <ion-row class="ion-justify-content-center">
          <ion-col size="12" size-md="8" size-lg="6">
            <ion-list>
              <ion-item lines="none">
                <ion-label>
                  <h2>{{ bill.patientName }}</h2>
                  <p>Remaining: {{ rupees(remainingPaise) }}</p>
                </ion-label>
              </ion-item>
              <ion-item>
                <ion-input
                  label="Amount (₹) *"
                  labelPlacement="stacked"
                  type="number"
                  inputmode="decimal"
                  min="0"
                  [(ngModel)]="amountRupees"
                ></ion-input>
              </ion-item>
              <ion-item>
                <ion-select label="Method *" labelPlacement="stacked" interface="popover" [(ngModel)]="method">
                  <ion-select-option value="cash">Cash</ion-select-option>
                  <ion-select-option value="upi">UPI</ion-select-option>
                  <ion-select-option value="card">Card</ion-select-option>
                </ion-select>
              </ion-item>
              <ion-item>
                <ion-input
                  label="Reference (UPI/card ref)"
                  labelPlacement="stacked"
                  [(ngModel)]="reference"
                ></ion-input>
              </ion-item>
            </ion-list>
            <ion-button expand="block" class="huda-btn-primary ion-margin-top" [disabled]="saving || !valid()" (click)="save()">
              Record {{ method }} payment
            </ion-button>
            <ion-button expand="block" class="huda-btn-ghost" disabled>
              <ion-icon slot="start" name="link-outline"></ion-icon>
              Send payment link (coming soon)
            </ion-button>
          </ion-col>
        </ion-row>
      </ion-grid>
    </ion-content>
  `,
})
export class RecordPaymentModal implements OnInit {
  @Input({ required: true }) bill!: Bill;

  amountRupees: number | null = null;
  method: 'cash' | 'upi' | 'card' = 'cash';
  reference = '';
  saving = false;

  constructor(
    private api: ApiService,
    private modal: ModalController,
    private toast: ToastController
  ) {}

  get remainingPaise(): number {
    return this.bill.grandTotalPaise - (this.bill.amountPaidPaise ?? 0);
  }

  ngOnInit(): void {
    this.amountRupees = this.remainingPaise / 100;
  }

  rupees(paise: number): string {
    return `₹${(paise / 100).toFixed(2)}`;
  }

  valid(): boolean {
    const paise = Math.round((this.amountRupees ?? 0) * 100);
    return paise > 0 && paise <= this.remainingPaise;
  }

  async save(): Promise<void> {
    if (this.saving || !this.valid()) return;
    this.saving = true;
    try {
      await firstValueFrom(
        this.api.post(`/bills/${this.bill.id}/payments`, {
          amountPaise: Math.round((this.amountRupees ?? 0) * 100),
          method: this.method,
          reference: this.reference.trim() || undefined,
        })
      );
      void this.modal.dismiss(null, 'saved');
    } catch (e) {
      const err = e as HttpErrorResponse;
      const t = await this.toast.create({
        message: err.error?.error?.message ?? 'Could not record the payment.',
        duration: 3500,
        color: 'danger',
      });
      await t.present();
    } finally {
      this.saving = false;
    }
  }

  dismiss(): void {
    void this.modal.dismiss(null, 'cancel');
  }
}
