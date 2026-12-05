import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoleHeaderBar } from '@/components/RoleHeaderBar';
import { StatusBadge } from '@/components/StatusBadge';
import { LabColors } from '@/constants/labsyncTheme';
import { useLabSync } from '@/context/LabSyncContext';
import { LabClass, PracticumSession, SessionStatus } from '@/types/labsync';

type FilterOption = 'semua' | SessionStatus;

const FILTER_OPTIONS: { key: FilterOption; label: string }[] = [
  { key: 'semua', label: 'Semua' },
  { key: 'dibuka', label: 'Dibuka' },
  { key: 'belum_dibuka', label: 'Belum Dibuka' },
  { key: 'ditutup', label: 'Ditutup' },
];

export default function ScheduleScreen() {
  const router = useRouter();
  const {
    currentUser,
    dataLoading,
    labs,
    classes,
    students,
    aspraks,
    sessions,
    addClass,
    editClass,
    removeClass,
    addSession,
    editSession,
    removeSession,
    getSessionAttendance,
    getStudentAttendance,
    hasStudentCheckedIn,
  } = useLabSync();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<FilterOption>('semua');
  const [onlyMyClass, setOnlyMyClass] = useState(false);

  // Modal Tambah/Edit Sesi (Asisten)
  const [sessionModalVisible, setSessionModalVisible] = useState(false);
  const [editingSession, setEditingSession] = useState<PracticumSession | null>(
    null
  );
  const [courseName, setCourseName] = useState('');
  const [moduleTitle, setModuleTitle] = useState('');
  const [className, setClassName] = useState('PPK A1');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [scheduleDate, setScheduleDate] = useState('Hari Ini');
  const [startTime, setStartTime] = useState('08.00');
  const [endTime, setEndTime] = useState('10.30');
  const [room, setRoom] = useState('Lab Mobile (R.302)');
  const [selectedLabId, setSelectedLabId] = useState<string>('');
  const [sessionGraceMinutes, setSessionGraceMinutes] = useState('15');
  const [sessionFineAmount, setSessionFineAmount] = useState('10000');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Modal Hapus Sesi
  const [deleteTarget, setDeleteTarget] = useState<PracticumSession | null>(
    null
  );

  // Modal Kelola Kelas (Asisten)
  const [classModalVisible, setClassModalVisible] = useState(false);
  const [editingClass, setEditingClass] = useState<LabClass | null>(null);
  const [newClassName, setNewClassName] = useState('');
  const [newClassCourse, setNewClassCourse] = useState('');
  const [newClassLabId, setNewClassLabId] = useState('');
  const [newClassRoom, setNewClassRoom] = useState('');
  const [newClassGrace, setNewClassGrace] = useState('15');
  const [newClassFine, setNewClassFine] = useState('10000');
  const [selectedClassAsprakUids, setSelectedClassAsprakUids] = useState<
    string[]
  >([]);
  const [selectedStudentUids, setSelectedStudentUids] = useState<string[]>([]);
  const [classFormError, setClassFormError] = useState<string | null>(null);

  // Scanner QR Langsung untuk Praktikan
  const [scannerVisible, setScannerVisible] = useState(false);
  const scanLockRef = useRef(false);
  const [scanErrorModal, setScanErrorModal] = useState<string | null>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  if (!currentUser) return null;

  const isAslab = currentUser.role === 'aslab';
  const isAsprak = currentUser.role === 'asprak';
  const isAssistant = isAslab || isAsprak;
  const openCount = sessions.filter((s) => s.status === 'dibuka').length;
  const studentAttendanceCount = getStudentAttendance(currentUser.uid).length;

  // Kelas / Lab yang relevan untuk praktikan atau asprak
  const enrolledClassNames = new Set(
    classes
      .filter((c) => c.studentUids.includes(currentUser.uid))
      .map((c) => c.name.toLowerCase())
  );
  const assignedAsprakClassNames = new Set(
    classes
      .filter(
        (c) =>
          (c.asprakUids ?? []).includes(currentUser.uid) ||
          c.assistantUid === currentUser.uid
      )
      .map((c) => c.name.toLowerCase())
  );
  const assignedLabIds = new Set(
    labs
      .filter((l) =>
        isAsprak
          ? (l.asprakUids ?? []).includes(currentUser.uid)
          : (l.studentUids ?? []).includes(currentUser.uid)
      )
      .map((l) => l.id)
  );

  const filteredSessions = sessions.filter((session) => {
    const matchesStatus =
      selectedFilter === 'semua' || session.status === selectedFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      q.length === 0 ||
      session.courseName.toLowerCase().includes(q) ||
      session.className.toLowerCase().includes(q) ||
      session.room.toLowerCase().includes(q) ||
      session.moduleTitle.toLowerCase().includes(q);

    const matchesAsprakScope =
      !isAsprak ||
      (assignedAsprakClassNames.size === 0 && assignedLabIds.size === 0) ||
      assignedAsprakClassNames.has(session.className.toLowerCase()) ||
      (session.labId ? assignedLabIds.has(session.labId) : false) ||
      session.assistantUid === currentUser.uid;

    const matchesStudentClass =
      isAssistant ||
      !onlyMyClass ||
      (enrolledClassNames.size === 0 && assignedLabIds.size === 0) ||
      enrolledClassNames.has(session.className.toLowerCase()) ||
      (session.labId ? assignedLabIds.has(session.labId) : false);

    return matchesStatus && matchesQuery && matchesStudentClass && matchesAsprakScope;
  });

  const availableClassesForUser = isAsprak
    ? classes.filter(
        (c) =>
          (c.asprakUids ?? []).includes(currentUser.uid) ||
          c.assistantUid === currentUser.uid
      )
    : classes;

  const formatAndValidateTimeInput = (raw: string): string => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    if (digits.length === 0) return '';

    if (digits.length >= 2) {
      const hh = Number(digits.slice(0, 2));
      if (hh > 24) return '';
    }

    if (digits.length >= 3) {
      const mTens = Number(digits[2]);
      if (mTens > 5) return '';
      const hh = Number(digits.slice(0, 2));
      if (hh === 24 && mTens > 0) return '';
    }

    if (digits.length === 4) {
      const hh = Number(digits.slice(0, 2));
      const mm = Number(digits.slice(2, 4));
      if (hh === 24 && mm > 0) return '';
      if (mm > 59) return '';
    }

    if (digits.length <= 2) return digits;
    return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  };

  const applyClassPreset = (clsId: string) => {
    setSelectedClassId(clsId);
    const chosenClass = classes.find((c) => c.id === clsId);
    if (!chosenClass) return;
    setCourseName(chosenClass.courseName);
    setClassName(chosenClass.name);
    if (chosenClass.labId) {
      setSelectedLabId(chosenClass.labId);
    }
    setRoom(chosenClass.labRoom);
    const linkedLab = labs.find((l) => l.id === chosenClass.labId);
    setSessionGraceMinutes(
      String(
        chosenClass.gracePeriodMinutes ?? linkedLab?.gracePeriodMinutes ?? 15
      )
    );
    setSessionFineAmount(
      String(chosenClass.fineAmount ?? linkedLab?.fineAmount ?? 10000)
    );
  };

  const openCreateSessionModal = () => {
    setEditingSession(null);
    setModuleTitle('');
    setScheduleDate('Hari Ini');
    setStartTime('08.00');
    setEndTime('10.30');
    const firstClass = availableClassesForUser[0] ?? classes[0];
    if (firstClass) {
      setSelectedClassId(firstClass.id);
      setCourseName(firstClass.courseName);
      setClassName(firstClass.name);
      setSelectedLabId(firstClass.labId ?? labs[0]?.id ?? '');
      setRoom(firstClass.labRoom);
      const linkedLab = labs.find((l) => l.id === firstClass.labId);
      setSessionGraceMinutes(
        String(
          firstClass.gracePeriodMinutes ?? linkedLab?.gracePeriodMinutes ?? 15
        )
      );
      setSessionFineAmount(
        String(firstClass.fineAmount ?? linkedLab?.fineAmount ?? 10000)
      );
    } else {
      setSelectedClassId('');
      setCourseName('');
      setClassName('PPK A1');
      const firstLab = labs[0];
      setSelectedLabId(firstLab?.id ?? '');
      setRoom(firstLab?.name ?? 'Lab Mobile (R.302)');
      setSessionGraceMinutes(String(firstLab?.gracePeriodMinutes ?? 15));
      setSessionFineAmount(String(firstLab?.fineAmount ?? 10000));
    }
    setFormError(null);
    setSessionModalVisible(true);
  };

  const openEditSessionModal = (session: PracticumSession) => {
    setEditingSession(session);
    setSelectedClassId(session.classId ?? '');
    setCourseName(session.courseName);
    setModuleTitle(session.moduleTitle);
    setClassName(session.className);
    setScheduleDate(session.scheduleDate);
    const cleanedRange = session.timeRange.replace(/\s*WIB\s*$/i, '').trim();
    const parts = cleanedRange.split('-').map((p) => p.trim());
    setStartTime(parts[0] || '08.00');
    setEndTime(parts[1] || '10.30');
    setSelectedLabId(session.labId ?? '');
    setRoom(session.room);
    setSessionGraceMinutes(String(session.gracePeriodMinutes ?? 15));
    setSessionFineAmount(String(session.fineAmount ?? 10000));
    setFormError(null);
    setSessionModalVisible(true);
  };

  const handleSaveSession = async () => {
    setFormError(null);
    const timePattern = /^\d{2}\.\d{2}$/;
    const sTime = startTime.trim().replace(':', '.');
    const eTime = endTime.trim().replace(':', '.');

    if (
      !courseName.trim() ||
      !moduleTitle.trim() ||
      !className.trim() ||
      !scheduleDate.trim() ||
      !sTime ||
      !eTime ||
      !room.trim()
    ) {
      setFormError('Semua kolom jadwal sesi wajib diisi.');
      return;
    }

    const isValidTime = (val: string) => {
      if (!timePattern.test(val)) return false;
      const [hh, mm] = val.split('.').map(Number);
      if (hh > 24 || mm > 59) return false;
      if (hh === 24 && mm > 0) return false;
      return true;
    };

    if (!isValidTime(sTime) || !isValidTime(eTime)) {
      setFormError('Jam harus antara 00.00 sampai 24.00.');
      return;
    }

    setSaving(true);
    const chosenLab = labs.find((l) => l.id === selectedLabId);
    const parsedGrace = Math.max(0, Math.round(Number(sessionGraceMinutes) || 0));
    const parsedFine = Math.max(0, Math.round(Number(sessionFineAmount) || 0));

    const payload = {
      ...(selectedClassId ? { classId: selectedClassId } : {}),
      courseName: courseName.trim(),
      moduleTitle: moduleTitle.trim(),
      className: className.trim().toUpperCase(),
      scheduleDate: scheduleDate.trim(),
      timeRange: `${sTime} - ${eTime} WIB`,
      room: room.trim(),
      gracePeriodMinutes: parsedGrace,
      fineAmount: parsedFine,
      ...(chosenLab
        ? {
            labId: chosenLab.id,
            latitude: chosenLab.latitude,
            longitude: chosenLab.longitude,
            radiusMeters: chosenLab.radiusMeters,
          }
        : {}),
    };

    const result = editingSession
      ? await editSession(editingSession.id, payload)
      : await addSession(payload);
    setSaving(false);

    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    setSessionModalVisible(false);
  };

  const handleConfirmDeleteSession = async () => {
    if (!deleteTarget) return;
    await removeSession(deleteTarget.id);
    setDeleteTarget(null);
  };

  const resetClassForm = () => {
    setEditingClass(null);
    setNewClassName('');
    setNewClassCourse('');
    setNewClassLabId('');
    setNewClassRoom('');
    setNewClassGrace('15');
    setNewClassFine('10000');
    setSelectedClassAsprakUids([]);
    setSelectedStudentUids([]);
    setClassFormError(null);
  };

  const openEditClassForm = (cls: LabClass) => {
    setEditingClass(cls);
    setNewClassName(cls.name);
    setNewClassCourse(cls.courseName);
    setNewClassLabId(cls.labId ?? '');
    setNewClassRoom(cls.labRoom);
    setNewClassGrace(String(cls.gracePeriodMinutes ?? 15));
    setNewClassFine(String(cls.fineAmount ?? 10000));
    setSelectedClassAsprakUids(cls.asprakUids ?? []);
    setSelectedStudentUids(cls.studentUids ?? []);
    setClassFormError(null);
  };

  const handleSaveClass = async () => {
    setClassFormError(null);
    if (!newClassName.trim() || !newClassCourse.trim() || !newClassRoom.trim()) {
      setClassFormError('Nama kelas, mata kuliah, dan ruang lab wajib diisi.');
      return;
    }
    const parsedGrace = Math.max(0, Math.round(Number(newClassGrace) || 0));
    const parsedFine = Math.max(0, Math.round(Number(newClassFine) || 0));

    setSaving(true);
    const payload = {
      name: newClassName.trim().toUpperCase(),
      courseName: newClassCourse.trim(),
      labId: newClassLabId || undefined,
      labRoom: newClassRoom.trim(),
      gracePeriodMinutes: parsedGrace,
      fineAmount: parsedFine,
      asprakUids: selectedClassAsprakUids,
      studentUids: selectedStudentUids,
    };

    const result = editingClass
      ? await editClass(editingClass.id, payload)
      : await addClass(payload);
    setSaving(false);

    if (!result.ok) {
      setClassFormError(result.message);
      return;
    }
    resetClassForm();
  };

  const toggleAsprakInNewClass = (uid: string) => {
    setSelectedClassAsprakUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const toggleStudentInNewClass = (uid: string) => {
    setSelectedStudentUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleOpenQuickScanner = async () => {
    scanLockRef.current = false;
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        setScanErrorModal(
          'Izin kamera ditolak. Aktifkan izin kamera pada pengaturan untuk memindai QR Code presensi.'
        );
        return;
      }
    }
    setScannerVisible(true);
  };

  const handleQuickBarcodeScanned = (rawData: string) => {
    if (scanLockRef.current) return;
    scanLockRef.current = true;
    setScannerVisible(false);

    try {
      const parsed = JSON.parse(rawData) as {
        app?: string;
        sessionId?: string;
        code?: string;
      };
      if (parsed.app === 'labsync' && parsed.sessionId) {
        const target = sessions.find((s) => s.id === parsed.sessionId);
        if (!target) {
          setScanErrorModal('Sesi praktikum dari QR Code tidak ditemukan.');
          return;
        }
        const already = hasStudentCheckedIn(target.id, currentUser.uid);
        if (already) {
          setScanErrorModal(
            `Anda sudah absen pada sesi ${target.courseName} (${target.className}) pukul ${already.recordedAt}.`
          );
          return;
        }
        const codeParam = encodeURIComponent(
          parsed.code || target.sessionCode || ''
        );
        router.push(
          `/checkin/${target.id}?qrCode=${codeParam}&autoSubmit=1` as Parameters<
            typeof router.push
          >[0]
        );
        return;
      }
    } catch {
      // Fallback: jika QR berisi kode sesi biasa, cari sesi dibuka dengan kode tersebut
    }

    const codeUpper = rawData.trim().toUpperCase();
    const matchedOpen = sessions.find(
      (s) =>
        s.status === 'dibuka' &&
        s.sessionCode?.toUpperCase() === codeUpper
    );
    if (matchedOpen) {
      const already = hasStudentCheckedIn(matchedOpen.id, currentUser.uid);
      if (already) {
        setScanErrorModal(
          `Anda sudah absen pada sesi ${matchedOpen.courseName} (${matchedOpen.className}) pukul ${already.recordedAt}.`
        );
        return;
      }
      router.push(
        `/checkin/${matchedOpen.id}?qrCode=${encodeURIComponent(
          codeUpper
        )}&autoSubmit=1` as Parameters<typeof router.push>[0]
      );
      return;
    }

    setScanErrorModal(
      'QR Code tidak valid atau tidak cocok dengan sesi praktikum yang sedang dibuka.'
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <RoleHeaderBar />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Ringkasan Flexbox */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryValue}>{sessions.length}</Text>
            <Text style={styles.summaryLabel}>Total Sesi</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={[styles.summaryValue, { color: LabColors.success }]}>
              {openCount}
            </Text>
            <Text style={styles.summaryLabel}>Sesi Dibuka</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text
              style={[
                styles.summaryValue,
                {
                  color: isAssistant
                    ? LabColors.assistantAccent
                    : LabColors.studentAccent,
                },
              ]}>
              {isAssistant ? classes.length : studentAttendanceCount}
            </Text>
            <Text style={styles.summaryLabel}>
              {isAssistant ? 'Kelas Lab' : 'Hadir Tercatat'}
            </Text>
          </View>
        </View>

        {/* Aksi CRUD Asisten */}
        {isAssistant ? (
          <View style={styles.assistantActionRow}>
            <Pressable
              onPress={openCreateSessionModal}
              style={({ pressed }) => [
                styles.addSessionBtn,
                pressed && styles.pressed,
              ]}>
              <Ionicons name="add-circle" size={18} color="#FFFFFF" />
              <Text style={styles.addSessionBtnText}>Tambah Sesi</Text>
            </Pressable>
            {isAslab && (
              <Pressable
                onPress={() => setClassModalVisible(true)}
                style={({ pressed }) => [
                  styles.manageClassBtn,
                  pressed && styles.pressed,
                ]}>
                <Ionicons
                  name="layers-outline"
                  size={18}
                  color={LabColors.assistantAccent}
                />
                <Text style={styles.manageClassBtnText}>
                  Kelola Kelas ({classes.length})
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={styles.studentTopActions}>
            <View style={styles.studentScopeRow}>
              <Pressable
                onPress={() => setOnlyMyClass(false)}
                style={[
                  styles.scopeChip,
                  !onlyMyClass && styles.scopeChipActive,
                ]}>
                <Text
                  style={[
                    styles.scopeChipText,
                    !onlyMyClass && styles.scopeChipTextActive,
                  ]}>
                  Semua Kelas
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setOnlyMyClass(true)}
                style={[
                  styles.scopeChip,
                  onlyMyClass && styles.scopeChipActive,
                ]}>
                <Text
                  style={[
                    styles.scopeChipText,
                    onlyMyClass && styles.scopeChipTextActive,
                  ]}>
                  Kelas Terdaftar ({enrolledClassNames.size})
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={handleOpenQuickScanner}
              style={({ pressed }) => [
                styles.quickScanBtn,
                pressed && styles.pressed,
              ]}>
              <Ionicons name="camera" size={18} color="#FFFFFF" />
              <Text style={styles.quickScanBtnText}>
                Scan QR Presensi
              </Text>
            </Pressable>
          </View>
        )}

        {/* Pencarian */}
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={LabColors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Cari praktikum, kelas, atau ruangan..."
            placeholderTextColor={LabColors.textMuted}
            style={styles.searchInput}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')}>
              <Ionicons
                name="close-circle"
                size={18}
                color={LabColors.textMuted}
              />
            </Pressable>
          )}
        </View>

        {/* Filter Status */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {FILTER_OPTIONS.map((option) => {
            const active = selectedFilter === option.key;
            return (
              <Pressable
                key={option.key}
                onPress={() => setSelectedFilter(option.key)}
                style={[styles.filterChip, active && styles.filterChipActive]}>
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Jadwal Praktikum</Text>
          <Text style={styles.sectionHint}>
            {isAssistant
              ? 'Kelola sesi secara real-time'
              : 'Ketuk sesi untuk presensi / izin'}
          </Text>
        </View>

        {/* Loading / Empty / List */}
        {dataLoading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={LabColors.primary} />
            <Text style={styles.loadingText}>
              Menyinkronkan jadwal dari Firestore...
            </Text>
          </View>
        ) : filteredSessions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="calendar-clear-outline"
              size={40}
              color={LabColors.textMuted}
            />
            <Text style={styles.emptyTitle}>Belum Ada Jadwal Sesi</Text>
            <Text style={styles.emptyDesc}>
              {isAssistant
                ? 'Tambahkan sesi praktikum baru agar praktikan dapat melihat jadwal dan melakukan presensi.'
                : 'Belum ada sesi praktikum yang sesuai filter saat ini.'}
            </Text>
            {isAssistant ? (
              <Pressable
                onPress={openCreateSessionModal}
                style={styles.resetFilterBtn}>
                <Text style={styles.resetFilterBtnText}>+ Buat Sesi Baru</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => {
                  setSearchQuery('');
                  setSelectedFilter('semua');
                  setOnlyMyClass(false);
                }}
                style={styles.resetFilterBtn}>
                <Text style={styles.resetFilterBtnText}>
                  Tampilkan Semua Jadwal
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          filteredSessions.map((session) => {
            const attendanceList = getSessionAttendance(session.id);
            const checkedInRecord = hasStudentCheckedIn(
              session.id,
              currentUser.uid
            );

            return (
              <Pressable
                key={session.id}
                onPress={() => router.push(`/session/${session.id}`)}
                style={({ pressed }) => [
                  styles.sessionCard,
                  pressed && styles.cardPressed,
                ]}>
                <View style={styles.cardTopRow}>
                  <View style={styles.classPill}>
                    <Text style={styles.classPillText}>
                      Kelas {session.className}
                    </Text>
                  </View>
                  <StatusBadge status={session.status} />
                </View>

                <Text style={styles.courseName}>{session.courseName}</Text>
                <Text style={styles.moduleTitle}>{session.moduleTitle}</Text>

                <View style={styles.metaGrid}>
                  <View style={styles.metaItem}>
                    <Ionicons
                      name="time-outline"
                      size={15}
                      color={LabColors.textSecondary}
                    />
                    <Text style={styles.metaText}>
                      {session.scheduleDate} • {session.timeRange}
                    </Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons
                      name="location-outline"
                      size={15}
                      color={LabColors.textSecondary}
                    />
                    <Text style={styles.metaText}>{session.room}</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons
                      name="person-outline"
                      size={15}
                      color={LabColors.textSecondary}
                    />
                    <Text style={styles.metaText}>
                      Asisten: {session.assistantName}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardFooter}>
                  {isAssistant ? (
                    <View style={styles.assistantCardFooter}>
                      <View style={styles.footerInfoRow}>
                        <Ionicons
                          name="people-outline"
                          size={15}
                          color={LabColors.assistantAccent}
                        />
                        <Text style={styles.footerInfoText}>
                          {attendanceList.length} hadir
                        </Text>
                      </View>
                      <View style={styles.crudIconRow}>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            openEditSessionModal(session);
                          }}
                          style={styles.iconActionBtn}>
                          <Ionicons
                            name="create-outline"
                            size={16}
                            color={LabColors.primary}
                          />
                        </Pressable>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(session);
                          }}
                          style={styles.iconActionBtnDanger}>
                          <Ionicons
                            name="trash-outline"
                            size={16}
                            color={LabColors.danger}
                          />
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <>
                      {checkedInRecord ? (
                        <View style={styles.checkedInPill}>
                          <Ionicons
                            name="checkmark-circle"
                            size={15}
                            color={LabColors.success}
                          />
                          <Text style={styles.checkedInText}>
                            Hadir ({checkedInRecord.recordedAt})
                          </Text>
                        </View>
                      ) : (
                        <Text style={styles.footerMutedText}>
                          {session.status === 'dibuka'
                            ? 'Sesi terbuka — siap presensi'
                            : session.status === 'belum_dibuka'
                            ? 'Menunggu asisten membuka sesi'
                            : 'Sesi telah berakhir'}
                        </Text>
                      )}
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          if (session.status === 'dibuka' && !checkedInRecord) {
                            router.push(
                              `/checkin/${session.id}` as Parameters<
                                typeof router.push
                              >[0]
                            );
                          } else {
                            router.push(`/session/${session.id}`);
                          }
                        }}
                        style={styles.detailLinkRow}>
                        <Text style={styles.detailLinkText}>
                          {session.status === 'dibuka' && !checkedInRecord
                            ? 'Presensi'
                            : 'Detail'}
                        </Text>
                        <Ionicons
                          name="chevron-forward"
                          size={16}
                          color={LabColors.primary}
                        />
                      </Pressable>
                    </>
                  )}
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {/* Modal Tambah / Edit Sesi */}
      <Modal
        animationType="slide"
        transparent
        visible={sessionModalVisible}
        onRequestClose={() => setSessionModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingSession ? 'Ubah Sesi Praktikum' : 'Tambah Sesi Baru'}
              </Text>
              <Pressable onPress={() => setSessionModalVisible(false)}>
                <Ionicons name="close" size={22} color={LabColors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.formStack}>
                {formError && (
                  <Text style={styles.formErrorText}>{formError}</Text>
                )}

                {classes.length > 0 && (
                  <>
                    <Text style={styles.inputLabel}>Pilih Kelas Praktikum</Text>
                    <View style={styles.studentChipWrap}>
                      {(availableClassesForUser.length > 0
                        ? availableClassesForUser
                        : classes
                      ).map((cls) => {
                        const chosen = selectedClassId === cls.id;
                        return (
                          <Pressable
                            key={cls.id}
                            onPress={() => applyClassPreset(cls.id)}
                            style={[
                              styles.studentChip,
                              chosen && styles.studentChipActive,
                            ]}>
                            <Text
                              style={[
                                styles.studentChipText,
                                chosen && styles.studentChipTextActive,
                              ]}>
                              {cls.name} — {cls.courseName}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                )}

                <Text style={styles.inputLabel}>Nama Mata Praktikum</Text>
                <TextInput
                  value={courseName}
                  onChangeText={setCourseName}
                  placeholder="Contoh: Pemrograman Perangkat Bergerak"
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.input}
                />

                <Text style={styles.inputLabel}>Judul Modul / Topik</Text>
                <TextInput
                  value={moduleTitle}
                  onChangeText={setModuleTitle}
                  placeholder="Contoh: Modul 2: Firebase & Firestore"
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.input}
                />

                <Text style={styles.inputLabel}>Kelas Praktikum</Text>
                <TextInput
                  value={className}
                  onChangeText={setClassName}
                  autoCapitalize="characters"
                  placeholder="Contoh: PPK A1"
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.input}
                />

                <Text style={styles.inputLabel}>Tanggal / Hari</Text>
                <TextInput
                  value={scheduleDate}
                  onChangeText={setScheduleDate}
                  placeholder="Contoh: Senin, 4 Des"
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.input}
                />

                <Text style={styles.inputLabel}>Waktu</Text>
                <View style={styles.timeRow}>
                  <TextInput
                    value={startTime}
                    onChangeText={(val) =>
                      setStartTime(formatAndValidateTimeInput(val))
                    }
                    keyboardType="numeric"
                    maxLength={5}
                    placeholder="08.00"
                    placeholderTextColor={LabColors.textMuted}
                    style={[styles.input, styles.timeInput]}
                  />
                  <Text style={styles.timeSeparator}>-</Text>
                  <TextInput
                    value={endTime}
                    onChangeText={(val) =>
                      setEndTime(formatAndValidateTimeInput(val))
                    }
                    keyboardType="numeric"
                    maxLength={5}
                    placeholder="10.30"
                    placeholderTextColor={LabColors.textMuted}
                    style={[styles.input, styles.timeInput]}
                  />
                  <View style={styles.wibBadge}>
                    <Text style={styles.wibText}>WIB</Text>
                  </View>
                </View>

                {labs.length > 0 && (
                  <>
                    <Text style={styles.inputLabel}>Lokasi Laboratorium</Text>
                    <View style={styles.studentChipWrap}>
                      {labs.map((lab) => {
                        const chosen = selectedLabId === lab.id;
                        return (
                          <Pressable
                            key={lab.id}
                            onPress={() => {
                              setSelectedLabId(lab.id);
                              setRoom(lab.name);
                            }}
                            style={[
                              styles.studentChip,
                              chosen && styles.studentChipActive,
                            ]}>
                            <Text
                              style={[
                                styles.studentChipText,
                                chosen && styles.studentChipTextActive,
                              ]}>
                              {lab.name} ({lab.radiusMeters} m)
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                )}

                <Text style={styles.inputLabel}>Ruang Laboratorium</Text>
                <TextInput
                  value={room}
                  onChangeText={setRoom}
                  placeholder="Contoh: Lab Mobile R.302"
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.input}
                />

                <View style={styles.timeRow}>
                  <View style={styles.halfCol}>
                    <Text style={styles.inputLabel}>
                      Toleransi Terlambat (menit)
                    </Text>
                    <TextInput
                      value={sessionGraceMinutes}
                      onChangeText={setSessionGraceMinutes}
                      keyboardType="numeric"
                      placeholder="15"
                      placeholderTextColor={LabColors.textMuted}
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.halfCol}>
                    <Text style={styles.inputLabel}>Denda Terlambat (Rp)</Text>
                    <TextInput
                      value={sessionFineAmount}
                      onChangeText={setSessionFineAmount}
                      keyboardType="numeric"
                      placeholder="10000"
                      placeholderTextColor={LabColors.textMuted}
                      style={styles.input}
                    />
                  </View>
                </View>

                <Pressable
                  onPress={handleSaveSession}
                  disabled={saving}
                  style={styles.saveModalBtn}>
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveModalBtnText}>
                      {editingSession ? 'Simpan Perubahan' : 'Buat Sesi'}
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal Konfirmasi Hapus Sesi */}
      <Modal
        animationType="fade"
        transparent
        visible={Boolean(deleteTarget)}
        onRequestClose={() => setDeleteTarget(null)}>
        <View style={styles.centerModalBackdrop}>
          <View style={styles.centerModalBox}>
            <Text style={styles.modalTitle}>Hapus Sesi Praktikum?</Text>
            <Text style={styles.modalDesc}>
              Sesi {deleteTarget?.courseName} ({deleteTarget?.className}) akan
              dihapus permanen dari Firestore.
            </Text>
            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => setDeleteTarget(null)}
                style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Batal</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirmDeleteSession}
                style={styles.deleteConfirmBtn}>
                <Text style={styles.saveModalBtnText}>Hapus</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Kelola Kelas & Peserta (Asisten) */}
      <Modal
        animationType="slide"
        transparent
        visible={classModalVisible}
        onRequestClose={() => setClassModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Kelola Kelas & Peserta</Text>
              <Pressable onPress={() => setClassModalVisible(false)}>
                <Ionicons name="close" size={22} color={LabColors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.formStack}>
                {classFormError && (
                  <Text style={styles.formErrorText}>{classFormError}</Text>
                )}

                <View style={styles.classFormHeaderRow}>
                  <Text style={styles.sectionMiniTitle}>
                    {editingClass
                      ? `Ubah Kelas (${editingClass.name})`
                      : 'Tambah Kelas Baru'}
                  </Text>
                  {editingClass && (
                    <Pressable onPress={resetClassForm}>
                      <Text style={styles.cancelEditText}>Batal Ubah</Text>
                    </Pressable>
                  )}
                </View>
                <TextInput
                  value={newClassName}
                  onChangeText={setNewClassName}
                  autoCapitalize="characters"
                  placeholder="Kode Kelas Praktikum (mis. PPK A1, PPK A2)"
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.input}
                />
                <TextInput
                  value={newClassCourse}
                  onChangeText={setNewClassCourse}
                  placeholder="Mata Praktikum"
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.input}
                />

                {labs.length > 0 && (
                  <>
                    <Text style={styles.inputLabel}>
                      Pilih Laboratorium Tempat Pelaksanaan
                    </Text>
                    <View style={styles.studentChipWrap}>
                      {labs.map((lab) => {
                        const chosen = newClassLabId === lab.id;
                        return (
                          <Pressable
                            key={lab.id}
                            onPress={() => {
                              setNewClassLabId(lab.id);
                              setNewClassRoom(lab.name);
                            }}
                            style={[
                              styles.studentChip,
                              chosen && styles.studentChipActive,
                            ]}>
                            <Text
                              style={[
                                styles.studentChipText,
                                chosen && styles.studentChipTextActive,
                              ]}>
                              {lab.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                )}

                <TextInput
                  value={newClassRoom}
                  onChangeText={setNewClassRoom}
                  placeholder="Ruang Lab (otomatis terisi jika pilih lab di atas)"
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.input}
                />

                <View style={styles.timeRow}>
                  <View style={styles.halfCol}>
                    <Text style={styles.inputLabel}>
                      Toleransi Terlambat (menit)
                    </Text>
                    <TextInput
                      value={newClassGrace}
                      onChangeText={setNewClassGrace}
                      keyboardType="numeric"
                      placeholder="15"
                      placeholderTextColor={LabColors.textMuted}
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.halfCol}>
                    <Text style={styles.inputLabel}>Nominal Denda (Rp)</Text>
                    <TextInput
                      value={newClassFine}
                      onChangeText={setNewClassFine}
                      keyboardType="numeric"
                      placeholder="10000"
                      placeholderTextColor={LabColors.textMuted}
                      style={styles.input}
                    />
                  </View>
                </View>

                {aspraks.length > 0 && (
                  <>
                    <Text style={styles.inputLabel}>
                      Penanggung Jawab Asprak ({selectedClassAsprakUids.length}{' '}
                      dipilih)
                    </Text>
                    <View style={styles.studentChipWrap}>
                      {aspraks.map((asp) => {
                        const chosen = selectedClassAsprakUids.includes(asp.uid);
                        return (
                          <Pressable
                            key={asp.uid}
                            onPress={() => toggleAsprakInNewClass(asp.uid)}
                            style={[
                              styles.studentChip,
                              chosen && styles.studentChipActive,
                            ]}>
                            <Text
                              style={[
                                styles.studentChipText,
                                chosen && styles.studentChipTextActive,
                              ]}>
                              {asp.name} ({asp.identifier})
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                )}

                {students.length > 0 && (
                  <>
                    <Text style={styles.inputLabel}>
                      Pilih Peserta Praktikan ({selectedStudentUids.length} dipilih)
                    </Text>
                    <View style={styles.studentChipWrap}>
                      {students.map((st) => {
                        const chosen = selectedStudentUids.includes(st.uid);
                        return (
                          <Pressable
                            key={st.uid}
                            onPress={() => toggleStudentInNewClass(st.uid)}
                            style={[
                              styles.studentChip,
                              chosen && styles.studentChipActive,
                            ]}>
                            <Text
                              style={[
                                styles.studentChipText,
                                chosen && styles.studentChipTextActive,
                              ]}>
                              {st.name} ({st.identifier})
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                )}

                <Pressable
                  onPress={handleSaveClass}
                  disabled={saving}
                  style={styles.saveModalBtn}>
                  <Text style={styles.saveModalBtnText}>
                    {editingClass ? 'Simpan Perubahan Kelas' : 'Tambah Kelas'}
                  </Text>
                </Pressable>

                <Text style={[styles.sectionMiniTitle, { marginTop: 10 }]}>
                  Daftar Kelas Tersimpan ({classes.length})
                </Text>
                {classes.length === 0 ? (
                  <Text style={styles.emptyClassText}>
                    Belum ada data kelas di Firestore.
                  </Text>
                ) : (
                  classes.map((cls) => {
                    const asprakNames = aspraks
                      .filter((a) => (cls.asprakUids ?? []).includes(a.uid))
                      .map((a) => a.name);
                    return (
                      <View key={cls.id} style={styles.classItemCard}>
                        <View style={styles.classItemInfo}>
                          <Text style={styles.classItemTitle}>
                            {cls.name} — {cls.courseName}
                          </Text>
                          <Text style={styles.classItemMeta}>
                            Lab: {cls.labRoom} • {cls.studentUids.length} peserta
                          </Text>
                          <Text style={styles.classItemMeta}>
                            Toleransi {cls.gracePeriodMinutes ?? 15} menit •
                            Denda Rp{' '}
                            {(cls.fineAmount ?? 10000).toLocaleString('id-ID')}
                          </Text>
                          <Text style={styles.classItemMeta}>
                            PJ Asprak:{' '}
                            {asprakNames.length > 0
                              ? asprakNames.join(', ')
                              : 'Belum ditentukan'}
                          </Text>
                        </View>
                        <View style={styles.crudIconRow}>
                          <Pressable
                            onPress={() => openEditClassForm(cls)}
                            style={styles.iconActionBtn}>
                            <Ionicons
                              name="create-outline"
                              size={16}
                              color={LabColors.primary}
                            />
                          </Pressable>
                          <Pressable
                            onPress={() => removeClass(cls.id)}
                            style={styles.iconActionBtnDanger}>
                            <Ionicons
                              name="trash-outline"
                              size={16}
                              color={LabColors.danger}
                            />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })
                )}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
      {/* Modal Scanner QR Langsung (Praktikan) */}
      <Modal
        animationType="slide"
        visible={scannerVisible}
        onRequestClose={() => setScannerVisible(false)}>
        <View style={styles.scannerScreen}>
          <View style={styles.scannerHeader}>
            <Text style={styles.scannerTitle}>Scan QR Code Presensi</Text>
            <Pressable
              onPress={() => setScannerVisible(false)}
              style={styles.scannerCloseBtn}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </Pressable>
          </View>
          <CameraView
            style={styles.cameraView}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={
              scannerVisible
                ? ({ data }) => handleQuickBarcodeScanned(data)
                : undefined
            }
          />
          <View style={styles.scannerFooter}>
            <Text style={styles.scannerHint}>
              Arahkan kamera ke QR Code sesi yang ditampilkan Asprak/Aslab.
            </Text>
          </View>
        </View>
      </Modal>

      {/* Modal Error Scan QR */}
      <Modal
        animationType="fade"
        transparent
        visible={Boolean(scanErrorModal)}
        onRequestClose={() => setScanErrorModal(null)}>
        <View style={styles.centerModalBackdrop}>
          <View style={styles.centerModalBox}>
            <Text style={styles.modalTitle}>Info Pemindaian QR</Text>
            <Text style={styles.modalDesc}>{scanErrorModal}</Text>
            <Pressable
              onPress={() => setScanErrorModal(null)}
              style={[
                styles.saveModalBtn,
                { backgroundColor: LabColors.primary },
              ]}>
              <Text style={styles.saveModalBtnText}>Mengerti</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: LabColors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: LabColors.surface,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: LabColors.border,
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  summaryLabel: {
    fontSize: 11,
    color: LabColors.textMuted,
    marginTop: 2,
    textAlign: 'center',
  },
  assistantActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  addSessionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: LabColors.assistantAccent,
    paddingVertical: 11,
    borderRadius: 12,
  },
  addSessionBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  manageClassBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: LabColors.surface,
    borderWidth: 1,
    borderColor: LabColors.assistantAccent,
    paddingVertical: 11,
    borderRadius: 12,
  },
  manageClassBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.assistantAccent,
  },
  studentScopeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  studentTopActions: {
    gap: 10,
  },
  quickScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: LabColors.primary,
    paddingVertical: 12,
    borderRadius: 12,
  },
  quickScanBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  scannerScreen: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  scannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 52,
    paddingBottom: 16,
  },
  scannerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  scannerCloseBtn: {
    padding: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  cameraView: {
    flex: 1,
  },
  scannerFooter: {
    padding: 20,
    alignItems: 'center',
  },
  scannerHint: {
    fontSize: 13,
    color: '#E2E8F0',
    textAlign: 'center',
  },
  scopeChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: LabColors.surface,
    borderWidth: 1,
    borderColor: LabColors.border,
    alignItems: 'center',
  },
  scopeChipActive: {
    backgroundColor: LabColors.studentLight,
    borderColor: LabColors.studentAccent,
  },
  scopeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.textSecondary,
  },
  scopeChipTextActive: {
    color: LabColors.primaryDark,
  },
  pressed: {
    opacity: 0.85,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: LabColors.surface,
    borderWidth: 1,
    borderColor: LabColors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: LabColors.textPrimary,
    padding: 0,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: LabColors.surface,
    borderWidth: 1,
    borderColor: LabColors.border,
  },
  filterChipActive: {
    backgroundColor: LabColors.primary,
    borderColor: LabColors.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: LabColors.textSecondary,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  sectionHint: {
    fontSize: 11,
    color: LabColors.textMuted,
  },
  loadingCard: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: LabColors.border,
  },
  loadingText: {
    fontSize: 13,
    color: LabColors.textSecondary,
  },
  sessionCard: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 8,
  },
  cardPressed: {
    opacity: 0.85,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  classPill: {
    backgroundColor: LabColors.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  classPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.textSecondary,
  },
  courseName: {
    fontSize: 16,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  moduleTitle: {
    fontSize: 13,
    color: LabColors.textSecondary,
  },
  metaGrid: {
    gap: 5,
    marginTop: 2,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  metaText: {
    fontSize: 12,
    color: LabColors.textSecondary,
    flex: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: LabColors.border,
    paddingTop: 10,
    marginTop: 4,
  },
  assistantCardFooter: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerInfoText: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.assistantAccent,
  },
  crudIconRow: {
    flexDirection: 'row',
    gap: 8,
  },
  iconActionBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: LabColors.primaryLight,
  },
  iconActionBtnDanger: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: LabColors.dangerBg,
  },
  checkedInPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: LabColors.successBg,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  checkedInText: {
    fontSize: 11,
    fontWeight: '700',
    color: LabColors.success,
  },
  footerMutedText: {
    fontSize: 12,
    color: LabColors.textMuted,
    flex: 1,
  },
  detailLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  detailLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.primary,
  },
  emptyCard: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  emptyDesc: {
    fontSize: 13,
    color: LabColors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  resetFilterBtn: {
    marginTop: 6,
    backgroundColor: LabColors.primaryLight,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  resetFilterBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.primaryDark,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: LabColors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  modalDesc: {
    fontSize: 13,
    color: LabColors.textSecondary,
    lineHeight: 19,
  },
  formStack: {
    gap: 10,
    paddingBottom: 12,
  },
  formErrorText: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.danger,
    backgroundColor: LabColors.dangerBg,
    padding: 10,
    borderRadius: 8,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.textSecondary,
  },
  input: {
    borderWidth: 1,
    borderColor: LabColors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: LabColors.textPrimary,
    backgroundColor: LabColors.background,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timeInput: {
    flex: 1,
    textAlign: 'center',
  },
  timeSeparator: {
    fontSize: 16,
    fontWeight: '800',
    color: LabColors.textSecondary,
  },
  wibBadge: {
    backgroundColor: LabColors.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: LabColors.border,
  },
  wibText: {
    fontSize: 13,
    fontWeight: '800',
    color: LabColors.textSecondary,
  },
  saveModalBtn: {
    backgroundColor: LabColors.assistantAccent,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  saveModalBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  centerModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  centerModalBox: {
    backgroundColor: LabColors.surface,
    borderRadius: 18,
    padding: 20,
    gap: 12,
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: LabColors.border,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.textSecondary,
  },
  deleteConfirmBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: LabColors.danger,
    alignItems: 'center',
  },
  sectionMiniTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  halfCol: {
    flex: 1,
    gap: 6,
  },
  classFormHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cancelEditText: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.danger,
  },
  studentChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  studentChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: LabColors.border,
    backgroundColor: LabColors.background,
  },
  studentChipActive: {
    borderColor: LabColors.assistantAccent,
    backgroundColor: LabColors.assistantLight,
  },
  studentChipText: {
    fontSize: 11,
    color: LabColors.textSecondary,
    fontWeight: '600',
  },
  studentChipTextActive: {
    color: LabColors.assistantAccent,
    fontWeight: '700',
  },
  emptyClassText: {
    fontSize: 12,
    color: LabColors.textMuted,
  },
  classItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LabColors.background,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: LabColors.border,
  },
  classItemInfo: {
    flex: 1,
    gap: 2,
  },
  classItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.textPrimary,
  },
  classItemMeta: {
    fontSize: 11,
    color: LabColors.textSecondary,
  },
});
