import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { AuthService } from '../../core/auth.service';
import { environment } from '../../../environments/environment';
import { HudaPageHeaderComponent } from '../../shared/ui';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, IonicModule, HudaPageHeaderComponent],
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.scss'],
})
export class SettingsPage {
  readonly appVersion = environment.appVersion;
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
