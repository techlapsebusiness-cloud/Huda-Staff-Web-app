import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonicModule, ToastController } from '@ionic/angular';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../core/auth.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
})
export class LoginPage {
  readonly appVersion = environment.appVersion;
  email = '';
  password = '';
  loading = false;

  constructor(
    private auth: AuthService,
    private router: Router,
    private toast: ToastController
  ) {}

  async submit(): Promise<void> {
    if (this.loading) return;
    this.loading = true;
    try {
      await this.auth.login({
        email: this.email.trim(),
        password: this.password,
      });
      this.router.navigateByUrl('/home');
    } catch (e) {
      const err = e as HttpErrorResponse;
      const message =
        err.status === 423
          ? 'Account locked after too many attempts. Try again later.'
          : err.error?.error?.message ?? 'Login failed. Check your credentials.';
      const t = await this.toast.create({ message, duration: 3500, color: 'danger' });
      await t.present();
    } finally {
      this.loading = false;
    }
  }
}
