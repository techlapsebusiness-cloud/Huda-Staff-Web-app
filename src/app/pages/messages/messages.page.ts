import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule, ToastController } from '@ionic/angular';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ListMeta, MessageLog, MessageTemplate, PERMISSIONS, Patient } from '../../core/models';
import {
  HudaAvatarComponent,
  HudaBadgeComponent,
  HudaEmptyStateComponent,
  HudaPageHeaderComponent,
  hudaStatusBadge,
} from '../../shared/ui';

@Component({
  selector: 'app-messages',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    HudaPageHeaderComponent,
    HudaEmptyStateComponent,
    HudaAvatarComponent,
    HudaBadgeComponent,
  ],
  templateUrl: './messages.page.html',
  styleUrls: ['./messages.page.scss'],
})
export class MessagesPage implements OnInit {
  tab: 'send' | 'log' = 'send';
  canSend = false;

  templates: MessageTemplate[] = [];
  selectedTemplateKey = '';
  patientResults: Patient[] = [];
  selectedPatient: Patient | null = null;
  variables: Record<string, string> = {};
  sending = false;

  logs: MessageLog[] = [];
  logMeta: ListMeta | null = null;
  logPage = 1;
  logStatus: '' | 'sent' | 'failed' = '';

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private toast: ToastController
  ) {}

  ngOnInit(): void {
    this.canSend = this.auth.hasPermission(PERMISSIONS.sendMessages);
    if (!this.canSend) this.tab = 'log';
    void this.loadTemplates();
    void this.loadLog(true);
  }

  get selectedTemplate(): MessageTemplate | null {
    return this.templates.find((t) => t.key === this.selectedTemplateKey) ?? null;
  }

  get preview(): string {
    const t = this.selectedTemplate;
    if (!t) return '';
    return t.body.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, name: string) =>
      this.variables[name]?.trim() ? this.variables[name] : `{{${name}}}`
    );
  }

  async loadTemplates(): Promise<void> {
    try {
      const res = await firstValueFrom(
        this.api.get<{ data: MessageTemplate[] }>('/messages/templates')
      );
      this.templates = res.data;
      if (!this.selectedTemplateKey && this.templates.length > 0) {
        this.selectTemplate(this.templates[0].key);
      }
    } catch {
      this.templates = [];
    }
  }

  selectTemplate(key: string): void {
    this.selectedTemplateKey = key;
    const t = this.selectedTemplate;
    const next: Record<string, string> = {};
    for (const v of t?.variables ?? []) next[v] = this.variables[v] ?? '';
    if (this.selectedPatient && 'patientName' in next && !next['patientName']) {
      next['patientName'] = this.selectedPatient.name;
    }
    this.variables = next;
  }

  async searchPatients(ev: CustomEvent): Promise<void> {
    const q = String((ev.detail as { value?: string }).value ?? '').trim();
    if (q.length < 2) {
      this.patientResults = [];
      return;
    }
    const res = await firstValueFrom(
      this.api.get<{ data: Patient[] }>('/patients', { q, limit: 8 })
    );
    this.patientResults = res.data;
  }

  pickPatient(p: Patient): void {
    this.selectedPatient = p;
    this.patientResults = [];
    if ('patientName' in this.variables && !this.variables['patientName']) {
      this.variables['patientName'] = p.name;
    }
  }

  canSubmit(): boolean {
    return Boolean(this.selectedPatient && this.selectedTemplate) && !this.sending;
  }

  async send(): Promise<void> {
    if (!this.canSubmit()) return;
    this.sending = true;
    try {
      const res = await firstValueFrom(
        this.api.post<{ data: { status?: string; error?: string } }>('/messages/send', {
          patientId: this.selectedPatient!.id,
          templateKey: this.selectedTemplateKey,
          variables: this.variables,
        })
      );
      const status = res.data?.status;
      const failed = status !== 'sent';
      const t = await this.toast.create({
        message:
          status === 'sent'
            ? `Message sent to ${this.selectedPatient!.name}.`
            : status === 'not_delivered'
              ? 'WhatsApp is not configured; the patient was not notified.'
              : res.data?.error || 'The message was not delivered.',
        duration: 3500,
        color: failed ? 'warning' : 'success',
      });
      await t.present();
      this.selectedPatient = null;
      this.variables = Object.fromEntries(
        Object.keys(this.variables).map((k) => [k, ''])
      );
      await this.loadLog(true);
      this.tab = 'log';
    } catch (e) {
      const err = e as HttpErrorResponse;
      const t = await this.toast.create({
        message: err.error?.error?.message ?? 'Sending failed. Check the delivery log.',
        duration: 3500,
        color: 'danger',
      });
      await t.present();
      await this.loadLog(true);
    } finally {
      this.sending = false;
    }
  }

  async loadLog(reset: boolean, event?: CustomEvent): Promise<void> {
    if (reset) {
      this.logPage = 1;
      this.logs = [];
    }
    try {
      const res = await firstValueFrom(
        this.api.get<{ data: MessageLog[]; meta: ListMeta }>('/messages', {
          status: this.logStatus,
          page: this.logPage,
          limit: 25,
        })
      );
      this.logs = reset ? res.data : [...this.logs, ...res.data];
      this.logMeta = res.meta;
    } catch {
      // Log list unavailable.
    } finally {
      (event?.target as HTMLIonInfiniteScrollElement | undefined)?.complete();
    }
  }

  loadMoreLog(event: CustomEvent): void {
    if (this.logMeta && this.logPage < this.logMeta.totalPages) {
      this.logPage += 1;
      void this.loadLog(false, event);
    } else {
      (event.target as HTMLIonInfiniteScrollElement).complete();
      (event.target as HTMLIonInfiniteScrollElement).disabled = true;
    }
  }

  badge(status: string) {
    return hudaStatusBadge(status);
  }

  statusColor(status: string): string {
    switch (status) {
      case 'sent':
      case 'delivered':
        return 'success';
      case 'failed':
        return 'danger';
      default:
        return 'medium';
    }
  }
}
