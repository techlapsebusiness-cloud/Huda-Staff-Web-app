import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { ClinicDto, LoginResponse, MembershipDto, UserPublic } from './models';

const ACCESS_KEY = 'staff_panel_access';
const REFRESH_KEY = 'staff_panel_refresh';
const SESSION_KEY = 'staff_panel_session';

interface StoredSession {
  clinic: ClinicDto;
  user: UserPublic;
  membership: MembershipDto;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly session = signal<StoredSession | null>(readSession());

  private refreshInFlight: Promise<boolean> | null = null;

  constructor(private http: HttpClient) {}

  get accessToken(): string | null {
    return localStorage.getItem(ACCESS_KEY);
  }

  get clinicSlug(): string | null {
    return this.session()?.membership.clinicSlug ?? this.session()?.clinic.slug ?? null;
  }

  get isLoggedIn(): boolean {
    return Boolean(this.accessToken && this.session());
  }

  hasPermission(key: string): boolean {
    const perms = this.session()?.membership.effectivePermissions ?? {};
    return Boolean(perms[key]);
  }

  async login(payload: { email?: string; clinicSlug?: string; username?: string; password: string }): Promise<void> {
    const res = await firstValueFrom(
      this.http.post<{ data: LoginResponse }>(`${environment.apiBaseUrl}/auth/login`, payload)
    );
    const d = res.data;
    localStorage.setItem(ACCESS_KEY, d.accessToken);
    localStorage.setItem(REFRESH_KEY, d.refreshToken);
    const session: StoredSession = { clinic: d.clinic, user: d.user, membership: d.membership };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    this.session.set(session);
  }

  /** Single-flight refresh; resolves true when a new access token was obtained. */
  refresh(): Promise<boolean> {
    if (!this.refreshInFlight) {
      this.refreshInFlight = this.doRefresh().finally(() => {
        this.refreshInFlight = null;
      });
    }
    return this.refreshInFlight;
  }

  private async doRefresh(): Promise<boolean> {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    if (!refreshToken) return false;
    try {
      const res = await firstValueFrom(
        this.http.post<{ data: { accessToken: string; refreshToken: string } }>(
          `${environment.apiBaseUrl}/auth/refresh`,
          { refreshToken }
        )
      );
      localStorage.setItem(ACCESS_KEY, res.data.accessToken);
      localStorage.setItem(REFRESH_KEY, res.data.refreshToken);
      return true;
    } catch {
      this.clearLocal();
      return false;
    }
  }

  async logout(): Promise<void> {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    if (refreshToken) {
      try {
        await firstValueFrom(
          this.http.post(`${environment.apiBaseUrl}/auth/logout`, { refreshToken })
        );
      } catch {
        // Local cleanup still applies.
      }
    }
    this.clearLocal();
  }

  clearLocal(): void {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(SESSION_KEY);
    this.session.set(null);
  }
}

function readSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}
