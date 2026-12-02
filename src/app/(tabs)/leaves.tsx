import { Ionicons } from '@expo/vector-icons';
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
import { LabColors } from '@/constants/labsyncTheme';
import { useLabSync } from '@/context/LabSyncContext';
import { LeaveRequest, LeaveStatus } from '@/types/labsync';

type LeaveFilter = 'semua' | LeaveStatus;

const LEAVE_STATUS_STYLE: Record<
  LeaveStatus,
  { label: string; bg: string; color: string }
> = {
  menunggu: {
    label: 'Menunggu',
    bg: LabColors.warningBg,
    color: LabColors.warning,
  },
  disetujui: {
    label: 'Disetujui',
    bg: LabColors.successBg,
    color: LabColors.success,
  },
  ditolak: {
    label: 'Ditolak',
    bg: LabColors.dangerBg,
    color: LabColors.danger,
  },
};

export default function LeavesScreen() {
  const {
    currentUser,
    sessions,
    leaveRequests,
    submitLeaveRequest,
    decideLeaveRequest,
  } = useLabSync();

  const [filter, setFilter] = useState<LeaveFilter>('semua');

  // Form Pengajuan Izin (Praktikan)
  const [applyModalVisible, setApplyModalVisible] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [reason, setReason] = useState('');
  const [applyError, setApplyError] = useState<string | null>(null);
  const [submittingLeave, setSubmittingLeave] = useState(false);

  // Feedback Hasil Pengajuan + AI
  const [feedbackModal, setFeedbackModal] = useState<{
    visible: boolean;
    message: string;
    category?: string;
    aiOk?: boolean;
  }>({ visible: false, message: '' });

  // Modal Keputusan Asisten
  const [reviewTarget, setReviewTarget] = useState<{
    request: LeaveRequest;
    decision: 'disetujui' | 'ditolak';
  } | null>(null);
  const [decisionNote, setDecisionNote] = useState('');
  const [reviewing, setReviewing] = useState(false);

  if (!currentUser) return null;

  const isAssistant =
    currentUser.role === 'aslab' || currentUser.role === 'asprak';
  const filteredRequests = leaveRequests.filter((item) =>
    filter === 'semua' ? true : item.status === filter
  );

  const openApplyModal = () => {
    setSelectedSessionId(sessions[0]?.id ?? '');
    setReason('');
    setApplyError(null);
    setApplyModalVisible(true);
  };

  const handleSubmitLeave = async () => {
    setApplyError(null);
    if (!selectedSessionId) {
      setApplyError('Pilih sesi praktikum terlebih dahulu.');
      return;
    }
    if (reason.trim().length < 5) {
      setApplyError('Tuliskan alasan ketidakhadiran minimal 5 karakter.');
      return;
    }

    setSubmittingLeave(true);
    const result = await submitLeaveRequest(selectedSessionId, reason);
    setSubmittingLeave(false);

    if (!result.ok) {
      setApplyError(result.message);
      return;
    }

    setApplyModalVisible(false);
    setFeedbackModal({
      visible: true,
      message: result.message,
      category: result.aiClassification?.category,
      aiOk: result.aiClassification?.status === 'berhasil',
    });
  };

  const handleConfirmDecision = async () => {
    if (!reviewTarget) return;
    setReviewing(true);
    await decideLeaveRequest(
      reviewTarget.request.id,
      reviewTarget.decision,
      decisionNote
    );
    setReviewing(false);
    setReviewTarget(null);
    setDecisionNote('');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <RoleHeaderBar />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.headerBlock}>
          <Text style={styles.pageTitle}>
            {isAssistant ? 'Pemeriksaan Izin Praktikan' : 'Pengajuan Izin Saya'}
          </Text>
          <Text style={styles.pageSubtitle}>
            {isAssistant
              ? 'Periksa alasan izin dan hasil klasifikasi AI, lalu tentukan persetujuan secara manual.'
              : 'Ajukan izin ketidakhadiran. Alasan akan diklasifikasikan oleh AI sebagai informasi pendukung bagi asisten.'}
          </Text>
        </View>

        {!isAssistant && (
          <Pressable
            onPress={openApplyModal}
            disabled={sessions.length === 0}
            style={({ pressed }) => [
              styles.applyBtn,
              sessions.length === 0 && styles.disabledBtn,
              pressed && styles.pressed,
            ]}>
            <Ionicons name="add-circle" size={18} color="#FFFFFF" />
            <Text style={styles.applyBtnText}>Ajukan Izin Baru</Text>
          </Pressable>
        )}

        {/* Filter Status */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {(['semua', 'menunggu', 'disetujui', 'ditolak'] as LeaveFilter[]).map(
            (key) => {
              const active = filter === key;
              const labelMap: Record<LeaveFilter, string> = {
                semua: 'Semua',
                menunggu: 'Menunggu',
                disetujui: 'Disetujui',
                ditolak: 'Ditolak',
              };
              return (
                <Pressable
                  key={key}
                  onPress={() => setFilter(key)}
                  style={[
                    styles.filterChip,
                    active && styles.filterChipActive,
                  ]}>
                  <Text
                    style={[
                      styles.filterChipText,
                      active && styles.filterChipTextActive,
                    ]}>
                    {labelMap[key]}
                  </Text>
                </Pressable>
              );
            }
          )}
        </ScrollView>

        {filteredRequests.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="document-text-outline"
              size={40}
              color={LabColors.textMuted}
            />
            <Text style={styles.emptyTitle}>Belum Ada Pengajuan Izin</Text>
            <Text style={styles.emptyDesc}>
              {isAssistant
                ? 'Belum ada pengajuan izin praktikan pada kategori filter ini.'
                : 'Anda belum pernah mengajukan izin ketidakhadiran.'}
            </Text>
          </View>
        ) : (
          filteredRequests.map((item) => {
            const statusStyle = LEAVE_STATUS_STYLE[item.status];
            const aiOk = item.aiClassification?.status === 'berhasil';

            return (
              <View key={item.id} style={styles.leaveCard}>
                <View style={styles.cardTopRow}>
                  <View style={styles.courseWrap}>
                    <Text style={styles.courseTitle}>{item.courseName}</Text>
                    <Text style={styles.courseMeta}>
                      Kelas {item.className} • {item.scheduleDate}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: statusStyle.bg },
                    ]}>
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: statusStyle.color },
                      ]}>
                      {statusStyle.label}
                    </Text>
                  </View>
                </View>

                {isAssistant && (
                  <View style={styles.studentRow}>
                    <Ionicons
                      name="person-circle-outline"
                      size={16}
                      color={LabColors.textSecondary}
                    />
                    <Text style={styles.studentText}>
                      {item.studentName} (NIM {item.studentNim})
                    </Text>
                  </View>
                )}

                <View style={styles.reasonBox}>
                  <Text style={styles.reasonLabel}>Alasan Ketidakhadiran:</Text>
                  <Text style={styles.reasonText}>{item.reason}</Text>
                </View>

                {/* Info Klasifikasi AI (Pendukung, bukan penentu) */}
                <View
                  style={[
                    styles.aiBox,
                    aiOk ? styles.aiBoxOk : styles.aiBoxFallback,
                  ]}>
                  <Ionicons
                    name={aiOk ? 'sparkles' : 'cloud-offline-outline'}
                    size={15}
                    color={aiOk ? LabColors.primaryDark : LabColors.warning}
                  />
                  <View style={styles.aiTextWrap}>
                    <Text
                      style={[
                        styles.aiLabel,
                        {
                          color: aiOk
                            ? LabColors.primaryDark
                            : LabColors.warning,
                        },
                      ]}>
                      Prediksi Kategori AI: {item.aiClassification.category}
                      {typeof item.aiClassification.confidence === 'number'
                        ? ` (${Math.round(
                            item.aiClassification.confidence * 100
                          )}%)`
                        : ''}
                    </Text>
                    {item.aiClassification.errorMessage && (
                      <Text style={styles.aiSubError}>
                        {item.aiClassification.errorMessage}
                      </Text>
                    )}
                  </View>
                </View>

                {item.status === 'disetujui' && (
                  <View style={styles.excusedPill}>
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={14}
                      color={LabColors.success}
                    />
                    <Text style={styles.excusedText}>
                      Excused Absence • Bebas Denda Keterlambatan
                    </Text>
                  </View>
                )}

                {item.decisionNote && (
                  <View style={styles.decisionBox}>
                    <Text style={styles.decisionLabel}>
                      Catatan Asisten ({item.reviewedByName ?? 'Asisten'}):
                    </Text>
                    <Text style={styles.decisionText}>{item.decisionNote}</Text>
                  </View>
                )}

                {isAssistant && item.status === 'menunggu' && (
                  <View style={styles.actionRow}>
                    <Pressable
                      onPress={() => {
                        setDecisionNote('');
                        setReviewTarget({ request: item, decision: 'ditolak' });
                      }}
                      style={styles.rejectBtn}>
                      <Ionicons
                        name="close-circle-outline"
                        size={16}
                        color={LabColors.danger}
                      />
                      <Text style={styles.rejectBtnText}>Tolak</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setDecisionNote('');
                        setReviewTarget({
                          request: item,
                          decision: 'disetujui',
                        });
                      }}
                      style={styles.approveBtn}>
                      <Ionicons
                        name="checkmark-circle-outline"
                        size={16}
                        color="#FFFFFF"
                      />
                      <Text style={styles.approveBtnText}>Setujui</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Modal Form Ajukan Izin (Praktikan) */}
      <Modal
        animationType="slide"
        transparent
        visible={applyModalVisible}
        onRequestClose={() => setApplyModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Form Pengajuan Izin</Text>
              <Pressable onPress={() => setApplyModalVisible(false)}>
                <Ionicons name="close" size={22} color={LabColors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.formStack}>
                {applyError && (
                  <Text style={styles.formErrorText}>{applyError}</Text>
                )}

                <Text style={styles.inputLabel}>Pilih Sesi Praktikum</Text>
                <View style={styles.sessionSelectWrap}>
                  {sessions.map((s) => {
                    const selected = s.id === selectedSessionId;
                    return (
                      <Pressable
                        key={s.id}
                        onPress={() => setSelectedSessionId(s.id)}
                        style={[
                          styles.sessionOption,
                          selected && styles.sessionOptionActive,
                        ]}>
                        <Text
                          style={[
                            styles.sessionOptionTitle,
                            selected && styles.sessionOptionTitleActive,
                          ]}>
                          {s.courseName} ({s.className})
                        </Text>
                        <Text style={styles.sessionOptionMeta}>
                          {s.scheduleDate} • {s.timeRange}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.inputLabel}>Alasan Ketidakhadiran</Text>
                <TextInput
                  value={reason}
                  onChangeText={setReason}
                  multiline
                  numberOfLines={4}
                  placeholder="Jelaskan alasan Anda tidak dapat mengikuti sesi praktikum..."
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.textArea}
                />

                <Pressable
                  onPress={handleSubmitLeave}
                  disabled={submittingLeave}
                  style={styles.submitLeaveBtn}>
                  {submittingLeave ? (
                    <View style={styles.loadingBtnRow}>
                      <ActivityIndicator color="#FFFFFF" size="small" />
                      <Text style={styles.submitLeaveBtnText}>
                        Memproses AI & Menyimpan...
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.submitLeaveBtnText}>
                      Kirim Pengajuan Izin
                    </Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal Feedback Pengajuan + Hasil AI */}
      <Modal
        animationType="fade"
        transparent
        visible={feedbackModal.visible}
        onRequestClose={() =>
          setFeedbackModal((prev) => ({ ...prev, visible: false }))
        }>
        <View style={styles.centerBackdrop}>
          <View style={styles.centerBox}>
            <Ionicons
              name="checkmark-circle"
              size={44}
              color={LabColors.success}
              style={{ alignSelf: 'center' }}
            />
            <Text style={[styles.modalTitle, { textAlign: 'center' }]}>
              Pengajuan Izin Terkirim
            </Text>
            <Text style={[styles.modalDesc, { textAlign: 'center' }]}>
              {feedbackModal.message}
            </Text>
            {feedbackModal.category && (
              <View style={styles.aiSummaryPill}>
                <Text style={styles.aiSummaryText}>
                  Kategori AI: {feedbackModal.category}
                </Text>
              </View>
            )}
            <Pressable
              onPress={() =>
                setFeedbackModal((prev) => ({ ...prev, visible: false }))
              }
              style={styles.confirmBtn}>
              <Text style={styles.submitLeaveBtnText}>Tutup</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal Keputusan Asisten */}
      <Modal
        animationType="fade"
        transparent
        visible={Boolean(reviewTarget)}
        onRequestClose={() => setReviewTarget(null)}>
        <View style={styles.centerBackdrop}>
          <View style={styles.centerBox}>
            <Text style={styles.modalTitle}>
              {reviewTarget?.decision === 'disetujui'
                ? 'Setujui Pengajuan Izin?'
                : 'Tolak Pengajuan Izin?'}
            </Text>
            <Text style={styles.modalDesc}>
              Praktikan: {reviewTarget?.request.studentName} •{' '}
              {reviewTarget?.request.courseName}
            </Text>

            <Text style={styles.inputLabel}>Catatan Keputusan (Opsional)</Text>
            <TextInput
              value={decisionNote}
              onChangeText={setDecisionNote}
              placeholder="Contoh: Silakan susul modul minggu depan"
              placeholderTextColor={LabColors.textMuted}
              style={styles.input}
            />

            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => setReviewTarget(null)}
                style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Batal</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirmDecision}
                disabled={reviewing}
                style={[
                  styles.confirmDecisionBtn,
                  {
                    backgroundColor:
                      reviewTarget?.decision === 'disetujui'
                        ? LabColors.success
                        : LabColors.danger,
                  },
                ]}>
                {reviewing ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.submitLeaveBtnText}>
                    {reviewTarget?.decision === 'disetujui'
                      ? 'Setujui'
                      : 'Tolak'}
                  </Text>
                )}
              </Pressable>
            </View>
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
  headerBlock: {
    gap: 4,
  },
  pageTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  pageSubtitle: {
    fontSize: 13,
    color: LabColors.textSecondary,
    lineHeight: 18,
  },
  applyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: LabColors.studentAccent,
    paddingVertical: 12,
    borderRadius: 12,
  },
  disabledBtn: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.85,
  },
  applyBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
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
  leaveCard: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  courseWrap: {
    flex: 1,
    gap: 2,
  },
  courseTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  courseMeta: {
    fontSize: 12,
    color: LabColors.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  studentText: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.textPrimary,
  },
  reasonBox: {
    backgroundColor: LabColors.background,
    padding: 11,
    borderRadius: 10,
    gap: 3,
  },
  reasonLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: LabColors.textMuted,
  },
  reasonText: {
    fontSize: 13,
    color: LabColors.textPrimary,
    lineHeight: 19,
  },
  aiBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    borderRadius: 10,
  },
  aiBoxOk: {
    backgroundColor: LabColors.primaryLight,
  },
  aiBoxFallback: {
    backgroundColor: LabColors.warningBg,
  },
  aiTextWrap: {
    flex: 1,
    gap: 2,
  },
  aiLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  aiSubError: {
    fontSize: 11,
    color: LabColors.textSecondary,
  },
  decisionBox: {
    backgroundColor: LabColors.surfaceMuted,
    padding: 10,
    borderRadius: 10,
    gap: 2,
  },
  decisionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: LabColors.textSecondary,
  },
  decisionText: {
    fontSize: 12,
    color: LabColors.textPrimary,
  },
  excusedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: LabColors.successBg,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  excusedText: {
    fontSize: 11,
    fontWeight: '700',
    color: LabColors.success,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: LabColors.danger,
    backgroundColor: LabColors.dangerBg,
  },
  rejectBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: LabColors.danger,
  },
  approveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: LabColors.success,
  },
  approveBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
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
    paddingBottom: 10,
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
  sessionSelectWrap: {
    gap: 8,
  },
  sessionOption: {
    padding: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: LabColors.border,
    backgroundColor: LabColors.background,
    gap: 2,
  },
  sessionOptionActive: {
    borderColor: LabColors.studentAccent,
    backgroundColor: LabColors.studentLight,
  },
  sessionOptionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.textPrimary,
  },
  sessionOptionTitleActive: {
    color: LabColors.primaryDark,
  },
  sessionOptionMeta: {
    fontSize: 11,
    color: LabColors.textSecondary,
  },
  textArea: {
    borderWidth: 1,
    borderColor: LabColors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: LabColors.textPrimary,
    backgroundColor: LabColors.background,
    minHeight: 96,
    textAlignVertical: 'top',
  },
  submitLeaveBtn: {
    backgroundColor: LabColors.studentAccent,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  loadingBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitLeaveBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  centerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  centerBox: {
    backgroundColor: LabColors.surface,
    borderRadius: 18,
    padding: 20,
    gap: 12,
  },
  aiSummaryPill: {
    alignSelf: 'center',
    backgroundColor: LabColors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  aiSummaryText: {
    fontSize: 12,
    fontWeight: '800',
    color: LabColors.primaryDark,
  },
  confirmBtn: {
    backgroundColor: LabColors.primary,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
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
  confirmDecisionBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
});
