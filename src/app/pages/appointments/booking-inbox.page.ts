import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, ToastController } from '@ionic/angular';
import { QRCodeComponent } from 'angularx-qrcode';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Appointment } from '../../core/models';
import {
  HudaAvatarComponent,
  HudaEmptyStateComponent,
  HudaPageHeaderComponent,
} from '../../shared/ui';

@Component({
  selector: 'app-booking-inbox',
  standalone: true,
  imports: [
    CommonModule,
    IonicModule,
    QRCodeComponent,
    HudaPageHeaderComponent,
    HudaEmptyStateComponent,
    HudaAvatarComponent,
  ],
  templateUrl: './booking-inbox.page.html',
  styleUrls: ['./booking-inbox.page.scss'],
})
export class BookingInboxPage implements OnInit {
  bookings: (Appointment & { qrToken?: string })[] = [];
  loading = true;
  confirming: Record<string, boolean> = {};
  qrFor: string | null = null;
  qrValue = '';

  constructor(private api: ApiService, private toast: ToastController) {}

  ngOnInit(): void {
    void this.load();
  }

  async load(event?: CustomEvent): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.api.get<{ data: Appointment[] }>('/appointments', {
          source: 'online',
          status: 'scheduled',
          limit: 100,
          sort: 'startTime',
        })
      );
      this.bookings = res.data;
    } catch {
      const t = await this.toast.create({
        message: 'Could not load online bookings.',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    } finally {
      this.loading = false;
      (event?.target as HTMLIonRefresherElement | undefined)?.complete();
    }
  }

  async confirm(appt: Appointment): Promise<void> {
    if (this.confirming[appt.id]) return;
    this.confirming[appt.id] = true;
    try {
      const res = await firstValueFrom(
        this.api.patch<{ data: Appointment & { qrToken?: string } }>(
          `/appointments/${appt.id}`,
          { status: 'confirmed' }
        )
      );
      // Best-effort confirmation message; messaging backend may not be configured.
      try {
        await firstValueFrom(
          this.api.post('/messages/send', {
            patientId: appt.patientId,
            templateKey: 'appointment_confirmed',
            variables: {
              patientName: appt.patientName,
              date: appt.date,
              time: appt.startTime,
              token: String(appt.tokenNumber),
            },
          })
        );
      } catch {
        // Silent: confirmation itself succeeded.
      }
      if (res.data.qrToken) {
        this.qrFor = appt.id;
        this.qrValue = res.data.qrToken;
      }
      const t = await this.toast.create({
        message: `Confirmed #${appt.tokenNumber} ${appt.patientName}.`,
        duration: 2500,
        color: 'success',
      });
      await t.present();
      await this.load();
    } catch {
      const t = await this.toast.create({
        message: 'Could not confirm the booking.',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    } finally {
      this.confirming[appt.id] = false;
    }
  }

  closeQr(): void {
    this.qrFor = null;
    this.qrValue = '';
  }
}
