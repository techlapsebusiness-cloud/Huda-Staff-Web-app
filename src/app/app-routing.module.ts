import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';
import { authGuard, permissionGuard } from './core/guards';
import { PERMISSIONS } from './core/models';

const routes: Routes = [
  { path: '', redirectTo: 'home', pathMatch: 'full' },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'home',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/home/home.page').then((m) => m.HomePage),
  },
  {
    path: 'patients',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/patients/patients.page').then((m) => m.PatientsPage),
  },
  {
    path: 'patients/:patientId',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/patients/patient-detail.page').then((m) => m.PatientDetailPage),
  },
  {
    path: 'appointments',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/appointments/appointments.page').then((m) => m.AppointmentsPage),
  },
  {
    path: 'appointments/inbox',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/appointments/booking-inbox.page').then((m) => m.BookingInboxPage),
  },
  {
    path: 'queue',
    canActivate: [authGuard, permissionGuard(PERMISSIONS.useClinical)],
    loadComponent: () => import('./pages/queue/queue.page').then((m) => m.QueuePage),
  },
  {
    path: 'billing',
    canActivate: [authGuard, permissionGuard(PERMISSIONS.manageBilling)],
    loadComponent: () => import('./pages/billing/billing.page').then((m) => m.BillingPage),
  },
  {
    path: 'billing/:billId',
    canActivate: [authGuard, permissionGuard(PERMISSIONS.manageBilling)],
    loadComponent: () =>
      import('./pages/billing/bill-detail.page').then((m) => m.BillDetailPage),
  },
  {
    path: 'payments',
    canActivate: [authGuard, permissionGuard(PERMISSIONS.manageBilling)],
    loadComponent: () =>
      import('./pages/payments/day-close.page').then((m) => m.DayClosePage),
  },
  {
    path: 'messages',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/messages/messages.page').then((m) => m.MessagesPage),
  },
  {
    path: 'notifications',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/notifications/notifications.page').then((m) => m.NotificationsPage),
  },
  {
    path: 'settings',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/settings/settings.page').then((m) => m.SettingsPage),
  },
  { path: '**', redirectTo: 'home' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })],
  exports: [RouterModule],
})
export class AppRoutingModule {}
