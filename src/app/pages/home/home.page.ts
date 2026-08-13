import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { RouterModule } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import {
  HudaAvatarComponent,
  HudaBadgeComponent,
  HudaEmptyStateComponent,
  HudaPageHeaderComponent,
  hudaStatusBadge,
} from '../../shared/ui';

interface DashboardSummary {
  meta: { clinicName: string | null; primaryDate: string };
  patients: { distinctPatientCount: number; appointmentCount: number };
  queue: { waitingCount?: number; serving?: { token: number; name: string } | null } | null;
  appointments: {
    upcoming: { id: string; time: string; name: string; type: string; status: string; token: number }[];
    noShowCount: number;
    cancelledCount: number;
  };
  payments: { paidCount: number; pendingCount: number } | null;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    IonicModule,
    RouterModule,
    HudaPageHeaderComponent,
    HudaEmptyStateComponent,
    HudaBadgeComponent,
    HudaAvatarComponent,
  ],
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
})
export class HomePage implements OnInit {
  summary: DashboardSummary | null = null;
  loading = true;
  error = '';

  constructor(private api: ApiService, public auth: AuthService) {}

  ngOnInit(): void {
    void this.load();
  }

  badge(status: string) {
    return hudaStatusBadge(status);
  }

  async load(event?: CustomEvent): Promise<void> {
    this.error = '';
    try {
      const res = await firstValueFrom(
        this.api.get<{ data: DashboardSummary }>('/dashboard/summary')
      );
      this.summary = res.data;
    } catch {
      this.error = 'Could not load the dashboard. Pull to retry.';
    } finally {
      this.loading = false;
      (event?.target as HTMLIonRefresherElement | undefined)?.complete();
    }
  }
}
