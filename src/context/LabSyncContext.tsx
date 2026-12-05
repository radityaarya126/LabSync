import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

import { auth, isFirebaseConfigured } from '@/config/firebase';
import { classifyLeaveReason } from '@/services/aiService';
import {
  BulkLabDraftRow,
  BulkMemberDraftRow,
} from '@/services/bulkTemplateService';
import {
  createAttendanceRecord,
  createFineRecord,
  createLabClass,
  createLabLocation,
  createLeaveRequest,
  createPracticumSession,
  createUserProfile,
  deleteLabClass,
  deleteLabLocation,
  deletePracticumSession,
  fetchUserProfile,
  formatCurrentTime,
  reviewLeaveRequest,
  subscribeAspraks,
  subscribeAttendance,
  subscribeClasses,
  subscribeFines,
  subscribeLabs,
  subscribeLeaveRequests,
  subscribeSessions,
  subscribeStudents,
  subscribeTransactions,
  translateFirebaseError,
  updateLabClass,
  updateLabLocation,
  updatePracticumSession,
  updateUserPushToken,
} from '@/services/firestoreService';
import { calculateDistanceMeters } from '@/services/locationService';
import {
  registerForPushNotificationsAsync,
  sendExpoPushNotifications,
  triggerLocalNotification,
} from '@/services/notificationService';
import {
  createMidtransTransaction,
  verifyMidtransTransaction,
} from '@/services/paymentService';
import {
  AIClassification,
  AttendanceRecord,
  FineRecord,
  LabClass,
  LabLocation,
  LeaveAttachment,
  LeaveRequest,
  PaymentStatus,
  PaymentTransaction,
  PracticumSession,
  UserProfile,
  UserRole,
} from '@/types/labsync';

interface RegisterParams {
  email: string;
  password: string;
  name: string;
  identifier: string;
  role: UserRole;
}

interface ActionResult {
  ok: boolean;
  message: string;
}

interface SubmitAttendanceResult extends ActionResult {
  record?: AttendanceRecord;
  fine?: FineRecord;
}

interface SubmitLeaveResult extends ActionResult {
  aiClassification?: AIClassification;
}

interface StartPaymentResult extends ActionResult {
  orderId?: string;
  redirectUrl?: string;
}

interface VerifyPaymentResult extends ActionResult {
  paymentStatus?: PaymentStatus;
  qrisImageUrl?: string;
}

export interface NotificationStatus {
  granted: boolean;
  token?: string;
  message?: string;
}

interface LabSyncContextValue {
  isConfigured: boolean;
  authLoading: boolean;
  dataLoading: boolean;
  connectionError: string | null;
  clearConnectionError: () => void;
  notificationStatus: NotificationStatus;
  refreshPushRegistration: () => Promise<void>;
  currentUser: UserProfile | null;
  students: UserProfile[];
  aspraks: UserProfile[];
  labs: LabLocation[];
  classes: LabClass[];
  sessions: PracticumSession[];
  attendanceRecords: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  fines: FineRecord[];
  transactions: PaymentTransaction[];
  login: (email: string, password: string) => Promise<ActionResult>;
  register: (params: RegisterParams) => Promise<ActionResult>;
  logout: () => Promise<void>;
  addLab: (data: {
    name: string;
    courseName?: string;
    building: string;
    latitude: number;
    longitude: number;
    radiusMeters: number;
    gracePeriodMinutes: number;
    fineAmount: number;
  }) => Promise<ActionResult>;
  editLab: (
    labId: string,
    data: Partial<Omit<LabLocation, 'id' | 'createdAt'>>
  ) => Promise<ActionResult>;
  removeLab: (labId: string) => Promise<ActionResult>;
  bulkCreateLabs: (
    courseName: string,
    rows: BulkLabDraftRow[]
  ) => Promise<ActionResult>;
  bulkAssignMembersToLab: (
    labId: string,
    memberType: 'student' | 'asprak',
    rows: BulkMemberDraftRow[]
  ) => Promise<ActionResult>;
  moveMemberBetweenLabs: (
    memberType: 'student' | 'asprak',
    memberUid: string,
    fromLabId: string,
    toLabId: string
  ) => Promise<ActionResult>;
  addClass: (data: {
    name: string;
    courseName: string;
    labId?: string;
    labRoom: string;
    gracePeriodMinutes?: number;
    fineAmount?: number;
    asprakUids?: string[];
    studentUids: string[];
  }) => Promise<ActionResult>;
  editClass: (
    classId: string,
    data: Partial<Omit<LabClass, 'id' | 'createdAt'>>
  ) => Promise<ActionResult>;
  removeClass: (classId: string) => Promise<ActionResult>;
  addSession: (data: {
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
  }) => Promise<ActionResult>;
  editSession: (
    sessionId: string,
    data: Partial<Omit<PracticumSession, 'id' | 'createdAt'>>
  ) => Promise<ActionResult>;
  removeSession: (sessionId: string) => Promise<ActionResult>;
  openSession: (sessionId: string, sessionCode?: string) => Promise<ActionResult>;
  closeSession: (sessionId: string) => Promise<ActionResult>;
  submitAttendance: (
    sessionId: string,
    note: string,
    enteredCode?: string,
    deviceCoords?: { latitude: number; longitude: number } | null
  ) => Promise<SubmitAttendanceResult>;
  submitLeaveRequest: (
    sessionId: string,
    reason: string,
    attachment?: LeaveAttachment
  ) => Promise<SubmitLeaveResult>;
  decideLeaveRequest: (
    leaveId: string,
    status: 'disetujui' | 'ditolak',
    decisionNote?: string
  ) => Promise<ActionResult>;
  startFinePayment: (fineId: string) => Promise<StartPaymentResult>;
  verifyPaymentStatus: (orderId: string) => Promise<VerifyPaymentResult>;
  getSessionAttendance: (sessionId: string) => AttendanceRecord[];
  getStudentAttendance: (studentUid: string) => AttendanceRecord[];
  hasStudentCheckedIn: (
    sessionId: string,
    studentUid: string
  ) => AttendanceRecord | undefined;
}

