import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ItemReorderEventDetail, ModalController, ToastController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { ApiService } from '../../core/api.service';
import { Appointment, QueueSnapshot } from '../../core/models';
import {
  HudaEmptyStateComponent,
  HudaPageHeaderComponent,
} from '../../shared/ui';
import { QrScannerModal } from './qr-scanner.modal';

interface ProviderOption {
  id: string;
  displayName: string;
}

const POLL_MS = 5000;
const CHECKIN_STATUSES = ['scheduled', 'confirmed'] as const;

function toLocalDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

@Component({
  selector: 'app-queue',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, HudaPageHeaderComponent, HudaEmptyStateComponent],
  templateUrl: './queue.page.html',
  styleUrls: ['./queue.page.scss'],
})
export class QueuePage implements OnInit, OnDestroy {
  snapshot: QueueSnapshot | null = null;
  providers: ProviderOption[] = [];
  providerId = '';
  checkinCandidates: Appointment[] = [];
  skipped: Appointment[] = [];
  searchOpen = false;
  acting = false;
  reordering = false;

  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private api: ApiService,
    private modalCtrl: ModalController,
    private toast: ToastController
  ) {}

  async ngOnInit(): Promise<void> {
    try {
      const res = await firstValueFrom(this.api.get<{ data: ProviderOption[] }>('/providers'));
      this.providers = res.data;
      this.providerId = this.providers[0]?.id ?? '';
    } catch {
      this.providers = [];
    }
    await this.refresh();
    this.timer = setInterval(() => void this.refresh(), POLL_MS);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async refresh(): Promise<void> {
    if (this.reordering) return;
    try {
      const [snap, skippedRes] = await Promise.all([
        firstValueFrom(
          this.api.get<{ data: QueueSnapshot }>('/queue/snapshot', {
            providerMembershipId: this.providerId,
          })
        ),
        firstValueFrom(
          this.api.get<{ data: Appointment[] }>('/appointments', {
            workDate: toLocalDateString(new Date()),
            status: 'no-show',
            providerMembershipId: this.providerId,
            limit: 50,
          })
        ),
      ]);
      this.snapshot = snap.data;
      this.skipped = skippedRes.data;
    } catch {
      // Keep the last snapshot; polling will retry.
    }
  }

  onProviderChange(): void {
    this.snapshot = null;
    void this.refresh();
  }

  async callNext(): Promise<void> {
    await this.queueAction('/queue/call-next');
  }

  async skip(): Promise<void> {
    await this.queueAction('/queue/skip');
  }

  private async queueAction(path: string): Promise<void> {
    if (this.acting) return;
    this.acting = true;
    try {
      await firstValueFrom(this.api.post(path, { providerMembershipId: this.providerId }));
      await this.refresh();
    } catch (e) {
      const err = e as HttpErrorResponse;
      await this.showToast(err.error?.error?.message ?? 'Queue action failed.', 'danger');
    } finally {
      this.acting = false;
    }
  }

  async toggleSearch(): Promise<void> {
    this.searchOpen = !this.searchOpen;
    if (this.searchOpen) await this.loadCandidates('');
  }

  async onSearchInput(ev: CustomEvent): Promise<void> {
    await this.loadCandidates(String((ev.detail as { value?: string }).value ?? ''));
  }

  private async loadCandidates(q: string): Promise<void> {
    const workDate = toLocalDateString(new Date());
    const term = q.trim();
    try {
      const pages = await Promise.all(
        CHECKIN_STATUSES.map((status) =>
          firstValueFrom(
            this.api.get<{ data: Appointment[] }>('/appointments', {
              workDate,
              status,
              q: term || undefined,
              limit: 50,
              sort: 'tokenNumber',
            })
          )
        )
      );
      const seen = new Set<string>();
      const merged: Appointment[] = [];
      for (const page of pages) {
        for (const a of page.data) {
          if (seen.has(a.id)) continue;
          seen.add(a.id);
          merged.push(a);
        }
      }
      merged.sort((a, b) => a.tokenNumber - b.tokenNumber);
      this.checkinCandidates = merged;
    } catch {
      this.checkinCandidates = [];
    }
  }

  async checkIn(appt: Appointment): Promise<void> {
    try {
      await firstValueFrom(this.api.post('/queue/check-in', { appointmentId: appt.id }));
      await this.showToast(`#${appt.tokenNumber} ${appt.patientName} checked in.`, 'success');
      this.searchOpen = false;
      if (appt.providerMembershipId && appt.providerMembershipId !== this.providerId) {
        this.providerId = appt.providerMembershipId;
      }
      await this.refresh();
    } catch (e) {
      const err = e as HttpErrorResponse;
      await this.showToast(err.error?.error?.message ?? 'Check-in failed.', 'danger');
    }
  }

  async scanQr(): Promise<void> {
    const modal = await this.modalCtrl.create({ component: QrScannerModal });
    await modal.present();
    const { data, role } = await modal.onWillDismiss();
    if (role !== 'scanned' || !data) return;
    try {
      const res = await firstValueFrom(
        this.api.post<{ data: Appointment }>('/queue/check-in', { qrToken: String(data).trim() })
      );
      const appt = res.data;
      await this.showToast(
        appt?.tokenNumber
          ? `#${appt.tokenNumber} ${appt.patientName} checked in.`
          : 'Checked in via QR.',
        'success'
      );
      if (appt?.providerMembershipId && appt.providerMembershipId !== this.providerId) {
        this.providerId = appt.providerMembershipId;
      }
      await this.refresh();
    } catch (e) {
      const err = e as HttpErrorResponse;
      await this.showToast(err.error?.error?.message ?? 'QR check-in failed.', 'danger', 4500);
    }
  }

  async recall(appt: Appointment): Promise<void> {
    try {
      await firstValueFrom(this.api.patch(`/appointments/${appt.id}`, { status: 'checked-in' }));
      await this.showToast(`#${appt.tokenNumber} recalled to the queue.`, 'success');
      await this.refresh();
    } catch {
      await this.showToast('Could not recall.', 'danger');
    }
  }

  async onReorder(ev: CustomEvent<ItemReorderEventDetail>): Promise<void> {
    if (!this.snapshot) return;
    const upcoming = [...this.snapshot.upcoming];
    const [moved] = upcoming.splice(ev.detail.from, 1);
    upcoming.splice(ev.detail.to, 0, moved);
    ev.detail.complete();
    this.snapshot = { ...this.snapshot, upcoming };
    this.reordering = true;
    try {
      await firstValueFrom(
        this.api.post('/queue/reorder', {
          providerMembershipId: this.providerId,
          orderedAppointmentIds: upcoming.map((u) => u.appointmentId),
        })
      );
    } catch (e) {
      const err = e as HttpErrorResponse;
      await this.showToast(err.error?.error?.message ?? 'Reorder failed.', 'danger');
    } finally {
      this.reordering = false;
      await this.refresh();
    }
  }

  private async showToast(
    message: string,
    color: 'success' | 'danger',
    duration = 2500
  ): Promise<void> {
    const t = await this.toast.create({ message, duration, color });
    await t.present();
  }
}
