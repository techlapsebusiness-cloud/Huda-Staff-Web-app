import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import {
  ActionSheetController,
  AlertController,
  IonicModule,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Appointment, AppointmentStatus } from '../../core/models';
import {
  HudaAvatarComponent,
  HudaBadgeComponent,
  HudaEmptyStateComponent,
  HudaPageHeaderComponent,
  hudaStatusBadge,
} from '../../shared/ui';
import { AppointmentFormModal } from './appointment-form.modal';

interface ProviderOption {
  id: string;
  displayName: string;
}

@Component({
  selector: 'app-appointments',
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
  templateUrl: './appointments.page.html',
  styleUrls: ['./appointments.page.scss'],
})
export class AppointmentsPage implements OnInit {
  appointments: Appointment[] = [];
  providers: ProviderOption[] = [];
  date = new Date().toISOString().slice(0, 10);
  providerFilter = '';
  loading = false;

  constructor(
    private api: ApiService,
    private modalCtrl: ModalController,
    private actionSheet: ActionSheetController,
    private alertCtrl: AlertController,
    private toast: ToastController
  ) {}

  ngOnInit(): void {
    void this.loadProviders();
    void this.load();
  }

  async loadProviders(): Promise<void> {
    try {
      const res = await firstValueFrom(this.api.get<{ data: ProviderOption[] }>('/providers'));
      this.providers = res.data;
    } catch {
      this.providers = [];
    }
  }

  async load(event?: CustomEvent): Promise<void> {
    this.loading = true;
    try {
      const res = await firstValueFrom(
        this.api.get<{ data: Appointment[] }>('/appointments', {
          workDate: this.date,
          providerMembershipId: this.providerFilter,
          limit: 200,
          sort: 'startTime',
        })
      );
      this.appointments = res.data;
    } catch {
      const t = await this.toast.create({
        message: 'Could not load appointments.',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    } finally {
      this.loading = false;
      (event?.target as HTMLIonRefresherElement | undefined)?.complete();
    }
  }

  shiftDay(delta: number): void {
    const d = new Date(`${this.date}T00:00:00`);
    d.setDate(d.getDate() + delta);
    this.date = d.toISOString().slice(0, 10);
    void this.load();
  }

  async openCreate(): Promise<void> {
    const modal = await this.modalCtrl.create({ component: AppointmentFormModal });
    await modal.present();
    const { role } = await modal.onWillDismiss();
    if (role === 'saved') await this.load();
  }

  async openActions(appt: Appointment): Promise<void> {
    const buttons: NonNullable<
      NonNullable<Parameters<ActionSheetController['create']>[0]>['buttons']
    > = [];
    if (['scheduled', 'confirmed'].includes(appt.status)) {
      buttons.push(
        {
          text: 'Reschedule',
          handler: () => {
            void this.reschedule(appt);
          },
        },
        {
          text: 'Mark confirmed',
          handler: () => {
            void this.setStatus(appt, 'confirmed');
          },
        },
        {
          text: 'Cancel appointment',
          role: 'destructive',
          handler: () => {
            void this.cancelWithReason(appt, 'cancelled');
          },
        },
        {
          text: 'Mark no-show',
          role: 'destructive',
          handler: () => {
            void this.cancelWithReason(appt, 'no-show');
          },
        }
      );
    }
    buttons.push({ text: 'Close', role: 'cancel' });
    const sheet = await this.actionSheet.create({
      header: `#${appt.tokenNumber} ${appt.patientName} · ${appt.startTime}`,
      buttons,
    });
    await sheet.present();
  }

  private async reschedule(appt: Appointment): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: AppointmentFormModal,
      componentProps: { appointment: appt },
    });
    await modal.present();
    const { role } = await modal.onWillDismiss();
    if (role === 'saved') await this.load();
  }

  private async setStatus(appt: Appointment, status: AppointmentStatus): Promise<void> {
    await firstValueFrom(this.api.patch(`/appointments/${appt.id}`, { status }));
    await this.load();
  }

  private async cancelWithReason(
    appt: Appointment,
    status: 'cancelled' | 'no-show'
  ): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: status === 'cancelled' ? 'Cancel appointment' : 'Mark no-show',
      inputs: [{ name: 'reason', type: 'textarea', placeholder: 'Reason (optional)' }],
      buttons: [
        { text: 'Back', role: 'cancel' },
        {
          text: 'Confirm',
          handler: (data: { reason?: string }) => {
            void (async () => {
              const notes = data.reason?.trim()
                ? `${appt.notes ? appt.notes + '\n' : ''}[${status}] ${data.reason.trim()}`
                : undefined;
              await firstValueFrom(
                this.api.patch(`/appointments/${appt.id}`, {
                  status,
                  ...(notes ? { notes } : {}),
                })
              );
              await this.load();
            })();
          },
        },
      ],
    });
    await alert.present();
  }

  statusColor(status: AppointmentStatus): string {
    switch (status) {
      case 'completed':
        return 'success';
      case 'in-progress':
        return 'tertiary';
      case 'checked-in':
        return 'primary';
      case 'cancelled':
      case 'no-show':
        return 'danger';
      default:
        return 'medium';
    }
  }

  badge(status: AppointmentStatus) {
    return hudaStatusBadge(status);
  }
}
