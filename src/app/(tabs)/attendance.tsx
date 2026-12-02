import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoleHeaderBar } from '@/components/RoleHeaderBar';
import { StatusBadge } from '@/components/StatusBadge';
import { LabColors } from '@/constants/labsyncTheme';
import { useLabSync } from '@/context/LabSyncContext';

export default function AttendanceScreen() {
  const router = useRouter();
  const {
    currentUser,
    sessions,
    getSessionAttendance,
    getStudentAttendance,
  } = useLabSync();

  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    sessions[0]?.id ?? ''
  );

  if (!currentUser) return null;

  const isAssistant =
    currentUser.role === 'aslab' || currentUser.role === 'asprak';
  const activeSession =
    sessions.find((s) => s.id === selectedSessionId) ?? sessions[0];

  const sessionRecords = activeSession
    ? getSessionAttendance(activeSession.id)
    : [];
  const studentRecords = getStudentAttendance(currentUser.uid);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <RoleHeaderBar />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {isAssistant ? (
          <>
            <View style={styles.headerBlock}>
              <Text style={styles.pageTitle}>Rekap Kehadiran Real-Time</Text>
              <Text style={styles.pageSubtitle}>
                Pilih sesi praktikum untuk memantau praktikan yang sudah
                melakukan presensi dari Firestore.
              </Text>
            </View>

            {sessions.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons
                  name="calendar-outline"
                  size={40}
                  color={LabColors.textMuted}
                />
                <Text style={styles.emptyTitle}>Belum Ada Sesi Praktikum</Text>
                <Text style={styles.emptyDesc}>
                  Tambahkan sesi praktikum terlebih dahulu di tab Jadwal.
                </Text>
              </View>
            ) : (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.sessionChipRow}>
                  {sessions.map((session) => {
                    const selected = session.id === activeSession?.id;
                    const count = getSessionAttendance(session.id).length;
                    return (
                      <Pressable
                        key={session.id}
                        onPress={() => setSelectedSessionId(session.id)}
                        style={[
                          styles.sessionChip,
                          selected && styles.sessionChipActive,
                        ]}>
                        <Text
                          style={[
                            styles.sessionChipTitle,
                            selected && styles.sessionChipTextActive,
                          ]}>
                          {session.courseName}
                        </Text>
                        <Text
                          style={[
                            styles.sessionChipMeta,
                            selected && styles.sessionChipTextActive,
                          ]}>
                          Kelas {session.className} • {count} hadir
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {activeSession && (
                  <View style={styles.summaryBanner}>
                    <View style={styles.summaryBannerTop}>
                      <View style={styles.summaryBannerText}>
                        <Text style={styles.bannerCourse}>
                          {activeSession.courseName} ({activeSession.className})
                        </Text>
                        <Text style={styles.bannerTime}>
                          {activeSession.scheduleDate} •{' '}
                          {activeSession.timeRange}
                        </Text>
                      </View>
                      <StatusBadge status={activeSession.status} />
                    </View>

                    <View style={styles.summaryBannerBottom}>
                      <View style={styles.countBadge}>
                        <Ionicons
                          name="people"
                          size={16}
                          color={LabColors.assistantAccent}
                        />
                        <Text style={styles.countBadgeText}>
                          {sessionRecords.length} Praktikan Hadir
                        </Text>
                      </View>

                      <Pressable
                        onPress={() =>
                          router.push(`/session/${activeSession.id}`)
                        }
                        style={styles.manageSessionLink}>
                        <Text style={styles.manageSessionLinkText}>
                          Kelola Sesi
                        </Text>
                        <Ionicons
                          name="arrow-forward"
                          size={15}
                          color={LabColors.primary}
                        />
                      </Pressable>
                    </View>
                  </View>
                )}

                {sessionRecords.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Ionicons
                      name="clipboard-outline"
                      size={40}
                      color={LabColors.textMuted}
                    />
                    <Text style={styles.emptyTitle}>
                      Belum Ada Presensi Tercatat
                    </Text>
                    <Text style={styles.emptyDesc}>
                      {activeSession?.status === 'belum_dibuka'
                        ? 'Sesi ini belum dibuka. Buka sesi agar praktikan dapat melakukan presensi.'
                        : 'Belum ada praktikan yang mengirimkan presensi pada sesi ini.'}
                    </Text>
                  </View>
                ) : (
                  sessionRecords.map((record, index) => (
                    <View key={record.id} style={styles.recordCard}>
                      <View style={styles.recordHeader}>
                        <View style={styles.indexCircle}>
                          <Text style={styles.indexCircleText}>{index + 1}</Text>
                        </View>
                        <View style={styles.recordMain}>
                          <Text style={styles.recordName}>
                            {record.studentName}
                          </Text>
                          <Text style={styles.recordNim}>
                            NIM {record.studentNim} • Kelas {record.className}
                          </Text>
                        </View>
                        <View style={styles.timePill}>
                          <Ionicons
                            name="time-outline"
                            size={13}
                            color={LabColors.success}
                          />
                          <Text style={styles.timePillText}>
                            {record.recordedAt}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.noteBox}>
                        <Text style={styles.noteLabel}>
                          {record.punctualityStatus === 'terlambat'
                            ? `Terlambat (${record.lateMinutes} mnt)`
                            : 'Tepat Waktu'}{' '}
                          • Catatan:
                        </Text>
                        <Text style={styles.noteText}>{record.note}</Text>
                      </View>
                    </View>
                  ))
                )}
              </>
            )}
          </>
        ) : (
          <>
            <View style={styles.headerBlock}>
              <Text style={styles.pageTitle}>Catatan Kehadiran Saya</Text>
              <Text style={styles.pageSubtitle}>
                Riwayat presensi tersimpan permanen untuk {currentUser.name}.
              </Text>
            </View>

            <View style={styles.studentStatCard}>
              <View style={styles.studentStatIcon}>
                <Ionicons
                  name="checkmark-done-circle"
                  size={26}
                  color={LabColors.studentAccent}
                />
              </View>
              <View style={styles.studentStatTextWrap}>
                <Text style={styles.studentStatValue}>
                  {studentRecords.length} Sesi Tercatat
                </Text>
                <Text style={styles.studentStatLabel}>
                  NIM {currentUser.identifier}
                </Text>
              </View>
            </View>

            {studentRecords.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons
                  name="document-text-outline"
                  size={40}
                  color={LabColors.textMuted}
                />
                <Text style={styles.emptyTitle}>
                  Belum Ada Catatan Kehadiran
                </Text>
                <Text style={styles.emptyDesc}>
                  Anda belum melakukan presensi pada sesi praktikum mana pun.
                  Buka jadwal untuk memilih sesi yang sedang dibuka.
                </Text>
                <Pressable
                  onPress={() => router.push('/')}
                  style={styles.primaryActionBtn}>
                  <Text style={styles.primaryActionBtnText}>
                    Lihat Jadwal Praktikum
                  </Text>
                </Pressable>
              </View>
            ) : (
              studentRecords.map((record) => {
                const session = sessions.find((s) => s.id === record.sessionId);
                return (
                  <Pressable
                    key={record.id}
                    onPress={() =>
                      session && router.push(`/session/${session.id}`)
                    }
                    style={styles.recordCard}>
                    <View style={styles.studentRecordTop}>
                      <View style={styles.recordMain}>
                        <Text style={styles.recordName}>
                          {session?.courseName ?? 'Sesi Praktikum'}
                        </Text>
                        <Text style={styles.recordNim}>
                          {session?.moduleTitle ?? ''}
                        </Text>
                      </View>
                      <View style={styles.timePill}>
                        <Ionicons
                          name="checkmark-circle"
                          size={13}
                          color={LabColors.success}
                        />
                        <Text style={styles.timePillText}>Hadir</Text>
                      </View>
                    </View>

                    <View style={styles.studentMetaRow}>
                      <Text style={styles.studentMetaText}>
                        Kelas {record.className}
                      </Text>
                      <Text style={styles.studentMetaText}>•</Text>
                      <Text style={styles.studentMetaText}>
                        Tercatat: {record.recordedAt}
                      </Text>
                    </View>

                    <View style={styles.noteBox}>
                      <Text style={styles.noteLabel}>Catatan:</Text>
                      <Text style={styles.noteText}>{record.note}</Text>
                    </View>
                  </Pressable>
                );
              })
            )}
          </>
        )}
      </ScrollView>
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
  sessionChipRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 4,
  },
  sessionChip: {
    backgroundColor: LabColors.surface,
    borderWidth: 1,
    borderColor: LabColors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 165,
    gap: 2,
  },
  sessionChipActive: {
    backgroundColor: LabColors.assistantAccent,
    borderColor: LabColors.assistantAccent,
  },
  sessionChipTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.textPrimary,
  },
  sessionChipMeta: {
    fontSize: 11,
    color: LabColors.textMuted,
  },
  sessionChipTextActive: {
    color: '#FFFFFF',
  },
  summaryBanner: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 12,
  },
  summaryBannerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  summaryBannerText: {
    flex: 1,
    gap: 2,
  },
  bannerCourse: {
    fontSize: 15,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  bannerTime: {
    fontSize: 12,
    color: LabColors.textSecondary,
  },
  summaryBannerBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: LabColors.border,
    paddingTop: 10,
  },
  countBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.assistantAccent,
  },
  manageSessionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  manageSessionLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.primary,
  },
  recordCard: {
    backgroundColor: LabColors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 10,
  },
  recordHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  indexCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: LabColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexCircleText: {
    fontSize: 12,
    fontWeight: '800',
    color: LabColors.textSecondary,
  },
  recordMain: {
    flex: 1,
    gap: 2,
  },
  recordName: {
    fontSize: 14,
    fontWeight: '700',
    color: LabColors.textPrimary,
  },
  recordNim: {
    fontSize: 12,
    color: LabColors.textSecondary,
  },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: LabColors.successBg,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  timePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: LabColors.success,
  },
  noteBox: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: LabColors.background,
    padding: 10,
    borderRadius: 10,
  },
  noteLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.textSecondary,
  },
  noteText: {
    fontSize: 12,
    color: LabColors.textPrimary,
    flex: 1,
  },
  studentStatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: LabColors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: LabColors.border,
  },
  studentStatIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: LabColors.studentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studentStatTextWrap: {
    flex: 1,
  },
  studentStatValue: {
    fontSize: 16,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  studentStatLabel: {
    fontSize: 12,
    color: LabColors.textSecondary,
    marginTop: 2,
  },
  studentRecordTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  studentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  studentMetaText: {
    fontSize: 12,
    color: LabColors.textSecondary,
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
  primaryActionBtn: {
    marginTop: 6,
    backgroundColor: LabColors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  primaryActionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
