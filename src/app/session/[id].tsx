import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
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
import QRCode from 'react-native-qrcode-svg';

import { RoleHeaderBar } from '@/components/RoleHeaderBar';
import { StatusBadge } from '@/components/StatusBadge';
import { LabColors } from '@/constants/labsyncTheme';
import { useLabSync } from '@/context/LabSyncContext';

export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const {
    currentUser,
    sessions,
    openSession,
    closeSession,
    getSessionAttendance,
    hasStudentCheckedIn,
  } = useLabSync();

  const session = sessions.find((item) => item.id === id);

  const [openModalVisible, setOpenModalVisible] = useState(false);
  const [closeModalVisible, setCloseModalVisible] = useState(false);
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [sessionCodeInput, setSessionCodeInput] = useState('LAB-01');
  const [busyAction, setBusyAction] = useState(false);

  const [feedbackModal, setFeedbackModal] = useState<{
    visible: boolean;
    success: boolean;
    message: string;
  }>({
    visible: false,
    success: true,
    message: '',
  });

  if (!currentUser) {
    return null;
  }

  if (!session) {
    return (
      <View style={styles.notFoundContainer}>
        <Ionicons
          name="alert-circle-outline"
          size={44}
          color={LabColors.textMuted}
        />
        <Text style={styles.notFoundTitle}>Sesi Tidak Ditemukan</Text>
        <Text style={styles.notFoundDesc}>
          Data sesi praktikum tidak tersedia atau telah dihapus dari Firestore.
        </Text>
      </View>
    );
  }

  const isAssistant =
    currentUser.role === 'aslab' || currentUser.role === 'asprak';
  const sessionAttendance = getSessionAttendance(session.id);
  const existingRecord = hasStudentCheckedIn(session.id, currentUser.uid);

  const handleConfirmOpenSession = async () => {
    setBusyAction(true);
    const res = await openSession(session.id, sessionCodeInput);
    setBusyAction(false);
    setOpenModalVisible(false);
    if (!res.ok) {
      setFeedbackModal({ visible: true, success: false, message: res.message });
    }
  };

  const handleConfirmCloseSession = async () => {
    setBusyAction(true);
    const res = await closeSession(session.id);
    setBusyAction(false);
    setCloseModalVisible(false);
    if (!res.ok) {
      setFeedbackModal({ visible: true, success: false, message: res.message });
    }
  };

  return (
    <View style={styles.container}>
      <RoleHeaderBar />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.topBadgeRow}>
            <View style={styles.classPill}>
              <Text style={styles.classPillText}>
                Kelas {session.className}
              </Text>
            </View>
            <StatusBadge status={session.status} />
          </View>

          <Text style={styles.courseTitle}>{session.courseName}</Text>
          <Text style={styles.moduleSubtitle}>{session.moduleTitle}</Text>

          <View style={styles.infoList}>
            <View style={styles.infoRow}>
              <Ionicons
                name="time-outline"
                size={16}
                color={LabColors.textSecondary}
              />
              <Text style={styles.infoText}>
                {session.scheduleDate} • {session.timeRange}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Ionicons
                name="location-outline"
                size={16}
                color={LabColors.textSecondary}
              />
              <Text style={styles.infoText}>{session.room}</Text>
            </View>
            <View style={styles.infoRow}>
              <Ionicons
                name="person-outline"
                size={16}
                color={LabColors.textSecondary}
              />
              <Text style={styles.infoText}>
                Asisten: {session.assistantName}
              </Text>
            </View>
            {Boolean(session.sessionCode) && (
              <View style={styles.infoRow}>
                <Ionicons
                  name="key-outline"
                  size={16}
                  color={LabColors.primary}
                />
                <Text
                  style={[
                    styles.infoText,
                    { color: LabColors.primary, fontWeight: '700' },
                  ]}>
                  Kode Sesi: {session.sessionCode}
                </Text>
              </View>
            )}
            {Boolean(session.openedAt) && (
              <View style={styles.infoRow}>
                <Ionicons
                  name="play-circle-outline"
                  size={16}
                  color={LabColors.success}
                />
                <Text style={styles.infoText}>
                  Dibuka pukul {session.openedAt}
                </Text>
              </View>
            )}
            {Boolean(session.closedAt) && (
              <View style={styles.infoRow}>
                <Ionicons
                  name="lock-closed-outline"
                  size={16}
                  color={LabColors.neutral}
                />
                <Text style={styles.infoText}>
                  Ditutup pukul {session.closedAt}
                </Text>
              </View>
            )}
          </View>
        </View>

        {isAssistant ? (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                Pengelolaan Sesi (Asisten)
              </Text>
              <Text style={styles.sectionDesc}>
                Status sesi tersinkron secara real-time melalui Cloud Firestore.
              </Text>

              {session.status === 'belum_dibuka' && (
                <Pressable
                  onPress={() => {
                    setSessionCodeInput(session.sessionCode || 'LAB-01');
                    setOpenModalVisible(true);
                  }}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: LabColors.assistantAccent },
                    pressed && styles.pressed,
                  ]}>
                  <Ionicons name="lock-open-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Buka Sesi Praktikum</Text>
                </Pressable>
              )}

              {session.status === 'dibuka' && (
                <View style={styles.assistantOpenActions}>
                  <Pressable
                    onPress={() => setQrModalVisible(true)}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      { backgroundColor: LabColors.primary },
                      pressed && styles.pressed,
                    ]}>
                    <Ionicons name="qr-code-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>
                      Tampilkan QR Code Presensi
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setCloseModalVisible(true)}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      { backgroundColor: LabColors.danger },
                      pressed && styles.pressed,
                    ]}>
                    <Ionicons
                      name="lock-closed-outline"
                      size={18}
                      color="#FFFFFF"
                    />
                    <Text style={styles.primaryBtnText}>
                      Tutup Sesi Praktikum
                    </Text>
                  </Pressable>
                </View>
              )}

              {session.status === 'ditutup' && (
                <View style={styles.closedBanner}>
                  <Ionicons
                    name="checkmark-done-circle-outline"
                    size={20}
                    color={LabColors.neutral}
                  />
                  <Text style={styles.closedBannerText}>
                    Sesi telah ditutup. Presensi tidak lagi diterima.
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.card}>
              <View style={styles.recapHeader}>
                <Text style={styles.sectionTitle}>
                  Rekap Kehadiran Real-Time
                </Text>
                <View style={styles.countPill}>
                  <Text style={styles.countPillText}>
                    {sessionAttendance.length} Hadir
                  </Text>
                </View>
              </View>

              {sessionAttendance.length === 0 ? (
                <View style={styles.emptyRecapBox}>
                  <Ionicons
                    name="people-outline"
                    size={32}
                    color={LabColors.textMuted}
                  />
                  <Text style={styles.emptyRecapTitle}>
                    Belum Ada Praktikan yang Hadir
                  </Text>
                  <Text style={styles.emptyRecapDesc}>
                    Daftar kehadiran akan langsung muncul ketika praktikan
                    melakukan presensi.
                  </Text>
                </View>
              ) : (
                <View style={styles.recapList}>
                  {sessionAttendance.map((record, index) => (
                    <View key={record.id} style={styles.recapItem}>
                      <View style={styles.recapItemTop}>
                        <Text style={styles.recapIndex}>{index + 1}.</Text>
                        <View style={styles.recapStudentInfo}>
                          <Text style={styles.recapStudentName}>
                            {record.studentName}
                          </Text>
                          <Text style={styles.recapStudentMeta}>
                            NIM {record.studentNim} • {record.recordedAt}
                          </Text>
                        </View>
                        <Ionicons
                          name="checkmark-circle"
                          size={18}
                          color={LabColors.success}
                        />
                      </View>
                      <Text style={styles.recapNote}>
                        {record.punctualityStatus === 'terlambat'
                          ? `Terlambat ${record.lateMinutes} mnt`
                          : 'Tepat Waktu'}{' '}
                        • Catatan: {record.note}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </>
        ) : (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Presensi Praktikan</Text>

            {existingRecord ? (
              <View style={styles.alreadyCheckedInBox}>
                <View style={styles.alreadyHeader}>
                  <Ionicons
                    name="checkmark-circle"
                    size={26}
                    color={LabColors.success}
                  />
                  <View style={styles.alreadyTextWrap}>
                    <Text style={styles.alreadyTitle}>
                      Presensi Sudah Tercatat
                    </Text>
                    <Text style={styles.alreadyTime}>
                      Waktu hadir: {existingRecord.recordedAt}
                    </Text>
                  </View>
                </View>
                <Text style={styles.alreadyNote}>
                  Catatan: {existingRecord.note}
                </Text>
                <View style={styles.duplicateGuardNotice}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={15}
                    color={LabColors.success}
                  />
                  <Text style={styles.duplicateGuardText}>
                    Presensi tersimpan di Firestore dan terkunci untuk mencegah
                    duplikasi.
                  </Text>
                </View>
              </View>
            ) : session.status === 'belum_dibuka' ? (
              <View style={styles.lockedBox}>
                <Ionicons
                  name="time-outline"
                  size={34}
                  color={LabColors.warning}
                />
                <Text style={styles.lockedTitle}>Sesi Belum Dibuka</Text>
                <Text style={styles.lockedDesc}>
                  Asisten belum membuka sesi praktikum ini. Tampilan akan
                  otomatis terbuka saat asisten membuka sesi.
                </Text>
              </View>
            ) : session.status === 'ditutup' ? (
              <View style={styles.closedStudentBox}>
                <Ionicons
                  name="lock-closed-outline"
                  size={34}
                  color={LabColors.neutral}
                />
                <Text style={styles.lockedTitle}>Sesi Sudah Ditutup</Text>
                <Text style={styles.lockedDesc}>
                  Sesi praktikum ini telah ditutup oleh asisten.
                </Text>
              </View>
            ) : (
              <View style={styles.formContainer}>
                <Text style={styles.sectionDesc}>
                  Sesi sedang dibuka. Lanjutkan ke halaman presensi untuk
                  memvalidasi lokasi GPS Anda terhadap radius laboratorium.
                </Text>
                <Pressable
                  onPress={() =>
                    router.push(
                      `/checkin/${session.id}` as Parameters<
                        typeof router.push
                      >[0]
                    )
                  }
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: LabColors.studentAccent },
                    pressed && styles.pressed,
                  ]}>
                  <Ionicons
                    name="navigate-circle-outline"
                    size={18}
                    color="#FFFFFF"
                  />
                  <Text style={styles.primaryBtnText}>
                    Buka Halaman Presensi
                  </Text>
                </Pressable>
              </View>
            )}

            {!existingRecord && (
              <Pressable
                onPress={() => router.push('/(tabs)/leaves')}
                style={styles.leaveShortcutBtn}>
                <Ionicons
                  name="document-text-outline"
                  size={16}
                  color={LabColors.primary}
                />
                <Text style={styles.leaveShortcutText}>
                  Berhalangan Hadir? Ajukan Izin di Tab Izin
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>

      {/* Modal Konfirmasi Buka Sesi */}
      <Modal
        animationType="fade"
        transparent
        visible={openModalVisible}
        onRequestClose={() => setOpenModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Buka Sesi Praktikum?</Text>
            <Text style={styles.modalDesc}>
              Setelah dibuka, praktikan dapat melakukan presensi untuk{' '}
              {session.courseName} ({session.className}).
            </Text>

            <Text style={styles.formLabel}>Kode Sesi</Text>
            <TextInput
              value={sessionCodeInput}
              onChangeText={setSessionCodeInput}
              autoCapitalize="characters"
              placeholder="Contoh: LAB-01"
              placeholderTextColor={LabColors.textMuted}
              style={styles.textInput}
            />

            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => setOpenModalVisible(false)}
                style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Batal</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirmOpenSession}
                disabled={busyAction}
                style={[
                  styles.confirmBtn,
                  { backgroundColor: LabColors.assistantAccent },
                ]}>
                {busyAction ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.confirmBtnText}>Buka Sesi</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Konfirmasi Tutup Sesi */}
      <Modal
        animationType="fade"
        transparent
        visible={closeModalVisible}
        onRequestClose={() => setCloseModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Tutup Sesi Praktikum?</Text>
            <Text style={styles.modalDesc}>
              Sesi {session.courseName} ({session.className}) akan ditutup.
              Total tercatat saat ini: {sessionAttendance.length} praktikan.
            </Text>

            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => setCloseModalVisible(false)}
                style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Batal</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirmCloseSession}
                disabled={busyAction}
                style={[
                  styles.confirmBtn,
                  { backgroundColor: LabColors.danger },
                ]}>
                {busyAction ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.confirmBtnText}>Tutup Sesi</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal QR Code Presensi (Asprak/Aslab) */}
      <Modal
        animationType="fade"
        transparent
        visible={qrModalVisible}
        onRequestClose={() => setQrModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={[styles.modalTitle, { textAlign: 'center' }]}>
              QR Code Presensi Sesi
            </Text>
            <Text style={[styles.modalDesc, { textAlign: 'center' }]}>
              {session.courseName} ({session.className}) • Kode:{' '}
              {session.sessionCode || 'LAB-01'}
            </Text>
            <View style={styles.qrWrapper}>
              <QRCode
                value={JSON.stringify({
                  app: 'labsync',
                  sessionId: session.id,
                  code: session.sessionCode || 'LAB-01',
                })}
                size={200}
              />
            </View>
            <Text style={styles.qrHint}>
              Praktikan dapat memindai QR ini melalui halaman Presensi (tetap
              memerlukan validasi radius GPS).
            </Text>
            <Pressable
              onPress={() => setQrModalVisible(false)}
              style={[
                styles.confirmBtn,
                { backgroundColor: LabColors.primary },
              ]}>
              <Text style={styles.confirmBtnText}>Tutup QR Code</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal Feedback */}
      <Modal
        animationType="fade"
        transparent
        visible={feedbackModal.visible}
        onRequestClose={() =>
          setFeedbackModal((prev) => ({ ...prev, visible: false }))
        }>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <View style={styles.feedbackIconWrap}>
              <Ionicons
                name={
                  feedbackModal.success ? 'checkmark-circle' : 'alert-circle'
                }
                size={46}
                color={
                  feedbackModal.success ? LabColors.success : LabColors.danger
                }
              />
            </View>
            <Text style={[styles.modalTitle, { textAlign: 'center' }]}>
              {feedbackModal.success ? 'Berhasil' : 'Terjadi Kesalahan'}
            </Text>
            <Text style={[styles.modalDesc, { textAlign: 'center' }]}>
              {feedbackModal.message}
            </Text>

            <Pressable
              onPress={() =>
                setFeedbackModal((prev) => ({ ...prev, visible: false }))
              }
              style={[
                styles.confirmBtn,
                {
                  backgroundColor: feedbackModal.success
                    ? LabColors.success
                    : LabColors.primary,
                  marginTop: 6,
                },
              ]}>
              <Text style={styles.confirmBtnText}>Mengerti</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: LabColors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  notFoundContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  notFoundTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  notFoundDesc: {
    fontSize: 13,
    color: LabColors.textMuted,
    textAlign: 'center',
  },
  card: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 10,
  },
  topBadgeRow: {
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
  courseTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  moduleSubtitle: {
    fontSize: 13,
    color: LabColors.textSecondary,
  },
  infoList: {
    gap: 7,
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: LabColors.border,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    fontSize: 13,
    color: LabColors.textSecondary,
    flex: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  sectionDesc: {
    fontSize: 13,
    color: LabColors.textSecondary,
    lineHeight: 18,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 4,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
  },
  assistantOpenActions: {
    gap: 8,
  },
  qrWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  qrHint: {
    fontSize: 11,
    color: LabColors.textMuted,
    textAlign: 'center',
    lineHeight: 16,
  },
  closedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: LabColors.surfaceMuted,
    padding: 12,
    borderRadius: 12,
  },
  closedBannerText: {
    fontSize: 13,
    color: LabColors.textSecondary,
    flex: 1,
  },
  recapHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  countPill: {
    backgroundColor: LabColors.assistantLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.assistantAccent,
  },
  emptyRecapBox: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 12,
    backgroundColor: LabColors.background,
    borderRadius: 12,
    gap: 6,
  },
  emptyRecapTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: LabColors.textPrimary,
  },
  emptyRecapDesc: {
    fontSize: 12,
    color: LabColors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
  recapList: {
    gap: 8,
  },
  recapItem: {
    backgroundColor: LabColors.background,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  recapItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recapIndex: {
    fontSize: 13,
    fontWeight: '800',
    color: LabColors.textSecondary,
  },
  recapStudentInfo: {
    flex: 1,
  },
  recapStudentName: {
    fontSize: 14,
    fontWeight: '700',
    color: LabColors.textPrimary,
  },
  recapStudentMeta: {
    fontSize: 12,
    color: LabColors.textSecondary,
  },
  recapNote: {
    fontSize: 12,
    color: LabColors.textSecondary,
    paddingLeft: 20,
  },
  alreadyCheckedInBox: {
    backgroundColor: LabColors.successBg,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  alreadyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  alreadyTextWrap: {
    flex: 1,
  },
  alreadyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: LabColors.success,
  },
  alreadyTime: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.success,
  },
  alreadyNote: {
    fontSize: 13,
    color: LabColors.textPrimary,
  },
  duplicateGuardNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(21, 128, 61, 0.2)',
  },
  duplicateGuardText: {
    fontSize: 12,
    color: LabColors.success,
    fontWeight: '600',
    flex: 1,
  },
  lockedBox: {
    alignItems: 'center',
    padding: 20,
    backgroundColor: LabColors.warningBg,
    borderRadius: 12,
    gap: 6,
  },
  closedStudentBox: {
    alignItems: 'center',
    padding: 20,
    backgroundColor: LabColors.surfaceMuted,
    borderRadius: 12,
    gap: 6,
  },
  lockedTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  lockedDesc: {
    fontSize: 12,
    color: LabColors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  formContainer: {
    gap: 10,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.textSecondary,
  },
  quickNoteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickNoteChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: LabColors.border,
    backgroundColor: LabColors.background,
  },
  quickNoteChipActive: {
    borderColor: LabColors.studentAccent,
    backgroundColor: LabColors.studentLight,
  },
  quickNoteText: {
    fontSize: 12,
    color: LabColors.textSecondary,
    fontWeight: '600',
  },
  quickNoteTextActive: {
    color: LabColors.primaryDark,
    fontWeight: '700',
  },
  textInput: {
    borderWidth: 1,
    borderColor: LabColors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: LabColors.textPrimary,
    backgroundColor: LabColors.background,
  },
  leaveShortcutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: LabColors.primaryLight,
    marginTop: 4,
  },
  leaveShortcutText: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.primaryDark,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalBox: {
    backgroundColor: LabColors.surface,
    borderRadius: 18,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  modalDesc: {
    fontSize: 13,
    color: LabColors.textSecondary,
    lineHeight: 19,
  },
  previewBox: {
    backgroundColor: LabColors.background,
    padding: 10,
    borderRadius: 10,
    gap: 2,
  },
  previewLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: LabColors.textMuted,
  },
  previewValue: {
    fontSize: 13,
    color: LabColors.textPrimary,
    fontWeight: '600',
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
  confirmBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  confirmBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  feedbackIconWrap: {
    alignItems: 'center',
  },
});