const LabSyncContext = createContext<LabSyncContextValue | undefined>(undefined);

function normalizeProfile(profile: UserProfile | null): UserProfile | null {
  if (!profile) return null;
  const rawRole = profile.role as string;
  if (rawRole === 'asisten') {
    return { ...profile, role: 'asprak' };
  }
  return profile;
}

export function LabSyncProvider({ children }: { children: React.ReactNode }) {
  const [authLoading, setAuthLoading] = useState(
    Boolean(isFirebaseConfigured && auth)
  );
  const [loadedForUid, setLoadedForUid] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [notificationStatus, setNotificationStatus] =
    useState<NotificationStatus>({ granted: false });
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  const [students, setStudents] = useState<UserProfile[]>([]);
  const [aspraks, setAspraks] = useState<UserProfile[]>([]);
  const [labs, setLabs] = useState<LabLocation[]>([]);
  const [classes, setClasses] = useState<LabClass[]>([]);
  const [sessions, setSessions] = useState<PracticumSession[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<
    AttendanceRecord[]
  >([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [fines, setFines] = useState<FineRecord[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);

  // Ref untuk mendeteksi perubahan real-time Firestore & memicu Local Notification (gratis di Expo Go iOS)
  const prevSessionsRef = useRef<Map<string, PracticumSession> | null>(null);
  const prevLeavesRef = useRef<Map<string, LeaveRequest> | null>(null);
  const prevFinesRef = useRef<Map<string, FineRecord> | null>(null);

  const syncPushTokenForUser = async (user: UserProfile) => {
    const res = await registerForPushNotificationsAsync();
    if (res.ok) {
      setNotificationStatus({ granted: true, token: res.token });
      if (user.expoPushToken !== res.token) {
        try {
          await updateUserPushToken(user.uid, res.token);
        } catch {
          // Abaikan jika gagal menyimpan token ke profil
        }
      }
    } else {
      setNotificationStatus({ granted: false, message: res.message });
    }
  };

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      return;
    }

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setCurrentUser(null);
        setStudents([]);
        setAspraks([]);
        setLabs([]);
        setClasses([]);
        setSessions([]);
        setAttendanceRecords([]);
        setLeaveRequests([]);
        setFines([]);
        setTransactions([]);
        setAuthLoading(false);
        return;
      }

      try {
        const profile = normalizeProfile(
          await fetchUserProfile(firebaseUser.uid)
        );
        setCurrentUser(profile);
        if (profile) {
          void syncPushTokenForUser(profile);
        }
      } catch (error) {
        setConnectionError(translateFirebaseError(error));
        setCurrentUser(null);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  const dataLoading = Boolean(
    currentUser && isFirebaseConfigured && loadedForUid !== currentUser.uid
  );

  useEffect(() => {
    if (!currentUser || !isFirebaseConfigured) {
      return;
    }

    const isStaff =
      currentUser.role === 'aslab' || currentUser.role === 'asprak';

    const handleError = (msg: string) => {
      setConnectionError(msg);
      setLoadedForUid(currentUser.uid);
    };

    const unsubLabs = subscribeLabs((data) => {
      setLabs(data);
    }, handleError);

    const unsubClasses = subscribeClasses((data) => {
      setClasses(data);
    }, handleError);

    const unsubSessions = subscribeSessions((data) => {
      if (
        currentUser.role === 'praktikan' &&
        prevSessionsRef.current !== null
      ) {
        for (const s of data) {
          const prev = prevSessionsRef.current.get(s.id);
          if (prev && prev.status !== 'dibuka' && s.status === 'dibuka') {
            void triggerLocalNotification(
              'Sesi Praktikum Dibuka',
              `${s.courseName} (${s.className}) telah dibuka. Silakan lakukan presensi.`,
              { type: 'session_opened', sessionId: s.id }
            );
          } else if (
            prev &&
            (prev.scheduleDate !== s.scheduleDate ||
              prev.timeRange !== s.timeRange)
          ) {
            void triggerLocalNotification(
              'Perubahan Jadwal Praktikum',
              `Jadwal ${s.courseName} (${s.className}) diperbarui menjadi ${s.scheduleDate} ${s.timeRange}.`,
              { type: 'schedule_updated', sessionId: s.id }
            );
          }
        }
      }
      prevSessionsRef.current = new Map(data.map((s) => [s.id, s]));
      setSessions(data);
      setLoadedForUid(currentUser.uid);
    }, handleError);

    const unsubAttendance = subscribeAttendance(
      currentUser,
      (data) => setAttendanceRecords(data),
      handleError
    );

    const unsubLeaves = subscribeLeaveRequests(
      currentUser,
      (data) => {
        if (
          currentUser.role === 'praktikan' &&
          prevLeavesRef.current !== null
        ) {
          for (const req of data) {
            const prev = prevLeavesRef.current.get(req.id);
            if (
              prev &&
              prev.status === 'menunggu' &&
              (req.status === 'disetujui' || req.status === 'ditolak')
            ) {
              void triggerLocalNotification(
                'Keputusan Pengajuan Izin',
                `Izin Anda untuk ${req.courseName} (${req.className}) telah ${
                  req.status === 'disetujui'
                    ? 'disetujui (bebas denda)'
                    : 'ditolak'
                }.`,
                { type: 'leave_decision', leaveId: req.id }
              );
            }
          }
        }
        prevLeavesRef.current = new Map(data.map((l) => [l.id, l]));
        setLeaveRequests(data);
      },
      handleError
    );

    const unsubFines = subscribeFines(
      currentUser,
      (data) => {
        if (
          currentUser.role === 'praktikan' &&
          prevFinesRef.current !== null
        ) {
          for (const fine of data) {
            const prev = prevFinesRef.current.get(fine.id);
            if (!prev) {
              void triggerLocalNotification(
                'Tagihan Denda Keterlambatan',
                `Tagihan Rp ${fine.amount.toLocaleString('id-ID')} untuk ${
                  fine.courseName
                } telah dibuat.`,
                { type: 'fine_created', fineId: fine.id }
              );
            } else if (prev.status !== 'paid' && fine.status === 'paid') {
              void triggerLocalNotification(
                'Pembayaran Denda Berhasil',
                `Tagihan denda ${fine.courseName} sebesar Rp ${fine.amount.toLocaleString(
                  'id-ID'
                )} telah lunas.`,
                { type: 'payment_success', fineId: fine.id }
              );
            } else if (prev.status !== 'failed' && fine.status === 'failed') {
              void triggerLocalNotification(
                'Pembayaran Denda Gagal',
                `Pembayaran denda ${fine.courseName} gagal. Silakan coba bayar ulang.`,
                { type: 'payment_failed', fineId: fine.id }
              );
            }
          }
        }
        prevFinesRef.current = new Map(data.map((f) => [f.id, f]));
        setFines(data);
      },
      handleError
    );

    const unsubTransactions = subscribeTransactions(
      currentUser,
      (data) => setTransactions(data),
      handleError
    );

    const unsubStudents = isStaff
      ? subscribeStudents((data) => setStudents(data), handleError)
      : () => {};

    const unsubAspraks =
      currentUser.role === 'aslab'
        ? subscribeAspraks((data) => setAspraks(data), handleError)
        : () => {};

    return () => {
      unsubLabs();
      unsubClasses();
      unsubSessions();
      unsubAttendance();
      unsubLeaves();
      unsubFines();
      unsubTransactions();
      unsubStudents();
      unsubAspraks();
    };
  }, [currentUser]);

  const refreshPushRegistration = async () => {
    if (currentUser) {
      await syncPushTokenForUser(currentUser);
    }
  };

  const getTargetStudentTokens = (
    className: string,
    labId?: string
  ): string[] => {
    const linkedLab = labs.find((l) => l.id === labId);
    const matchedClasses = classes.filter(
      (c) => c.name.toLowerCase() === className.toLowerCase()
    );
    const enrolledUids = new Set([
      ...(linkedLab?.studentUids ?? []),
      ...matchedClasses.flatMap((c) => c.studentUids),
    ]);

    const targetStudents =
      enrolledUids.size > 0
        ? students.filter((s) => enrolledUids.has(s.uid))
        : students;

    return targetStudents
      .map((s) => s.expoPushToken)
      .filter((t): t is string => Boolean(t));
  };

  const login = async (
    email: string,
    password: string
  ): Promise<ActionResult> => {
    if (!isFirebaseConfigured || !auth) {
      return {
        ok: false,
        message: 'Konfigurasi Firebase belum diisi pada file .env.',
      };
    }

    try {
      const cred = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      const profile = normalizeProfile(await fetchUserProfile(cred.user.uid));
      if (!profile) {
        return {
          ok: false,
          message: 'Profil pengguna tidak ditemukan di Firestore.',
        };
      }
      setCurrentUser(profile);
      void syncPushTokenForUser(profile);
      return { ok: true, message: 'Login berhasil.' };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const register = async (params: RegisterParams): Promise<ActionResult> => {
    if (params.role === 'aslab') {
      return {
        ok: false,
        message: 'Pendaftaran akun Aslab tidak tersedia melalui aplikasi.',
      };
    }

    if (!isFirebaseConfigured || !auth) {
      return {
        ok: false,
        message: 'Konfigurasi Firebase belum diisi pada file .env.',
      };
    }

    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        params.email.trim(),
        params.password
      );
      const newProfile: UserProfile = {
        uid: cred.user.uid,
        email: params.email.trim().toLowerCase(),
        name: params.name.trim(),
        identifier: params.identifier.trim().toUpperCase(),
        role: params.role,
        createdAt: Date.now(),
      };
      await createUserProfile(newProfile);
      setCurrentUser(newProfile);
      void syncPushTokenForUser(newProfile);
      return { ok: true, message: 'Registrasi akun berhasil.' };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const logout = async (): Promise<void> => {
    if (!auth) return;
    await signOut(auth);
    setCurrentUser(null);
  };

  // --- Lab Locations & Distribution (Aslab Only) ---

  const addLab: LabSyncContextValue['addLab'] = async (data) => {
    if (!currentUser || currentUser.role !== 'aslab') {
      return {
        ok: false,
        message: 'Hanya Aslab yang dapat menambah laboratorium.',
      };
    }
    try {
      await createLabLocation({
        ...data,
        asprakUids: [],
        studentUids: [],
        createdByUid: currentUser.uid,
      });
      return { ok: true, message: 'Laboratorium berhasil ditambahkan.' };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const editLab: LabSyncContextValue['editLab'] = async (labId, data) => {
    if (!currentUser || currentUser.role !== 'aslab') {
      return {
        ok: false,
        message: 'Hanya Aslab yang dapat mengubah konfigurasi laboratorium.',
      };
    }
    try {
      await updateLabLocation(labId, data);
      return { ok: true, message: 'Laboratorium berhasil diperbarui.' };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const removeLab: LabSyncContextValue['removeLab'] = async (labId) => {
    if (!currentUser || currentUser.role !== 'aslab') {
      return {
        ok: false,
        message: 'Hanya Aslab yang dapat menghapus laboratorium.',
      };
    }
    try {
      await deleteLabLocation(labId);
      return { ok: true, message: 'Laboratorium berhasil dihapus.' };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const bulkCreateLabs: LabSyncContextValue['bulkCreateLabs'] = async (
    courseName,
    rows
  ) => {
    if (!currentUser || currentUser.role !== 'aslab') {
      return {
        ok: false,
        message: 'Hanya Aslab yang dapat melakukan bulk insert laboratorium.',
      };
    }
    const acceptedRows = rows.filter((r) => r.accepted);
    if (acceptedRows.length === 0) {
      return { ok: false, message: 'Tidak ada baris yang diterima (accept).' };
    }

    let createdCount = 0;
    try {
      for (const row of acceptedRows) {
        const lat = Number(row.latitude);
        const lng = Number(row.longitude);
        const radius = Number(row.radiusMeters) || 50;
        const grace = Number(row.gracePeriodMinutes) || 15;
        const fine = Number(row.fineAmount) || 10000;
        if (!row.name.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)) {
          continue;
        }
        await createLabLocation({
          name: row.name.trim(),
          courseName: courseName.trim() || 'Praktikum Umum',
          building: row.building.trim() || 'Gedung Fasilkom',
          latitude: lat,
          longitude: lng,
          radiusMeters: Math.max(5, Math.round(radius)),
          gracePeriodMinutes: Math.max(0, Math.round(grace)),
          fineAmount: Math.max(0, Math.round(fine)),
          asprakUids: [],
          studentUids: [],
          createdByUid: currentUser.uid,
        });
        createdCount += 1;
      }
      return {
        ok: createdCount > 0,
        message:
          createdCount > 0
            ? `${createdCount} laboratorium berhasil disimpan ke Firestore.`
            : 'Pastikan nama lab dan koordinat terisi valid.',
      };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const bulkAssignMembersToLab: LabSyncContextValue['bulkAssignMembersToLab'] =
    async (labId, memberType, rows) => {
      if (!currentUser || currentUser.role !== 'aslab') {
        return {
          ok: false,
          message: 'Hanya Aslab yang dapat mendistribusikan anggota lab.',
        };
      }
      const targetLab = labs.find((l) => l.id === labId);
      if (!targetLab) {
        return { ok: false, message: 'Laboratorium tujuan tidak ditemukan.' };
      }

      const acceptedRows = rows.filter((r) => r.accepted);
      if (acceptedRows.length === 0) {
        return {
          ok: false,
          message: 'Tidak ada baris yang diterima (accept).',
        };
      }

      const directory = memberType === 'student' ? students : aspraks;
      const existingUids = new Set(
        memberType === 'student'
          ? targetLab.studentUids ?? []
          : targetLab.asprakUids ?? []
      );

      let matchedCount = 0;
      for (const row of acceptedRows) {
        const idUpper = row.identifier.trim().toUpperCase();
        const emailLower = row.email.trim().toLowerCase();
        const found = directory.find(
          (u) =>
            (idUpper && u.identifier.toUpperCase() === idUpper) ||
            (emailLower && u.email.toLowerCase() === emailLower)
        );
        if (found) {
          existingUids.add(found.uid);
          matchedCount += 1;
        }
      }

      if (matchedCount === 0) {
        return {
          ok: false,
          message: `Tidak ditemukan akun ${
            memberType === 'student' ? 'Praktikan' : 'Asprak'
          } terdaftar yang cocok dengan NIM/Kode/Email pada daftar.`,
        };
      }

      try {
        await updateLabLocation(
          labId,
          memberType === 'student'
            ? { studentUids: Array.from(existingUids) }
            : { asprakUids: Array.from(existingUids) }
        );
        return {
          ok: true,
          message: `${matchedCount} ${
            memberType === 'student' ? 'praktikan' : 'asprak'
          } berhasil ditambahkan ke ${targetLab.name}.`,
        };
      } catch (error) {
        return { ok: false, message: translateFirebaseError(error) };
      }
    };

  const moveMemberBetweenLabs: LabSyncContextValue['moveMemberBetweenLabs'] =
    async (memberType, memberUid, fromLabId, toLabId) => {
      if (!currentUser || currentUser.role !== 'aslab') {
        return {
          ok: false,
          message: 'Hanya Aslab yang dapat memindahkan anggota laboratorium.',
        };
      }
      if (fromLabId === toLabId) {
        return {
          ok: false,
          message: 'Laboratorium asal dan tujuan tidak boleh sama.',
        };
      }
      const sourceLab = labs.find((l) => l.id === fromLabId);
      const targetLab = labs.find((l) => l.id === toLabId);
      if (!sourceLab || !targetLab) {
        return { ok: false, message: 'Laboratorium tidak ditemukan.' };
      }

      try {
        if (memberType === 'student') {
          const nextSource = (sourceLab.studentUids ?? []).filter(
            (id) => id !== memberUid
          );
          const nextTarget = Array.from(
            new Set([...(targetLab.studentUids ?? []), memberUid])
          );
          await updateLabLocation(fromLabId, { studentUids: nextSource });
          await updateLabLocation(toLabId, { studentUids: nextTarget });
        } else {
          const nextSource = (sourceLab.asprakUids ?? []).filter(
            (id) => id !== memberUid
          );
          const nextTarget = Array.from(
            new Set([...(targetLab.asprakUids ?? []), memberUid])
          );
          await updateLabLocation(fromLabId, { asprakUids: nextSource });
          await updateLabLocation(toLabId, { asprakUids: nextTarget });
        }
        return {
          ok: true,
          message: `Berhasil dipindahkan dari ${sourceLab.name} ke ${targetLab.name}.`,
        };
      } catch (error) {
        return { ok: false, message: translateFirebaseError(error) };
      }
    };

  // --- Classes CRUD (Aslab) ---

  const addClass: LabSyncContextValue['addClass'] = async (data) => {
    if (!currentUser || currentUser.role !== 'aslab') {
      return { ok: false, message: 'Hanya Aslab yang dapat menambah kelas.' };
    }
    try {
      await createLabClass({
        ...data,
        assistantUid: currentUser.uid,
        assistantName: currentUser.name,
      });
      return { ok: true, message: 'Kelas berhasil ditambahkan.' };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const editClass: LabSyncContextValue['editClass'] = async (classId, data) => {
    if (!currentUser || currentUser.role !== 'aslab') {
      return { ok: false, message: 'Hanya Aslab yang dapat mengubah kelas.' };
    }
    try {
      await updateLabClass(classId, data);
      return { ok: true, message: 'Data kelas berhasil diperbarui.' };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const removeClass: LabSyncContextValue['removeClass'] = async (classId) => {
    if (!currentUser || currentUser.role !== 'aslab') {
      return { ok: false, message: 'Hanya Aslab yang dapat menghapus kelas.' };
    }
    try {
      await deleteLabClass(classId);
      return { ok: true, message: 'Kelas berhasil dihapus.' };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  // --- Sessions CRUD (Aslab & Asprak) ---

  const addSession: LabSyncContextValue['addSession'] = async (data) => {
    if (
      !currentUser ||
      (currentUser.role !== 'aslab' && currentUser.role !== 'asprak')
    ) {
      return { ok: false, message: 'Hanya Aslab/Asprak yang dapat membuat sesi.' };
    }
    try {
      await createPracticumSession({
        ...data,
        assistantUid: currentUser.uid,
        assistantName: currentUser.name,
      });
      return { ok: true, message: 'Jadwal sesi berhasil ditambahkan.' };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const editSession: LabSyncContextValue['editSession'] = async (
    sessionId,
    data
  ) => {
    if (
      !currentUser ||
      (currentUser.role !== 'aslab' && currentUser.role !== 'asprak')
    ) {
      return { ok: false, message: 'Hanya Aslab/Asprak yang dapat mengubah sesi.' };
    }
    try {
      await updatePracticumSession(sessionId, data);

      const targetSession = sessions.find((s) => s.id === sessionId);
      const classLabel = data.className ?? targetSession?.className ?? '';
      const courseLabel =
        data.courseName ?? targetSession?.courseName ?? 'Praktikum';
      const tokens = getTargetStudentTokens(
        classLabel,
        data.labId ?? targetSession?.labId
      );
      if (tokens.length > 0) {
        void sendExpoPushNotifications(
          tokens,
          'Perubahan Jadwal Praktikum',
          `Jadwal ${courseLabel} (${classLabel}) telah diperbarui.`,
          { type: 'schedule_updated', sessionId }
        );
      }

      return { ok: true, message: 'Data sesi berhasil diperbarui.' };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const removeSession: LabSyncContextValue['removeSession'] = async (
    sessionId
  ) => {
    if (
      !currentUser ||
      (currentUser.role !== 'aslab' && currentUser.role !== 'asprak')
    ) {
      return { ok: false, message: 'Hanya Aslab/Asprak yang dapat menghapus sesi.' };
    }
    try {
      await deletePracticumSession(sessionId);
      return { ok: true, message: 'Sesi berhasil dihapus.' };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const openSession = async (
    sessionId: string,
    sessionCode?: string
  ): Promise<ActionResult> => {
    if (
      !currentUser ||
      (currentUser.role !== 'aslab' && currentUser.role !== 'asprak')
    ) {
      return { ok: false, message: 'Hanya Aslab/Asprak yang dapat membuka sesi.' };
    }
    try {
      const cleanedCode = sessionCode?.trim().toUpperCase() || 'LAB-01';
      await updatePracticumSession(sessionId, {
        status: 'dibuka',
        openedAt: formatCurrentTime(),
        openedAtMs: Date.now(),
        closedAt: '',
        sessionCode: cleanedCode,
      });

      const targetSession = sessions.find((s) => s.id === sessionId);
      if (targetSession) {
        const tokens = getTargetStudentTokens(
          targetSession.className,
          targetSession.labId
        );
        if (tokens.length > 0) {
          void sendExpoPushNotifications(
            tokens,
            'Sesi Praktikum Dibuka',
            `${targetSession.courseName} (${targetSession.className}) sudah dibuka. Silakan lakukan presensi di lokasi lab.`,
            { type: 'session_opened', sessionId }
          );
        }
      }

      return { ok: true, message: 'Sesi berhasil dibuka.' };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const closeSession = async (sessionId: string): Promise<ActionResult> => {
    if (
      !currentUser ||
      (currentUser.role !== 'aslab' && currentUser.role !== 'asprak')
    ) {
      return { ok: false, message: 'Hanya Aslab/Asprak yang dapat menutup sesi.' };
    }
    try {
      await updatePracticumSession(sessionId, {
        status: 'ditutup',
        closedAt: formatCurrentTime(),
      });
      return { ok: true, message: 'Sesi berhasil ditutup.' };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const hasStudentCheckedIn = (sessionId: string, studentUid: string) => {
    return attendanceRecords.find(
      (record) =>
        record.sessionId === sessionId && record.studentUid === studentUid
    );
  };

  const submitAttendance = async (
    sessionId: string,
    note: string,
    enteredCode?: string,
    deviceCoords?: { latitude: number; longitude: number } | null
  ): Promise<SubmitAttendanceResult> => {
    if (!currentUser || currentUser.role !== 'praktikan') {
      return {
        ok: false,
        message:
          'Hanya pengguna dengan peran Praktikan yang dapat melakukan presensi.',
      };
    }

    const targetSession = sessions.find((s) => s.id === sessionId);
    if (!targetSession) {
      return { ok: false, message: 'Sesi praktikum tidak ditemukan.' };
    }

    if (targetSession.status === 'belum_dibuka') {
      return { ok: false, message: 'Sesi belum dibuka oleh asisten.' };
    }

    if (targetSession.status === 'ditutup') {
      return {
        ok: false,
        message: 'Sesi sudah ditutup. Presensi tidak lagi diterima.',
      };
    }

    const existing = hasStudentCheckedIn(sessionId, currentUser.uid);
    if (existing) {
      return {
        ok: false,
        message: `Anda sudah melakukan presensi pada sesi ini pukul ${existing.recordedAt}.`,
      };
    }

    // Validasi lokasi perangkat terhadap koordinat & radius laboratorium
    const linkedLab = labs.find((l) => l.id === targetSession.labId);
    const labLat = targetSession.latitude ?? linkedLab?.latitude;
    const labLng = targetSession.longitude ?? linkedLab?.longitude;
    const allowedRadius =
      targetSession.radiusMeters ?? linkedLab?.radiusMeters ?? 50;

    let distanceMeters: number | undefined;

    if (typeof labLat === 'number' && typeof labLng === 'number') {
      if (!deviceCoords) {
        return {
          ok: false,
          message:
            'Lokasi perangkat belum diperoleh. Pastikan izin lokasi & GPS aktif sebelum melakukan presensi.',
        };
      }

      distanceMeters = calculateDistanceMeters(
        deviceCoords.latitude,
        deviceCoords.longitude,
        labLat,
        labLng
      );

      if (distanceMeters > allowedRadius) {
        return {
          ok: false,
          message: `Presensi ditolak: jarak Anda ${distanceMeters} m dari lokasi lab (batas maksimal ${allowedRadius} m).`,
        };
      }
    }

    if (
      targetSession.sessionCode &&
      enteredCode !== undefined &&
      enteredCode.trim().length > 0 &&
      enteredCode.trim().toUpperCase() !==
        targetSession.sessionCode.toUpperCase()
    ) {
      return {
        ok: false,
        message: `Kode sesi tidak sesuai. Kode aktif adalah "${targetSession.sessionCode}".`,
      };
    }

    // Perhitungan keterlambatan dengan grace period
    const nowMs = Date.now();
    const startMs = targetSession.openedAtMs ?? nowMs;
    const gracePeriodMinutes =
      targetSession.gracePeriodMinutes ?? linkedLab?.gracePeriodMinutes ?? 15;
    const deadlineMs = startMs + gracePeriodMinutes * 60_000;
    const isLate = nowMs > deadlineMs;
    const lateMinutes = isLate
      ? Math.max(1, Math.ceil((nowMs - deadlineMs) / 60_000))
      : 0;
    const fineAmount =
      targetSession.fineAmount ?? linkedLab?.fineAmount ?? 10000;

    // Cek apakah praktikan memiliki izin disetujui pada sesi ini
    const hasApprovedLeave = leaveRequests.some(
      (req) =>
        req.sessionId === sessionId &&
        req.studentUid === currentUser.uid &&
        req.status === 'disetujui'
    );

    try {
      const record = await createAttendanceRecord({
        sessionId,
        studentUid: currentUser.uid,
        studentName: currentUser.name,
        studentNim: currentUser.identifier,
        className: targetSession.className,
        recordedAt: formatCurrentTime(),
        note: note.trim() || 'Hadir praktikum',
        punctualityStatus: isLate ? 'terlambat' : 'tepat_waktu',
        lateMinutes,
        latitude: deviceCoords?.latitude,
        longitude: deviceCoords?.longitude,
        distanceMeters,
      });

      let createdFine: FineRecord | undefined;
      let fineWarning = '';

      if (isLate && !hasApprovedLeave && fineAmount > 0) {
        try {
          createdFine = await createFineRecord({
            sessionId,
            attendanceId: record.id,
            labId: targetSession.labId,
            courseName: targetSession.courseName,
            className: targetSession.className,
            studentUid: currentUser.uid,
            studentName: currentUser.name,
            studentNim: currentUser.identifier,
            lateMinutes,
            amount: fineAmount,
            status: 'unpaid',
          });

          if (currentUser.expoPushToken) {
            void sendExpoPushNotifications(
              [currentUser.expoPushToken],
              'Tagihan Denda Keterlambatan',
              `Anda terlambat ${lateMinutes} menit pada ${targetSession.courseName}. Tagihan denda Rp ${fineAmount.toLocaleString('id-ID')} telah dibuat.`,
              { type: 'fine_created', fineId: createdFine.id }
            );
          }
        } catch (fineError) {
          fineWarning = ` (Tagihan denda gagal dicatat: ${translateFirebaseError(
            fineError
          )})`;
        }
      }

      const lateSuffix = isLate
        ? ` Status: Terlambat ${lateMinutes} menit${
            createdFine
              ? ` (Denda Rp ${createdFine.amount.toLocaleString('id-ID')})`
              : fineWarning
          }.`
        : ' Status: Tepat Waktu.';

      return {
        ok: true,
        message: `Presensi berhasil disimpan pada ${record.recordedAt}.${lateSuffix}`,
        record,
        fine: createdFine,
      };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const submitLeaveRequest = async (
    sessionId: string,
    reason: string,
    attachment?: LeaveAttachment
  ): Promise<SubmitLeaveResult> => {
    if (!currentUser || currentUser.role !== 'praktikan') {
      return {
        ok: false,
        message: 'Hanya praktikan yang dapat mengajukan izin.',
      };
    }

    const trimmedReason = reason.trim();
    if (trimmedReason.length < 5) {
      return {
        ok: false,
        message: 'Alasan izin minimal 5 karakter.',
      };
    }

    const targetSession = sessions.find((s) => s.id === sessionId);
    if (!targetSession) {
      return { ok: false, message: 'Sesi praktikum tidak ditemukan.' };
    }

    const aiClassification = await classifyLeaveReason(trimmedReason);

    try {
      await createLeaveRequest({
        sessionId,
        courseName: targetSession.courseName,
        className: targetSession.className,
        scheduleDate: `${targetSession.scheduleDate} (${targetSession.timeRange})`,
        studentUid: currentUser.uid,
        studentName: currentUser.name,
        studentNim: currentUser.identifier,
        reason: trimmedReason,
        attachment,
        aiClassification,
      });

      const infoSuffix =
        aiClassification.status === 'berhasil'
          ? `Klasifikasi AI: ${aiClassification.category}.`
          : aiClassification.errorMessage || 'Layanan AI tidak merespons.';

      return {
        ok: true,
        message: `Pengajuan izin berhasil dikirim untuk diperiksa asisten. ${infoSuffix}`,
        aiClassification,
      };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const decideLeaveRequest = async (
    leaveId: string,
    status: 'disetujui' | 'ditolak',
    decisionNote?: string
  ): Promise<ActionResult> => {
    if (
      !currentUser ||
      (currentUser.role !== 'aslab' && currentUser.role !== 'asprak')
    ) {
      return {
        ok: false,
        message: 'Hanya Asprak/Aslab yang dapat memeriksa pengajuan izin.',
      };
    }

    try {
      await reviewLeaveRequest(leaveId, status, currentUser, decisionNote);

      const leave = leaveRequests.find((item) => item.id === leaveId);
      if (leave) {
        const studentProfile =
          students.find((s) => s.uid === leave.studentUid) ??
          (await fetchUserProfile(leave.studentUid));
        if (studentProfile?.expoPushToken) {
          void sendExpoPushNotifications(
            [studentProfile.expoPushToken],
            'Keputusan Pengajuan Izin',
            `Pengajuan izin Anda untuk ${leave.courseName} (${leave.className}) telah ${
              status === 'disetujui'
                ? 'disetujui (Excused Absence & bebas denda)'
                : 'ditolak'
            }.`,
            { type: 'leave_decision', leaveId, status }
          );
        }
      }

      return {
        ok: true,
        message:
          status === 'disetujui'
            ? 'Pengajuan izin telah disetujui (Excused Absence).'
            : 'Pengajuan izin telah ditolak.',
      };
    } catch (error) {
      return { ok: false, message: translateFirebaseError(error) };
    }
  };

  const startFinePayment = async (
    fineId: string
  ): Promise<StartPaymentResult> => {
    if (!currentUser) {
      return { ok: false, message: 'Pengguna belum login.' };
    }
    const fine = fines.find((f) => f.id === fineId);
    if (!fine) {
      return { ok: false, message: 'Tagihan denda tidak ditemukan.' };
    }
    if (fine.status === 'paid') {
      return { ok: false, message: 'Tagihan denda ini sudah lunas.' };
    }

    const res = await createMidtransTransaction({
      fineId: fine.id,
      studentUid: currentUser.uid,
      studentName: currentUser.name,
      studentEmail: currentUser.email,
      amount: fine.amount,
      courseName: fine.courseName,
      className: fine.className,
    });

    if (!res.ok || !res.redirectUrl || !res.orderId) {
      return {
        ok: false,
        message: res.message || 'Gagal membuat transaksi Midtrans.',
      };
    }

    return {
      ok: true,
      orderId: res.orderId,
      redirectUrl: res.redirectUrl,
      message: 'Transaksi Midtrans Sandbox siap dilanjutkan.',
    };
  };

  const verifyPaymentStatus = async (
    orderId: string
  ): Promise<VerifyPaymentResult> => {
    const res = await verifyMidtransTransaction(orderId);
    if (!res.ok) {
      return {
        ok: false,
        message: res.message || 'Pembayaran masih diproses atau belum selesai.',
      };
    }
    return {
      ok: true,
      paymentStatus: res.paymentStatus,
      qrisImageUrl: res.qrisImageUrl,
      message:
        res.paymentStatus === 'success'
          ? 'Pembayaran denda berhasil diverifikasi!'
          : res.paymentStatus === 'failed'
          ? 'Pembayaran gagal atau kedaluwarsa.'
          : 'Pembayaran masih berstatus pending.',
    };
  };

  const getSessionAttendance = (sessionId: string) =>
    attendanceRecords.filter((record) => record.sessionId === sessionId);

  const getStudentAttendance = (studentUid: string) =>
    attendanceRecords.filter((record) => record.studentUid === studentUid);

  return (
    <LabSyncContext.Provider
      value={{
        isConfigured: isFirebaseConfigured,
        authLoading,
        dataLoading,
        connectionError,
        clearConnectionError: () => setConnectionError(null),
        notificationStatus,
        refreshPushRegistration,
        currentUser,
        students,
        aspraks,
        labs,
        classes,
        sessions,
        attendanceRecords,
        leaveRequests,
        fines,
        transactions,
        login,
        register,
        logout,
        addLab,
        editLab,
        removeLab,
        bulkCreateLabs,
        bulkAssignMembersToLab,
        moveMemberBetweenLabs,
        addClass,
        editClass,
        removeClass,
        addSession,
        editSession,
        removeSession,
        openSession,
        closeSession,
        submitAttendance,
        submitLeaveRequest,
        decideLeaveRequest,
        startFinePayment,
        verifyPaymentStatus,
        getSessionAttendance,
        getStudentAttendance,
        hasStudentCheckedIn,
      }}>
      {children}
    </LabSyncContext.Provider>
  );
}

export function useLabSync() {
  const ctx = useContext(LabSyncContext);
  if (!ctx) {
    throw new Error('useLabSync must be used inside LabSyncProvider');
  }
  return ctx;
}
