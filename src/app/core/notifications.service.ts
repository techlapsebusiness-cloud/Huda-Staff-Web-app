import { Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { AppNotification } from './models';

const POLL_MS = 30_000;

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  readonly unreadCount = signal(0);
  readonly items = signal<AppNotification[]>([]);

  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private api: ApiService, private auth: AuthService) {}

  startPolling(): void {
    if (this.timer) return;
    void this.load();
    this.timer = setInterval(() => void this.load(), POLL_MS);
  }

  stopPolling(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.unreadCount.set(0);
    this.items.set([]);
  }

  async load(): Promise<void> {
    if (!this.auth.isLoggedIn) return;
    try {
      const res = await firstValueFrom(
        this.api.get<{ data: AppNotification[]; meta?: { unread?: number } }>('/notifications')
      );
      this.items.set(res.data);
      this.unreadCount.set(
        res.meta?.unread ?? res.data.filter((n) => !n.readAt).length
      );
    } catch {
      // Endpoint unavailable (older backend) — badge stays as-is.
    }
  }

  async markRead(id: string): Promise<void> {
    await firstValueFrom(this.api.post(`/notifications/${id}/read`));
    await this.load();
  }

  async markAllRead(): Promise<void> {
    await firstValueFrom(this.api.post('/notifications/read-all'));
    await this.load();
  }
}
