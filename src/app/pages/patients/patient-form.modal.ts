import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ModalController, ToastController } from '@ionic/angular';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Patient } from '../../core/models';

@Component({
  selector: 'app-patient-form-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>{{ patient ? 'Edit patient' : 'Register patient' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="dismiss()">Close</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-grid>
        <ion-row class="ion-justify-content-center">
          <ion-col size="12" size-md="10" size-lg="8">
            <form (ngSubmit)="save()">
              <ion-list>
                <ion-item>
                  <ion-input label="Full name *" labelPlacement="stacked" [(ngModel)]="form.name" name="name" required></ion-input>
                </ion-item>
                <ion-item>
                  <ion-input label="Phone *" labelPlacement="stacked" type="tel" [(ngModel)]="form.phone" name="phone" required></ion-input>
                </ion-item>
                <ion-item>
                  <ion-input label="Age *" labelPlacement="stacked" type="number" [(ngModel)]="form.age" name="age" min="0" max="150" required></ion-input>
                </ion-item>
                <ion-item>
                  <ion-select label="Gender *" labelPlacement="stacked" [(ngModel)]="form.gender" name="gender" interface="popover">
                    <ion-select-option value="Male">Male</ion-select-option>
                    <ion-select-option value="Female">Female</ion-select-option>
                    <ion-select-option value="Other">Other</ion-select-option>
                  </ion-select>
                </ion-item>
                <ion-item>
                  <ion-input label="Address" labelPlacement="stacked" [(ngModel)]="form.address" name="address"></ion-input>
                </ion-item>
                <ion-item>
                  <ion-select label="Blood group" labelPlacement="stacked" [(ngModel)]="form.bloodGroup" name="bloodGroup" interface="popover">
                    @for (bg of bloodGroups; track bg) {
                      <ion-select-option [value]="bg">{{ bg }}</ion-select-option>
                    }
                  </ion-select>
                </ion-item>
                <ion-item>
                  <ion-textarea label="Medical notes" labelPlacement="stacked" [(ngModel)]="form.medicalNotes" name="medicalNotes" autoGrow="true"></ion-textarea>
                </ion-item>
              </ion-list>
              <ion-button expand="block" type="submit" class="huda-btn-primary ion-margin-top" [disabled]="saving || !form.name || !form.phone || form.age === null">
                {{ patient ? 'Save changes' : 'Register' }}
              </ion-button>
            </form>
          </ion-col>
        </ion-row>
      </ion-grid>
    </ion-content>
  `,
})
export class PatientFormModal {
  @Input() patient: Patient | null = null;

  bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  saving = false;

  form: {
    name: string;
    phone: string;
    age: number | null;
    gender: 'Male' | 'Female' | 'Other';
    address: string;
    bloodGroup: string;
    medicalNotes: string;
  } = {
    name: '',
    phone: '',
    age: null,
    gender: 'Male',
    address: '',
    bloodGroup: '',
    medicalNotes: '',
  };

  constructor(
    private api: ApiService,
    private modal: ModalController,
    private toast: ToastController
  ) {}

  ngOnInit(): void {
    if (this.patient) {
      this.form = {
        name: this.patient.name,
        phone: this.patient.phone,
        age: this.patient.age,
        gender: this.patient.gender,
        address: this.patient.address ?? '',
        bloodGroup: this.patient.bloodGroup ?? '',
        medicalNotes: this.patient.medicalNotes ?? '',
      };
    }
  }

  dismiss(): void {
    void this.modal.dismiss(null, 'cancel');
  }

  async save(): Promise<void> {
    if (this.saving) return;
    this.saving = true;
    const body = { ...this.form, age: Number(this.form.age) };
    try {
      const res = this.patient
        ? await firstValueFrom(
            this.api.patch<{ data: Patient }>(`/patients/${this.patient.id}`, body)
          )
        : await firstValueFrom(this.api.post<{ data: Patient }>('/patients', body));
      void this.modal.dismiss(res.data, 'saved');
    } catch (e) {
      const err = e as HttpErrorResponse;
      if (err.status === 409) {
        // Duplicate phone: let the caller offer "open existing".
        void this.modal.dismiss({ duplicatePhone: this.form.phone }, 'duplicate');
        return;
      }
      const t = await this.toast.create({
        message: err.error?.error?.message ?? 'Could not save patient.',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    } finally {
      this.saving = false;
    }
  }
}
