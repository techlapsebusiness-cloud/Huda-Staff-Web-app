import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { IonicModule, ModalController, ToastController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiService } from '../../core/api.service';
import { Patient, PatientDocument } from '../../core/models';
import {
  HudaEmptyStateComponent,
  HudaPageHeaderComponent,
} from '../../shared/ui';
import { PatientFormModal } from './patient-form.modal';

const DOC_TYPES = ['xray', 'lab_report', 'prescription', 'scan', 'other'] as const;

@Component({
  selector: 'app-patient-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, HudaPageHeaderComponent, HudaEmptyStateComponent],
  templateUrl: './patient-detail.page.html',
  styleUrls: ['./patient-detail.page.scss'],
})
export class PatientDetailPage implements OnInit {
  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;

  patientId = '';
  patient: Patient | null = null;
  documents: PatientDocument[] = [];
  tab: 'profile' | 'documents' | 'visits' = 'profile';
  docType: (typeof DOC_TYPES)[number] = 'other';
  docTypes = DOC_TYPES;
  uploading = false;
  loading = true;

  constructor(
    private route: ActivatedRoute,
    private api: ApiService,
    private modalCtrl: ModalController,
    private toast: ToastController
  ) {}

  ngOnInit(): void {
    this.patientId = this.route.snapshot.paramMap.get('patientId') ?? '';
    void this.load();
  }

  async load(): Promise<void> {
    this.loading = true;
    try {
      const [patient, docs] = await Promise.all([
        firstValueFrom(this.api.get<{ data: Patient }>(`/patients/${this.patientId}`)),
        firstValueFrom(
          this.api.get<{ data: PatientDocument[] }>(`/documents/patient/${this.patientId}`)
        ),
      ]);
      this.patient = patient.data;
      this.documents = docs.data;
    } catch {
      await this.showToast('Could not load the patient.', 'danger');
    } finally {
      this.loading = false;
    }
  }

  async edit(): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: PatientFormModal,
      componentProps: { patient: this.patient },
    });
    await modal.present();
    const { role } = await modal.onWillDismiss();
    if (role === 'saved') await this.load();
  }

  pickFile(): void {
    this.fileInput?.nativeElement.click();
  }

  async onFileSelected(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.uploading) return;
    this.uploading = true;
    try {
      const patientId = this.patient?.id || this.patientId;
      const form = new FormData();
      // Text fields must precede the file: multer reads patientId in destination()
      // before the file stream starts.
      form.append('patientId', patientId);
      form.append('type', this.docType);
      form.append('file', file, file.name);
      await firstValueFrom(this.api.postForm('/documents/upload', form));
      await this.showToast('Document uploaded.', 'success');
      await this.load();
    } catch {
      await this.showToast('Upload failed.', 'danger');
    } finally {
      this.uploading = false;
    }
  }

  documentUrl(doc: PatientDocument): string {
    if (!doc.fileUrl) return '';
    if (doc.fileUrl.startsWith('http')) return doc.fileUrl;
    const origin = environment.apiBaseUrl.replace(/\/api\/v1$/, '');
    return `${origin}${doc.fileUrl}`;
  }

  private async showToast(message: string, color: 'success' | 'danger'): Promise<void> {
    const t = await this.toast.create({ message, duration: 2500, color });
    await t.present();
  }
}
