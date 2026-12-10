import { Component, computed, effect } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './core/auth.service';
import { NotificationsService } from './core/notifications.service';
import { PERMISSIONS } from './core/models';
import { environment } from '../environments/environment';

interface MenuEntry {
  title: string;
  url: string;
  icon: string;
  permission?: string;
  badge?: boolean;
  group: 'primary' | 'ops' | 'account';
}

const ALL_PAGES: MenuEntry[] = [
  { title: 'Home', url: '/home', icon: 'home-outline', group: 'primary' },
  { title: 'Patients', url: '/patients', icon: 'people-outline', group: 'primary' },
  { title: 'Appointments', url: '/appointments', icon: 'calendar-outline', group: 'primary' },
  { title: 'Booking Inbox', url: '/appointments/inbox', icon: 'globe-outline', group: 'primary' },
  { title: 'Queue', url: '/queue', icon: 'list-outline', permission: PERMISSIONS.useClinical, group: 'ops' },
  { title: 'Billing', url: '/billing', icon: 'receipt-outline', permission: PERMISSIONS.manageBilling, group: 'ops' },
  { title: 'Payments', url: '/payments', icon: 'cash-outline', permission: PERMISSIONS.manageBilling, group: 'ops' },
  { title: 'Messages', url: '/messages', icon: 'chatbubbles-outline', group: 'primary' },
  { title: 'Notifications', url: '/notifications', icon: 'notifications-outline', badge: true, group: 'account' },
  { title: 'Settings', url: '/settings', icon: 'settings-outline', group: 'account' },
];

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent {
  readonly appVersion = environment.appVersion;
  readonly loggedIn = computed(() => this.auth.session() !== null);
  readonly clinicName = computed(() => this.auth.session()?.clinic.name ?? '');
  readonly memberName = computed(() => this.auth.session()?.user.name ?? '');
  readonly unread = this.notifications.unreadCount;

  readonly pages = computed(() =>
    ALL_PAGES.filter((p) => !p.permission || this.hasPermission(p.permission))
  );

  readonly primaryPages = computed(() => this.pages().filter((p) => p.group === 'primary'));
  readonly opsPages = computed(() => this.pages().filter((p) => p.group === 'ops'));
  readonly accountPages = computed(() => this.pages().filter((p) => p.group === 'account'));

  readonly initials = computed(() => {
    const name = this.memberName().trim();
    if (!name) return '?';
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  });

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
