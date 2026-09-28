import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ModalController, ToastController } from '@ionic/angular';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Appointment, Patient } from '../../core/models';

interface ProviderOption {
  id: string;
  displayName: string;
}

interface Slot {
  startTime: string;
  endTime: string;
}

@Component({
  selector: 'app-appointment-form-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>{{ appointment ? 'Reschedule' : 'New appointment' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="dismiss()">Close</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="form-body">
      <div class="form-pad">
            <!-- Step 1: patient -->
            @if (!appointment) {
              <ion-list>
                <ion-list-header>
                  <ion-label>Patient</ion-label>
                </ion-list-header>
                @if (selectedPatient) {
                  <ion-item>
                    <ion-label>
                      <h2>{{ selectedPatient.name }}</h2>
                      <p>{{ selectedPatient.phone }}</p>
                    </ion-label>
                    <ion-button slot="end" fill="clear" (click)="selectedPatient = null">
                      Change
                    </ion-button>
                  </ion-item>
                } @else {
                  <ion-searchbar
                    placeholder="Search patient by name or phone"
                    debounce="350"
                    (ionInput)="searchPatients($any($event))"
                  ></ion-searchbar>
                  @for (p of patientResults; track p.id) {
                    <ion-item button (click)="selectedPatient = p">
                      <ion-label>
                        <h2>{{ p.name }}</h2>
                        <p>{{ p.phone }} · {{ p.age }} y</p>
                      </ion-label>
                    </ion-item>
                  }
                }
              </ion-list>
            }

            <!-- Step 2: provider, date, slot -->
            <ion-list>
              <ion-list-header>
                <ion-label>Schedule</ion-label>
              </ion-list-header>
              <ion-item>
                <ion-select
                  label="Provider"
                  labelPlacement="stacked"
                  interface="popover"
                  [(ngModel)]="providerId"
                  (ionChange)="loadSlots()"
                >
                  @for (pr of providers; track pr.id) {
                    <ion-select-option [value]="pr.id">{{ pr.displayName }}</ion-select-option>
                  }
                </ion-select>
              </ion-item>
              <ion-item>
                <ion-input
                  label="Date"
                  labelPlacement="stacked"
                  type="date"
                  [min]="minDate"
                  [(ngModel)]="date"
                  (ionChange)="loadSlots()"
                ></ion-input>
              </ion-item>
              <ion-item>
                <ion-select
                  label="Type"
                  labelPlacement="stacked"
                  interface="popover"
                  [(ngModel)]="appointmentType"
                >
                  <ion-select-option value="consultation">Consultation</ion-select-option>
                  <ion-select-option value="follow-up">Follow-up</ion-select-option>
                  <ion-select-option value="emergency">Emergency</ion-select-option>
                  <ion-select-option value="teleconsult">Teleconsult</ion-select-option>
                </ion-select>
              </ion-item>
              <ion-item>
                <ion-input
                  label="Reason *"
                  labelPlacement="stacked"
                  [(ngModel)]="reason"
                ></ion-input>
              </ion-item>
            </ion-list>

            <ion-list-header>
              <ion-label>Time</ion-label>
            </ion-list-header>
            @if (slotsLoading) {
              <ion-spinner class="ion-margin"></ion-spinner>
            } @else if (slots.length === 0) {
              <ion-note class="ion-padding">
                No upcoming slots for this day. You can enter a later time today, or pick another date.
              </ion-note>
              <ion-item>
                <ion-input
                  label="Start time (HH:mm)"
                  labelPlacement="stacked"
                  type="time"
                  [(ngModel)]="manualTime"
                ></ion-input>
              </ion-item>
              @if (manualTime && isPastSlot(date, manualTime)) {
                <ion-note color="danger" class="ion-padding">
                  That time has already passed.
                </ion-note>
              }
            } @else {
              <ion-grid>
                <ion-row>
                  @for (s of slots; track s.startTime) {
                    <ion-col size="4" size-md="3">
                      <ion-button
                        expand="block"
                        size="small"
                        [fill]="startTime === s.startTime ? 'solid' : 'outline'"
                        (click)="startTime = s.startTime; endTime = s.endTime"
                      >
                        {{ s.startTime }}
                      </ion-button>
                    </ion-col>
                  }
                </ion-row>
              </ion-grid>
            }

            <ion-button
              expand="block"
              class="huda-btn-primary ion-margin-top"
              [disabled]="saving || !canSave()"
              (click)="save()"
            >
              {{ appointment ? 'Save changes' : 'Book appointment' }}
            </ion-button>
      </div>
    </ion-content>
  `,
  styles: [
    `
      .form-pad {
        padding: 8px 16px 28px;
      }
    `,
  ],
})
export class AppointmentFormModal implements OnInit {
  /** When set, the modal reschedules instead of creating. */
  @Input() appointment: Appointment | null = null;
  @Input() presetPatient: Patient | null = null;

  providers: ProviderOption[] = [];
  patientResults: Patient[] = [];
  selectedPatient: Patient | null = null;

  providerId = '';
  date = new Date().toISOString().slice(0, 10);
  appointmentType: Appointment['appointmentType'] = 'consultation';
  reason = '';
  slots: Slot[] = [];
  startTime = '';
  endTime = '';
  manualTime = '';
  slotsLoading = false;
  saving = false;

  constructor(
    private api: ApiService,
    private modal: ModalController,
    private toast: ToastController
  ) {}

  async ngOnInit(): Promise<void> {
    if (this.presetPatient) this.selectedPatient = this.presetPatient;
    if (this.appointment) {
      this.date = this.appointment.date;
      this.appointmentType = this.appointment.appointmentType;
      this.reason = this.appointment.reason;
      this.providerId = this.appointment.providerMembershipId ?? '';
    }
    try {
      const res = await firstValueFrom(
        this.api.get<{ data: ProviderOption[] }>('/providers')
      );
      this.providers = res.data;
      if (!this.providerId && this.providers.length > 0) {
        this.providerId = this.providers[0].id;
      }
    } catch {
      this.providers = [];
    }
    await this.loadSlots();
  }

  async searchPatients(ev: CustomEvent): Promise<void> {
    const q = String((ev.detail as { value?: string }).value ?? '').trim();
    if (q.length < 2) {
      this.patientResults = [];
      return;
    }
    const res = await firstValueFrom(
      this.api.get<{ data: Patient[] }>('/patients', { q, limit: 8 })
    );
    this.patientResults = res.data;
  }

  async loadSlots(): Promise<void> {
    if (!this.providerId || !this.date) return;
    this.slotsLoading = true;
    this.startTime = '';
    this.endTime = '';
    try {
      const res = await firstValueFrom(
        this.api.get<{ data: { slots: Slot[] } }>('/appointments/slots', {
          date: this.date,
          providerMembershipId: this.providerId,
        })
      );
      this.slots = res.data.slots;
    } catch {
      this.slots = [];
    } finally {
      this.slotsLoading = false;
    }
  }

  get minDate(): string {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  isPastSlot(date: string, time: string): boolean {
    const [y, mo, da] = date.split('-').map(Number);
    const [h, mi] = time.split(':').map(Number);
    if (!y || !mo || !da || Number.isNaN(h) || Number.isNaN(mi)) return false;
    return new Date(y, mo - 1, da, h, mi, 0, 0).getTime() < Date.now();
  }

  canSave(): boolean {
    const hasPatient = this.appointment ? true : Boolean(this.selectedPatient);
    const time = this.startTime || this.manualTime;
    const hasTime = Boolean(time) && !this.isPastSlot(this.date, time);
    return hasPatient && Boolean(this.providerId) && Boolean(this.reason.trim()) && hasTime;
  }

  async save(): Promise<void> {
    if (this.saving || !this.canSave()) return;
    this.saving = true;
    const startTime = this.startTime || this.manualTime;
    const provider = this.providers.find((p) => p.id === this.providerId);
    try {
      if (this.appointment) {
        const res = await firstValueFrom(
          this.api.patch<{ data: Appointment }>(`/appointments/${this.appointment.id}`, {
            workDate: this.date,
            startTime,
            ...(this.endTime ? { endTime: this.endTime } : {}),
            appointmentType: this.appointmentType,
            reason: this.reason.trim(),
            providerMembershipId: this.providerId,
            doctorName: provider?.displayName ?? this.appointment.doctorName,
          })
        );
        void this.modal.dismiss(res.data, 'saved');
      } else {
        const res = await firstValueFrom(
          this.api.post<{ data: Appointment }>('/appointments', {
            patientId: this.selectedPatient!.id,
            doctorName: provider?.displayName ?? 'Doctor',
            providerMembershipId: this.providerId,
            appointmentType: this.appointmentType,
            workDate: this.date,
            startTime,
            ...(this.endTime ? { endTime: this.endTime } : {}),
            reason: this.reason.trim(),
          })
        );
        void this.modal.dismiss(res.data, 'saved');
      }
    } catch (e) {
      const err = e as HttpErrorResponse;
      const message =
        err.error?.error?.code === 'SLOT_UNAVAILABLE'
          ? 'That slot was just booked. Pick another time.'
          : err.error?.error?.message ?? 'Could not save the appointment.';
      const t = await this.toast.create({ message, duration: 3500, color: 'danger' });
      await t.present();
      if (err.error?.error?.code === 'SLOT_UNAVAILABLE') await this.loadSlots();
    } finally {
      this.saving = false;
    }
  }

  dismiss(): void {
    void this.modal.dismiss(null, 'cancel');
  }
}
