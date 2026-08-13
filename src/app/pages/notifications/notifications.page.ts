import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { NotificationsService } from '../../core/notifications.service';
import { AppNotification } from '../../core/models';
import { HudaEmptyStateComponent, HudaPageHeaderComponent } from '../../shared/ui';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, IonicModule, HudaPageHeaderComponent, HudaEmptyStateComponent],
  templateUrl: './notifications.page.html',
  styleUrls: ['./notifications.page.scss'],
})
export class NotificationsPage implements OnInit {
  constructor(public notifications: NotificationsService, private router: Router) {}

  ngOnInit(): void {
    void this.notifications.load();
  }

  async refresh(event: CustomEvent): Promise<void> {
    await this.notifications.load();
    (event.target as HTMLIonRefresherElement).complete();
  }

  async open(n: AppNotification): Promise<void> {
    if (!n.readAt) await this.notifications.markRead(n.id);
    if (n.type === 'online_booking') {
      this.router.navigateByUrl('/appointments/inbox');
    } else if (n.type === 'message_failed') {
      this.router.navigateByUrl('/messages');
    }
  }

  icon(type: string): string {
    switch (type) {
      case 'online_booking':
        return 'globe-outline';
      case 'low_stock':
        return 'cube-outline';
      case 'message_failed':
        return 'alert-circle-outline';
      default:
        return 'information-circle-outline';
    }
  }
}
