import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import {
  AlertController,
  IonicModule,
  ModalController,
  PopoverController,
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
import {
  AppointmentAction,
  AppointmentActionsPopover,
} from './appointment-actions.popover';

interface ProviderOption {
  id: string;
  displayName: string;
}

function toLocalDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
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
  date = toLocalDateString(new Date());
  providerFilter = '';
  loading = false;

  constructor(
    private api: ApiService,
    private modalCtrl: ModalController,
    private popoverCtrl: PopoverController,
    private alertCtrl: AlertController,
    private toast: ToastController,
    private router: Router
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
    const [year, month, day] = this.date.split('-').map(Number);
    this.date = toLocalDateString(new Date(year, month - 1, day + delta));
    void this.load();
  }

  async openCreate(): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: AppointmentFormModal,
      cssClass: 'huda-dialog',
    });
    await modal.present();
    const { role } = await modal.onWillDismiss();
    if (role === 'saved') await this.load();
  }

  async openActions(ev: Event, appt: Appointment): Promise<void> {
    ev.preventDefault();
    ev.stopPropagation();
    const target = (ev.currentTarget as HTMLElement) ?? (ev.target as HTMLElement);
    const popover = await this.popoverCtrl.create({
      component: AppointmentActionsPopover,
      componentProps: { appt },
      event: { target } as unknown as Event,
      side: 'bottom',
      alignment: 'end',
      dismissOnSelect: true,
      cssClass: 'huda-popover',
    });
    await popover.present();
    const { data, role } = await popover.onWillDismiss<AppointmentAction>();
    if (role !== 'action' || !data) return;
    switch (data) {
      case 'open-patient':
        await this.router.navigate(['/patients', appt.patientId]);
        break;
      case 'reschedule':
        await this.reschedule(appt);
        break;
      case 'confirm':
        await this.setStatus(appt, 'confirmed');
        break;
      case 'cancel':
        await this.cancelWithReason(appt, 'cancelled');
        break;
      case 'no-show':
        await this.cancelWithReason(appt, 'no-show');
        break;
    }
  }

  private async reschedule(appt: Appointment): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: AppointmentFormModal,
      componentProps: { appointment: appt },
      cssClass: 'huda-dialog',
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
