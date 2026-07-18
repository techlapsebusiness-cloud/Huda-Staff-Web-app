import { Component, computed, effect } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './core/auth.service';
import { NotificationsService } from './core/notifications.service';
import { PERMISSIONS } from './core/models';

interface MenuEntry {
  title: string;
  url: string;
  icon: string;
  permission?: string;
  badge?: boolean;
}

const ALL_PAGES: MenuEntry[] = [
  { title: 'Home', url: '/home', icon: 'home-outline' },
  { title: 'Patients', url: '/patients', icon: 'people-outline' },
  { title: 'Appointments', url: '/appointments', icon: 'calendar-outline' },
  { title: 'Booking Inbox', url: '/appointments/inbox', icon: 'globe-outline' },
  { title: 'Queue', url: '/queue', icon: 'list-outline', permission: PERMISSIONS.useClinical },
  { title: 'Billing', url: '/billing', icon: 'receipt-outline', permission: PERMISSIONS.manageBilling },
  { title: 'Payments', url: '/payments', icon: 'cash-outline', permission: PERMISSIONS.manageBilling },
  { title: 'Messages', url: '/messages', icon: 'chatbubbles-outline' },
  { title: 'Notifications', url: '/notifications', icon: 'notifications-outline', badge: true },
  { title: 'Settings', url: '/settings', icon: 'settings-outline' },
];

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent {
  readonly loggedIn = computed(() => this.auth.session() !== null);
  readonly clinicName = computed(() => this.auth.session()?.clinic.name ?? '');
  readonly memberName = computed(() => this.auth.session()?.user.name ?? '');
  readonly unread = this.notifications.unreadCount;

  readonly pages = computed(() =>
    ALL_PAGES.filter((p) => !p.permission || this.hasPermission(p.permission))
  );

  constructor(
    private auth: AuthService,
    private notifications: NotificationsService,
    private router: Router
  ) {
    effect(() => {
      if (this.auth.session()) {
        this.notifications.startPolling();
      } else {
        this.notifications.stopPolling();
      }
    });
  }

  private hasPermission(key: string): boolean {
    const perms = this.auth.session()?.membership.effectivePermissions ?? {};
    return Boolean(perms[key]);
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
