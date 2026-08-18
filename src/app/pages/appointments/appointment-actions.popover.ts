import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule, PopoverController } from '@ionic/angular';
import { Appointment } from '../../core/models';

export type AppointmentAction =
  | 'open-patient'
  | 'reschedule'
  | 'confirm'
  | 'cancel'
  | 'no-show';

@Component({
  selector: 'app-appointment-actions-popover',
  standalone: true,
  imports: [CommonModule, IonicModule],
  template: `
    <ion-list lines="none" class="actions">
      <ion-item button detail="false" (click)="pick('open-patient')">
        <ion-icon slot="start" name="person-outline"></ion-icon>
        <ion-label>Open patient chart</ion-label>
      </ion-item>
      @if (canManage) {
        <ion-item button detail="false" (click)="pick('reschedule')">
          <ion-icon slot="start" name="calendar-outline"></ion-icon>
          <ion-label>Reschedule</ion-label>
        </ion-item>
      }
      @if (appt.status === 'scheduled') {
        <ion-item button detail="false" (click)="pick('confirm')">
          <ion-icon slot="start" name="checkmark-circle-outline"></ion-icon>
          <ion-label>Mark confirmed</ion-label>
        </ion-item>
      }
      @if (canManage) {
        <ion-item button detail="false" class="danger" (click)="pick('cancel')">
          <ion-icon slot="start" name="close-circle-outline"></ion-icon>
          <ion-label>Cancel appointment</ion-label>
        </ion-item>
        <ion-item button detail="false" class="danger" (click)="pick('no-show')">
          <ion-icon slot="start" name="alert-circle-outline"></ion-icon>
          <ion-label>Mark no-show</ion-label>
        </ion-item>
      }
    </ion-list>
  `,
  styles: [
    `
      .actions {
        min-width: 240px;
        padding: 6px 0;
        margin: 0;
      }
      ion-item {
        --min-height: 44px;
        --padding-start: 14px;
        font-size: 14px;
        font-weight: 550;
      }
      ion-icon {
        color: var(--text-muted);
        font-size: 18px;
      }
      .danger {
        --color: var(--danger-500);
      }
      .danger ion-icon {
        color: var(--danger-500);
      }
    `,
  ],
})
export class AppointmentActionsPopover {
  @Input() appt!: Appointment;

  constructor(private popover: PopoverController) {}

  get canManage(): boolean {
    return ['scheduled', 'confirmed'].includes(this.appt?.status);
  }

  pick(action: AppointmentAction): void {
    void this.popover.dismiss(action, 'action');
  }
}
