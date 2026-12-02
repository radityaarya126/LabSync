import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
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
import { PracticumSession, SessionStatus } from '@/types/labsync';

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
    sessions,
    addClass,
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
  const [scheduleDate, setScheduleDate] = useState('Hari Ini');
  const [timeRange, setTimeRange] = useState('08:00 - 10:30 WIB');
  const [room, setRoom] = useState('Lab Mobile (R.302)');
  const [selectedLabId, setSelectedLabId] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Modal Hapus Sesi
  const [deleteTarget, setDeleteTarget] = useState<PracticumSession | null>(
    null
  );

  // Modal Kelola Kelas (Asisten)
  const [classModalVisible, setClassModalVisible] = useState(false);
  const [newClassName, setNewClassName] = useState('');
  const [newClassCourse, setNewClassCourse] = useState('');
  const [newClassRoom, setNewClassRoom] = useState('');
  const [selectedStudentUids, setSelectedStudentUids] = useState<string[]>([]);
  const [classFormError, setClassFormError] = useState<string | null>(null);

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
      assignedLabIds.size === 0 ||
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

  const openCreateSessionModal = () => {
    setEditingSession(null);
    setCourseName('');
    setModuleTitle('');
    setClassName('PPK A1');
    setScheduleDate('Hari Ini');
    setTimeRange('08:00 - 10:30 WIB');
    const firstLab = labs[0];
    setSelectedLabId(firstLab?.id ?? '');
    setRoom(firstLab?.name ?? 'Lab Mobile (R.302)');
    setFormError(null);
    setSessionModalVisible(true);
  };

  const openEditSessionModal = (session: PracticumSession) => {
    setEditingSession(session);
    setCourseName(session.courseName);
    setModuleTitle(session.moduleTitle);
    setClassName(session.className);
    setScheduleDate(session.scheduleDate);
    setTimeRange(session.timeRange);
    setSelectedLabId(session.labId ?? '');
    setRoom(session.room);
    setFormError(null);
    setSessionModalVisible(true);
  };

  const handleSaveSession = async () => {
    setFormError(null);
    if (
      !courseName.trim() ||
      !moduleTitle.trim() ||
      !className.trim() ||
      !scheduleDate.trim() ||
      !timeRange.trim() ||
      !room.trim()
    ) {
      setFormError('Semua kolom jadwal sesi wajib diisi.');
      return;
    }

    setSaving(true);
    const chosenLab = labs.find((l) => l.id === selectedLabId);
    const payload = {
      courseName: courseName.trim(),
      moduleTitle: moduleTitle.trim(),
      className: className.trim().toUpperCase(),
      scheduleDate: scheduleDate.trim(),
      timeRange: timeRange.trim(),
      room: room.trim(),
      ...(chosenLab
        ? {
            labId: chosenLab.id,
            latitude: chosenLab.latitude,
            longitude: chosenLab.longitude,
            radiusMeters: chosenLab.radiusMeters,
            gracePeriodMinutes: chosenLab.gracePeriodMinutes,
            fineAmount: chosenLab.fineAmount,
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

  const handleCreateClass = async () => {
    setClassFormError(null);
    if (!newClassName.trim() || !newClassCourse.trim() || !newClassRoom.trim()) {
      setClassFormError('Nama kelas, mata kuliah, dan ruang lab wajib diisi.');
      return;
    }
    setSaving(true);
    const result = await addClass({
      name: newClassName.trim().toUpperCase(),
      courseName: newClassCourse.trim(),
      labRoom: newClassRoom.trim(),
      studentUids: selectedStudentUids,
    });
    setSaving(false);

    if (!result.ok) {
      setClassFormError(result.message);
      return;
    }
    setNewClassName('');
    setNewClassCourse('');
    setNewClassRoom('');
    setSelectedStudentUids([]);
  };

  const toggleStudentInNewClass = (uid: string) => {
    setSelectedStudentUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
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
                <TextInput
                  value={timeRange}
                  onChangeText={setTimeRange}
                  placeholder="Contoh: 08:00 - 10:30 WIB"
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.input}
                />

                {labs.length > 0 && (
                  <>
                    <Text style={styles.inputLabel}>
                      Pilih Lokasi Laboratorium (untuk Validasi GPS)
                    </Text>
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

                <Text style={styles.sectionMiniTitle}>Tambah Kelas Baru</Text>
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
                <TextInput
                  value={newClassRoom}
                  onChangeText={setNewClassRoom}
                  placeholder="Ruang Lab"
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.input}
                />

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
                  onPress={handleCreateClass}
                  disabled={saving}
                  style={styles.saveModalBtn}>
                  <Text style={styles.saveModalBtnText}>Tambah Kelas</Text>
                </Pressable>

                <Text style={[styles.sectionMiniTitle, { marginTop: 10 }]}>
                  Daftar Kelas Tersimpan ({classes.length})
                </Text>
                {classes.length === 0 ? (
                  <Text style={styles.emptyClassText}>
                    Belum ada data kelas di Firestore.
                  </Text>
                ) : (
                  classes.map((cls) => (
                    <View key={cls.id} style={styles.classItemCard}>
                      <View style={styles.classItemInfo}>
                        <Text style={styles.classItemTitle}>
                          {cls.name} — {cls.courseName}
                        </Text>
                        <Text style={styles.classItemMeta}>
                          {cls.labRoom} • {cls.studentUids.length} peserta
                        </Text>
                      </View>
                      <Pressable onPress={() => removeClass(cls.id)}>
                        <Ionicons
                          name="trash-outline"
                          size={18}
                          color={LabColors.danger}
                        />
                      </Pressable>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>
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
