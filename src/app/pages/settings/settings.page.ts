import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { AuthService } from '../../core/auth.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, IonicModule],
  templateUrl: './settings.page.html',
})
export class SettingsPage {
  readonly appVersion = '1.0.0';
  readonly apiBaseUrl = environment.apiBaseUrl;

  constructor(public auth: AuthService, private router: Router) {}

  get clinic() {
    return this.auth.session()?.clinic ?? null;
  }

  get membership() {
    return this.auth.session()?.membership ?? null;
  }

  get user() {
    return this.auth.session()?.user ?? null;
  }

  async logout(): Promise<void> {
    await this.auth.logout();
    this.router.navigateByUrl('/login');
  }
}
