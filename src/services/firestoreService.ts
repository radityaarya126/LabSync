import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  Unsubscribe,
  updateDoc,
  where,
} from 'firebase/firestore';

import { db } from '@/config/firebase';
import {
  AttendanceRecord,
  FineRecord,
  LabClass,
  LabLocation,
  LeaveRequest,
  LeaveStatus,
  PaymentTransaction,
  PracticumSession,
  UserProfile,
} from '@/types/labsync';

export function formatCurrentTime(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} WIB`;
}

export function translateFirebaseError(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = String((error as { code: string }).code);
    switch (code) {
      case 'auth/invalid-email':
        return 'Format email tidak valid.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'Email atau kata sandi salah.';
      case 'auth/email-already-in-use':
        return 'Email sudah terdaftar. Silakan login atau gunakan email lain.';
      case 'auth/weak-password':
        return 'Kata sandi terlalu lemah (minimal 6 karakter).';
      case 'auth/network-request-failed':
        return 'Koneksi internet bermasalah. Periksa jaringan Anda.';
      case 'permission-denied':
        return 'Akses ditolak. Periksa hak akses peran atau Firebase Security Rules.';
      case 'unavailable':
        return 'Layanan Firestore sedang tidak dapat dijangkau.';
      default:
        return `Terjadi kesalahan (${code}).`;
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Terjadi kesalahan yang tidak diketahui.';
}

function ensureDb() {
  if (!db) {
    throw new Error('Firebase Firestore belum dikonfigurasi.');
  }
  return db;
}

function stripUndefined<T extends object>(obj: T): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj as Record<string, unknown>).filter(
      ([, value]) => value !== undefined
    )
  );
}

// --- User Profile ---

export async function createUserProfile(profile: UserProfile): Promise<void> {
  const firestore = ensureDb();
  await setDoc(doc(firestore, 'users', profile.uid), profile);
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const firestore = ensureDb();
  const snap = await getDoc(doc(firestore, 'users', uid));
  if (!snap.exists()) return null;
  return snap.data() as UserProfile;
}

export async function updateUserPushToken(
  uid: string,
  expoPushToken: string
): Promise<void> {
  const firestore = ensureDb();
  await updateDoc(doc(firestore, 'users', uid), { expoPushToken });
}

export function subscribeStudents(
  onData: (students: UserProfile[]) => void,
  onError: (err: string) => void
): Unsubscribe {
  const firestore = ensureDb();
  const q = query(collection(firestore, 'users'), where('role', '==', 'praktikan'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as UserProfile);
      items.sort((a, b) => a.name.localeCompare(b.name));
      onData(items);
    },
    (error) => onError(translateFirebaseError(error))
  );
}

export function subscribeAspraks(
  onData: (aspraks: UserProfile[]) => void,
  onError: (err: string) => void
): Unsubscribe {
  const firestore = ensureDb();
  const q = query(
    collection(firestore, 'users'),
    where('role', 'in', ['asprak', 'asisten'])
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as UserProfile);
      items.sort((a, b) => a.name.localeCompare(b.name));
      onData(items);
    },
    (error) => onError(translateFirebaseError(error))
  );
}

// --- Classes CRUD ---

export function subscribeClasses(
  onData: (classes: LabClass[]) => void,
  onError: (err: string) => void
): Unsubscribe {
  const firestore = ensureDb();
  const q = query(collection(firestore, 'classes'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<LabClass, 'id'>),
        id: d.id,
      }));
      onData(items);
    },
    (error) => onError(translateFirebaseError(error))
  );
}

export async function createLabClass(
  data: Omit<LabClass, 'id' | 'createdAt'>
): Promise<string> {
  const firestore = ensureDb();
  const docRef = await addDoc(collection(firestore, 'classes'), {
    ...data,
    createdAt: Date.now(),
  });
  return docRef.id;
}

export async function updateLabClass(
  classId: string,
  data: Partial<Omit<LabClass, 'id' | 'createdAt'>>
): Promise<void> {
  const firestore = ensureDb();
  await updateDoc(doc(firestore, 'classes', classId), data);
}

export async function deleteLabClass(classId: string): Promise<void> {
  const firestore = ensureDb();
  await deleteDoc(doc(firestore, 'classes', classId));
}

// --- Lab Locations CRUD ---

export function subscribeLabs(
  onData: (labs: LabLocation[]) => void,
  onError: (err: string) => void
): Unsubscribe {
  const firestore = ensureDb();
  const q = query(collection(firestore, 'labs'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<LabLocation, 'id'>),
        id: d.id,
      }));
      onData(items);
    },
    (error) => onError(translateFirebaseError(error))
  );
}

export async function createLabLocation(
  data: Omit<LabLocation, 'id' | 'createdAt'>
): Promise<string> {
  const firestore = ensureDb();
  const docRef = await addDoc(
    collection(firestore, 'labs'),
    stripUndefined({
      ...data,
      createdAt: Date.now(),
    })
  );
  return docRef.id;
}

export async function updateLabLocation(
  labId: string,
  data: Partial<Omit<LabLocation, 'id' | 'createdAt'>>
): Promise<void> {
  const firestore = ensureDb();
  await updateDoc(doc(firestore, 'labs', labId), stripUndefined(data));
}

export async function deleteLabLocation(labId: string): Promise<void> {
  const firestore = ensureDb();
  await deleteDoc(doc(firestore, 'labs', labId));
}

// --- Sessions CRUD ---

export function subscribeSessions(
  onData: (sessions: PracticumSession[]) => void,
  onError: (err: string) => void
): Unsubscribe {
  const firestore = ensureDb();
  const q = query(collection(firestore, 'sessions'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<PracticumSession, 'id'>),
        id: d.id,
      }));
      onData(items);
    },
    (error) => onError(translateFirebaseError(error))
  );
}

export async function createPracticumSession(
  data: Omit<PracticumSession, 'id' | 'createdAt' | 'status'>
): Promise<string> {
  const firestore = ensureDb();
  const docRef = await addDoc(
    collection(firestore, 'sessions'),
    stripUndefined({
      ...data,
      status: 'belum_dibuka',
      createdAt: Date.now(),
    })
  );
  return docRef.id;
}

export async function updatePracticumSession(
  sessionId: string,
  data: Partial<Omit<PracticumSession, 'id' | 'createdAt'>>
): Promise<void> {
  const firestore = ensureDb();
  await updateDoc(doc(firestore, 'sessions', sessionId), stripUndefined(data));
}

export async function deletePracticumSession(sessionId: string): Promise<void> {
  const firestore = ensureDb();
  await deleteDoc(doc(firestore, 'sessions', sessionId));
}

// --- Attendance ---

export function subscribeAttendance(
  user: UserProfile,
  onData: (records: AttendanceRecord[]) => void,
  onError: (err: string) => void
): Unsubscribe {
  const firestore = ensureDb();
  const baseCol = collection(firestore, 'attendance');
  const q =
    user.role === 'aslab' || user.role === 'asprak'
      ? query(baseCol, orderBy('createdAt', 'desc'))
      : query(baseCol, where('studentUid', '==', user.uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<AttendanceRecord, 'id'>),
        id: d.id,
      }));
      items.sort((a, b) => b.createdAt - a.createdAt);
      onData(items);
    },
    (error) => onError(translateFirebaseError(error))
  );
}

export async function createAttendanceRecord(
  record: Omit<AttendanceRecord, 'id' | 'createdAt'>
): Promise<AttendanceRecord> {
  const firestore = ensureDb();
  const deterministicId = `${record.sessionId}_${record.studentUid}`;
  const docRef = doc(firestore, 'attendance', deterministicId);

  const existing = await getDoc(docRef);
  if (existing.exists()) {
    const existingData = existing.data() as AttendanceRecord;
    throw new Error(
      `Anda sudah melakukan presensi pada sesi ini pukul ${existingData.recordedAt}.`
    );
  }

  const payload: AttendanceRecord = {
    ...record,
    id: deterministicId,
    createdAt: Date.now(),
  };

  await setDoc(docRef, stripUndefined(payload));
  return payload;
}

// --- Leave Requests ---

export function subscribeLeaveRequests(
  user: UserProfile,
  onData: (requests: LeaveRequest[]) => void,
  onError: (err: string) => void
): Unsubscribe {
  const firestore = ensureDb();
  const baseCol = collection(firestore, 'leaveRequests');
  const q =
    user.role === 'aslab' || user.role === 'asprak'
      ? query(baseCol, orderBy('createdAt', 'desc'))
      : query(baseCol, where('studentUid', '==', user.uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<LeaveRequest, 'id'>),
        id: d.id,
      }));
      items.sort((a, b) => b.createdAt - a.createdAt);
      onData(items);
    },
    (error) => onError(translateFirebaseError(error))
  );
}

export async function createLeaveRequest(
  data: Omit<LeaveRequest, 'id' | 'createdAt' | 'status'>
): Promise<string> {
  const firestore = ensureDb();
  const docRef = await addDoc(
    collection(firestore, 'leaveRequests'),
    stripUndefined({
      ...data,
      status: 'menunggu' as LeaveStatus,
      createdAt: Date.now(),
    })
  );
  return docRef.id;
}

export async function reviewLeaveRequest(
  leaveId: string,
  status: 'disetujui' | 'ditolak',
  reviewer: UserProfile,
  decisionNote?: string
): Promise<void> {
  const firestore = ensureDb();
  await updateDoc(doc(firestore, 'leaveRequests', leaveId), {
    status,
    reviewedByUid: reviewer.uid,
    reviewedByName: reviewer.name,
    decisionNote: decisionNote?.trim() || (status === 'disetujui' ? 'Izin disetujui asisten' : 'Izin ditolak asisten'),
    reviewedAt: formatCurrentTime(),
  });
}

// --- Fines & Transactions ---

export function subscribeFines(
  user: UserProfile,
  onData: (fines: FineRecord[]) => void,
  onError: (err: string) => void
): Unsubscribe {
  const firestore = ensureDb();
  const baseCol = collection(firestore, 'fines');
  const q =
    user.role === 'aslab' || user.role === 'asprak'
      ? query(baseCol, orderBy('createdAt', 'desc'))
      : query(baseCol, where('studentUid', '==', user.uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<FineRecord, 'id'>),
        id: d.id,
      }));
      items.sort((a, b) => b.createdAt - a.createdAt);
      onData(items);
    },
    (error) => onError(translateFirebaseError(error))
  );
}

export async function createFineRecord(
  fine: Omit<FineRecord, 'id' | 'createdAt'>
): Promise<FineRecord> {
  const firestore = ensureDb();
  const deterministicId = `${fine.sessionId}_${fine.studentUid}`;
  const docRef = doc(firestore, 'fines', deterministicId);

  const existing = await getDoc(docRef);
  if (existing.exists()) {
    return existing.data() as FineRecord;
  }

  const payload: FineRecord = {
    ...fine,
    id: deterministicId,
    createdAt: Date.now(),
  };

  await setDoc(docRef, stripUndefined(payload));
  return payload;
}

export function subscribeTransactions(
  user: UserProfile,
  onData: (txs: PaymentTransaction[]) => void,
  onError: (err: string) => void
): Unsubscribe {
  const firestore = ensureDb();
  const baseCol = collection(firestore, 'transactions');
  const q =
    user.role === 'aslab' || user.role === 'asprak'
      ? query(baseCol, orderBy('createdAt', 'desc'))
      : query(baseCol, where('studentUid', '==', user.uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as PaymentTransaction);
      items.sort((a, b) => b.createdAt - a.createdAt);
      onData(items);
    },
    (error) => onError(translateFirebaseError(error))
  );
}
