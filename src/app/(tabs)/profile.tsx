import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoleHeaderBar } from '@/components/RoleHeaderBar';
import { LabColors } from '@/constants/labsyncTheme';
import { useLabSync } from '@/context/LabSyncContext';

export default function ProfileScreen() {
  const {
    currentUser,
    labs,
    classes,
    notificationStatus,
    refreshPushRegistration,
    logout,
  } = useLabSync();
  const [logoutModal, setLogoutModal] = useState(false);

  if (!currentUser) return null;

  const isAslab = currentUser.role === 'aslab';
  const isAsprak = currentUser.role === 'asprak';
  const isAssistant = isAslab || isAsprak;
  const enrolledClasses = [
    ...classes
      .filter((c) =>
        isAsprak
          ? (c.asprakUids ?? []).includes(currentUser.uid) ||
            c.assistantUid === currentUser.uid
          : c.studentUids.includes(currentUser.uid)
      )
      .map((c) => c.name),
    ...labs
      .filter((l) =>
        isAsprak
          ? (l.asprakUids ?? []).includes(currentUser.uid)
          : (l.studentUids ?? []).includes(currentUser.uid)
      )
      .map((l) => l.name),
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <RoleHeaderBar />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.profileTop}>
            <View
              style={[
                styles.avatarBox,
                {
                  backgroundColor: isAssistant
                    ? LabColors.assistantLight
                    : LabColors.studentLight,
                },
              ]}>
              <Ionicons
                name={isAssistant ? 'shield-checkmark' : 'school'}
                size={28}
                color={
                  isAssistant
                    ? LabColors.assistantAccent
                    : LabColors.studentAccent
                }
              />
            </View>
            <View style={styles.profileText}>
              <Text style={styles.name}>{currentUser.name}</Text>
              <Text style={styles.email}>{currentUser.email}</Text>
            </View>
          </View>

          <View style={styles.infoGrid}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Peran</Text>
              <Text style={styles.infoValue}>
                {isAslab
                  ? 'Asisten Laboratorium (Aslab)'
                  : isAsprak
                  ? 'Asisten Praktikum (Asprak)'
                  : 'Praktikan'}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>
                {isAslab
                  ? 'Kode Aslab'
                  : isAsprak
                  ? 'Kode Asprak'
                  : 'NIM'}
              </Text>
              <Text style={styles.infoValue}>{currentUser.identifier}</Text>
            </View>
            {!isAslab && (
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>
                  {isAsprak ? 'Kelas Tanggung Jawab' : 'Lab / Kelas Praktikum'}
                </Text>
                <Text style={styles.infoValue}>
                  {enrolledClasses.length > 0
                    ? enrolledClasses.join(', ')
                    : 'Belum ditugaskan'}
                </Text>
              </View>
            )}
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Push Notification</Text>
              <Text
                style={[
                  styles.infoValue,
                  {
                    color: notificationStatus.granted
                      ? LabColors.success
                      : LabColors.warning,
                  },
                ]}>
                {notificationStatus.granted ? 'Aktif' : 'Belum Aktif'}
              </Text>
            </View>
          </View>

          {!notificationStatus.granted && notificationStatus.message && (
            <View style={styles.notifNoticeBox}>
              <Text style={styles.notifNoticeText}>
                {notificationStatus.message}
              </Text>
              <Pressable onPress={() => void refreshPushRegistration()}>
                <Text style={styles.notifRetryText}>Coba Aktifkan</Text>
              </Pressable>
            </View>
          )}

          <Pressable
            onPress={() => setLogoutModal(true)}
            style={({ pressed }) => [
              styles.logoutBtn,
              pressed && styles.pressed,
            ]}>
            <Ionicons name="log-out-outline" size={18} color="#FFFFFF" />
            <Text style={styles.logoutBtnText}>Keluar dari Akun</Text>
          </Pressable>
        </View>

        <View style={styles.guideCard}>
          <View style={styles.guideHeader}>
            <Ionicons name="git-branch-outline" size={18} color={LabColors.primary} />
            <Text style={styles.guideTitle}>Panduan Penggunaan LabSync</Text>
          </View>
          <Text style={styles.guideStep}>
            1. <Text style={styles.bold}>Alur Presensi Real-Time:</Text> Asisten
            login → tambah/buka sesi → Praktikan login di perangkat lain →
            lakukan presensi → Asisten melihat rekap secara real-time → Asisten
            menutup sesi.
          </Text>
          <Text style={styles.guideStep}>
            2. <Text style={styles.bold}>Alur Pengajuan Izin & AI:</Text>{' '}
            Praktikan login → buka tab <Text style={styles.bold}>Izin</Text> →
            kirim alasan izin → AI mengklasifikasikan kategori → Asisten
            memeriksa dan menyetujui/menolak → Praktikan melihat keputusan secara
            real-time.
          </Text>
        </View>
      </ScrollView>

      <Modal
        animationType="fade"
        transparent
        visible={logoutModal}
        onRequestClose={() => setLogoutModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Konfirmasi Logout</Text>
            <Text style={styles.modalDesc}>
              Apakah Anda yakin ingin keluar dari akun {currentUser.name}?
            </Text>
            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => setLogoutModal(false)}
                style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Batal</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  setLogoutModal(false);
                  await logout();
                }}
                style={styles.confirmLogoutBtn}>
                <Text style={styles.logoutBtnText}>Keluar</Text>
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
    gap: 14,
  },
  card: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 14,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarBox: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileText: {
    flex: 1,
  },
  name: {
    fontSize: 18,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  email: {
    fontSize: 13,
    color: LabColors.textSecondary,
    marginTop: 2,
  },
  infoGrid: {
    backgroundColor: LabColors.background,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 12,
    color: LabColors.textMuted,
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 13,
    color: LabColors.textPrimary,
    fontWeight: '700',
  },
  notifNoticeBox: {
    backgroundColor: LabColors.warningBg,
    borderRadius: 10,
    padding: 10,
    gap: 6,
  },
  notifNoticeText: {
    fontSize: 12,
    color: LabColors.warning,
    lineHeight: 17,
  },
  notifRetryText: {
    fontSize: 12,
    fontWeight: '800',
    color: LabColors.primary,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: LabColors.danger,
    paddingVertical: 12,
    borderRadius: 12,
  },
  logoutBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
  },
  guideCard: {
    backgroundColor: LabColors.primaryLight,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  guideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  guideTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: LabColors.primaryDark,
  },
  guideStep: {
    fontSize: 12,
    color: LabColors.primaryDark,
    lineHeight: 18,
  },
  bold: {
    fontWeight: '800',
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
  confirmLogoutBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: LabColors.danger,
    alignItems: 'center',
  },
});
