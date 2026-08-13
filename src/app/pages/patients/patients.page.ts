import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import {
  ActionSheetController,
  IonicModule,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { ListMeta, Patient } from '../../core/models';
import {
  HudaAvatarComponent,
  HudaBadgeComponent,
  HudaEmptyStateComponent,
  HudaPageHeaderComponent,
} from '../../shared/ui';
import { PatientFormModal } from './patient-form.modal';

@Component({
  selector: 'app-patients',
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
  templateUrl: './patients.page.html',
  styleUrls: ['./patients.page.scss'],
})
export class PatientsPage implements OnInit {
  patients: Patient[] = [];
  meta: ListMeta | null = null;
  query = '';
  status: '' | 'Active' | 'Inactive' = '';
  page = 1;
  loading = false;

  constructor(
    private api: ApiService,
    private modalCtrl: ModalController,
    private actionSheet: ActionSheetController,
    private toast: ToastController,
    private router: Router
  ) {}

  ngOnInit(): void {
    void this.load(true);
  }

  async load(reset: boolean, event?: CustomEvent): Promise<void> {
    if (reset) {
      this.page = 1;
      this.patients = [];
    }
    this.loading = true;
    try {
      const res = await firstValueFrom(
        this.api.get<{ data: Patient[]; meta: ListMeta }>('/patients', {
          q: this.query,
          status: this.status,
          page: this.page,
          limit: 25,
        })
      );
      this.patients = reset ? res.data : [...this.patients, ...res.data];
      this.meta = res.meta;
    } catch {
      const t = await this.toast.create({
        message: 'Could not load patients.',
        duration: 3000,
        color: 'danger',
      });
      await t.present();
    } finally {
      this.loading = false;
      (event?.target as HTMLIonInfiniteScrollElement | undefined)?.complete();
      if (event && this.meta && this.page >= this.meta.totalPages) {
        (event.target as HTMLIonInfiniteScrollElement).disabled = true;
      }
    }
  }

  onSearch(ev: CustomEvent): void {
    this.query = String((ev.detail as { value?: string }).value ?? '');
    void this.load(true);
  }

  loadMore(event: CustomEvent): void {
    if (this.meta && this.page < this.meta.totalPages) {
      this.page += 1;
      void this.load(false, event);
    } else {
      (event.target as HTMLIonInfiniteScrollElement).complete();
      (event.target as HTMLIonInfiniteScrollElement).disabled = true;
    }
  }

  async openRegister(): Promise<void> {
    const modal = await this.modalCtrl.create({ component: PatientFormModal });
    await modal.present();
    const { data, role } = await modal.onWillDismiss();
    if (role === 'saved') {
      await this.load(true);
      this.router.navigate(['/patients', (data as Patient).id]);
    } else if (role === 'duplicate') {
      await this.handleDuplicate((data as { duplicatePhone: string }).duplicatePhone);
    }
  }

  private async handleDuplicate(phone: string): Promise<void> {
    const res = await firstValueFrom(
      this.api.get<{ data: Patient[] }>('/patients', { q: phone, limit: 1 })
    );
    const existing = res.data[0];
    const sheet = await this.actionSheet.create({
      header: `A patient with phone ${phone} already exists`,
      buttons: [
        ...(existing
          ? [
              {
                text: `Open ${existing.name}`,
                handler: () => {
                  this.router.navigate(['/patients', existing.id]);
                },
              },
            ]
          : []),
        { text: 'Cancel', role: 'cancel' },
      ],
    });
    await sheet.present();
  }
}
