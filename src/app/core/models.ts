/** DTO shapes mirrored from server/src (see docs/erp-specs/09-API-CONTRACTS-APPENDIX.md). */

export interface ApiError {
  code: string;
  message: string;
  reqId?: string;
}

export interface ListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface UserPublic {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  mustChangePassword: boolean;
}

export interface MembershipDto {
  id: string;
  clinicId: string;
  clinicSlug?: string;
  userId: string;
  username?: string;
  role: 'owner' | 'admin' | 'doctor' | 'staff' | 'billing';
  status: string;
  title: string;
  licenseNumber: string;
  effectivePermissions: Record<string, boolean>;
}

export interface ClinicDto {
  id: string;
  name: string;
  slug: string;
  address: string;
  phone: string;
  timezone: string;
  logoFileUrl: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  clinic: ClinicDto;
  user: UserPublic;
  membership: MembershipDto;
}

export interface Patient {
  id: string;
  name: string;
  phone: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  lastVisit: string;
  status: 'Active' | 'Inactive';
  address: string;
  medicalNotes: string;
  visitHistory: { date: string; summary: string }[];
  allergies: string[];
  chronicConditions: string[];
  bloodGroup: string;
}

export type AppointmentStatus =
  | 'scheduled'
  | 'confirmed'
  | 'checked-in'
  | 'in-progress'
  | 'completed'
  | 'cancelled'
  | 'no-show';

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorName: string;
  providerMembershipId?: string | null;
  appointmentType: 'consultation' | 'follow-up' | 'emergency' | 'teleconsult';
  date: string;
  startTime: string;
  endTime: string;
  tokenNumber: number;
  status: AppointmentStatus;
  paymentStatus: 'pending' | 'paid';
  reason: string;
  notes?: string;
  source?: 'staff' | 'online';
  qrToken?: string;
}

export interface QueueEntry {
  token: number;
  name: string;
  appointmentId: string;
}

export interface QueueSnapshot {
  workDate: string;
  queueScope: string;
  serving: QueueEntry | null;
  next: QueueEntry[];
  upcoming: QueueEntry[];
  waitingCount: number;
  avgWaitMinutes: number | null;
}

export interface BillLineItem {
  description: string;
  quantity: number;
  unitPricePaise: number;
  amountPaise: number;
  hsnSac?: string;
  lineKind?: 'consultation' | 'medicine';
}

export interface Bill {
  id: string;
  appointmentId: string | null;
  patientId: string | null;
  type?: 'consultation' | 'pharmacy';
  status: 'pending_review' | 'issued' | 'void';
  billingIncomplete: boolean;
  lineItems: BillLineItem[];
  subtotalPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  roundOffPaise: number;
  grandTotalPaise: number;
  patientName: string;
  patientPhone: string;
  doctorName: string;
  appointmentWorkDate: string;
  appointmentToken: number | null;
  billNumber: number | null;
  issuedAt: string | null;
  amountPaidPaise?: number;
  paymentStatus?: 'unpaid' | 'partial' | 'paid';
  pdf?: { fileUrl: string; filePath: string; generatedAt: string | null };
}

export interface PatientDocument {
  id: string;
  patientId: string;
  encounterId?: string | null;
  type: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  fileUrl: string;
  createdAt?: string;
}

export interface Payment {
  id: string;
  billId: string;
  amountPaise: number;
  method: 'cash' | 'upi' | 'card' | 'link';
  status: string;
  reference: string;
  paidDate: string;
  createdAt: string;
}

export interface DayCloseSummary {
  date: string;
  totalsByMethod: Record<string, number>;
  totalPaise: number;
  paymentCount: number;
  locked: boolean;
  lockedAt: string | null;
}

export interface MessageTemplate {
  id: string;
  key: string;
  channel: string;
  body: string;
  variables: string[];
  active: boolean;
}

export interface MessageLog {
  id: string;
  patientId?: string | null;
  channel: string;
  templateKey: string;
  to: string;
  renderedBody: string;
  provider: string;
  status: 'queued' | 'sent' | 'delivered' | 'failed';
  error?: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  readAt: string | null;
  createdAt: string;
}

/** Permission keys from server/src/authorization/permissions.js */
export const PERMISSIONS = {
  manageStaff: 'manageStaff',
  editMemberPermissions: 'editMemberPermissions',
  editClinicProfile: 'editClinicProfile',
  editBranding: 'editBranding',
  editBusinessHours: 'editBusinessHours',
  viewAllPatients: 'viewAllPatients',
  viewAllAppointments: 'viewAllAppointments',
  useClinical: 'useClinical',
  manageBilling: 'manageBilling',
  manageInventory: 'manageInventory',
  managePrescriptions: 'managePrescriptions',
  recordPayments: 'recordPayments',
  sendMessages: 'sendMessages',
} as const;
