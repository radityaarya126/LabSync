export type UserRole = 'aslab' | 'asprak' | 'praktikan';

export type SessionStatus = 'belum_dibuka' | 'dibuka' | 'ditutup';

export type LeaveStatus = 'menunggu' | 'disetujui' | 'ditolak';

export type PunctualityStatus = 'tepat_waktu' | 'terlambat';

export type FineStatus = 'unpaid' | 'pending' | 'paid' | 'failed';

export type PaymentStatus = 'pending' | 'success' | 'failed';

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  identifier: string; // NIM untuk praktikan, Kode Asprak/Aslab untuk asisten
  role: UserRole;
  expoPushToken?: string;
  createdAt: number;
}

export interface LabLocation {
  id: string;
  name: string;
  courseName?: string;
  building: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  gracePeriodMinutes: number;
  fineAmount: number;
  asprakUids: string[];
  studentUids: string[];
  createdByUid: string;
  createdAt: number;
}

export interface LabClass {
  id: string;
  name: string; // mis. PPK A1
  courseName: string;
  labId?: string;
  labRoom: string;
  gracePeriodMinutes?: number;
  fineAmount?: number;
  assistantUid: string;
  assistantName: string;
  asprakUids?: string[];
  studentUids: string[];
  createdAt: number;
}

export interface PracticumSession {
  id: string;
  classId?: string;
  labId?: string;
  courseName: string;
  moduleTitle: string;
  className: string;
  scheduleDate: string;
  timeRange: string;
  room: string;
  latitude?: number;
  longitude?: number;
  radiusMeters?: number;
  gracePeriodMinutes?: number;
  fineAmount?: number;
  assistantUid: string;
  assistantName: string;
  status: SessionStatus;
  sessionCode?: string;
  openedAt?: string;
  openedAtMs?: number;
  closedAt?: string;
  createdAt: number;
}

export interface AttendanceRecord {
  id: string; // Format: `${sessionId}_${studentUid}`
  sessionId: string;
  studentUid: string;
  studentName: string;
  studentNim: string;
  className: string;
  recordedAt: string;
  note: string;
  punctualityStatus: PunctualityStatus;
  lateMinutes: number;
  latitude?: number;
  longitude?: number;
  distanceMeters?: number;
  createdAt: number;
}

export interface FineRecord {
  id: string; // Format: `${sessionId}_${studentUid}`
  sessionId: string;
  attendanceId: string;
  labId?: string;
  courseName: string;
  className: string;
  studentUid: string;
  studentName: string;
  studentNim: string;
  lateMinutes: number;
  amount: number;
  status: FineStatus;
  latestOrderId?: string;
  createdAt: number;
  updatedAt?: number;
  paidAt?: number;
}

export interface PaymentTransaction {
  orderId: string;
  fineId: string;
  studentUid: string;
  studentName: string;
  courseName: string;
  className: string;
  amount: number;
  status: PaymentStatus;
  midtransStatus?: string;
  paymentType?: string;
  snapToken?: string;
  redirectUrl?: string;
  createdAt: number;
  updatedAt?: number;
}

export interface AIClassification {
  category: string;
  confidence?: number;
  status: 'berhasil' | 'tidak_tersedia';
  errorMessage?: string;
}

export interface LeaveAttachment {
  url: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'file';
}

export interface LeaveRequest {
  id: string;
  sessionId: string;
  courseName: string;
  className: string;
  scheduleDate: string;
  studentUid: string;
  studentName: string;
  studentNim: string;
  reason: string;
  attachment?: LeaveAttachment;
  aiClassification: AIClassification;
  status: LeaveStatus;
  reviewedByUid?: string;
  reviewedByName?: string;
  decisionNote?: string;
  createdAt: number;
  reviewedAt?: string;
}
