import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoleHeaderBar } from '@/components/RoleHeaderBar';
import { LabColors } from '@/constants/labsyncTheme';
import { useLabSync } from '@/context/LabSyncContext';
import { FineStatus, PaymentStatus } from '@/types/labsync';

const FINE_STATUS_META: Record<
  FineStatus,
  { label: string; bg: string; color: string }
> = {
  unpaid: { label: 'Belum Dibayar', bg: LabColors.dangerBg, color: LabColors.danger },
  pending: { label: 'Pending', bg: LabColors.warningBg, color: LabColors.warning },
  paid: { label: 'Lunas', bg: LabColors.successBg, color: LabColors.success },
  failed: { label: 'Gagal', bg: LabColors.dangerBg, color: LabColors.danger },
};

const TX_STATUS_META: Record<
  PaymentStatus,
  { label: string; bg: string; color: string }
> = {
  pending: { label: 'Pending', bg: LabColors.warningBg, color: LabColors.warning },
  success: { label: 'Success', bg: LabColors.successBg, color: LabColors.success },
  failed: { label: 'Failed', bg: LabColors.dangerBg, color: LabColors.danger },
};

function formatTimestamp(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function FinesScreen() {
  const {
    currentUser,
    fines,
    transactions,
    startFinePayment,
    verifyPaymentStatus,
  } = useLabSync();

  const [busyFineId, setBusyFineId] = useState<string | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [feedbackModal, setFeedbackModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
    qrisImageUrl?: string;
  }>({ visible: false, title: '', message: '' });

  if (!currentUser) return null;

  const unpaidTotal = fines
    .filter((f) => f.status !== 'paid')
    .reduce((sum, f) => sum + f.amount, 0);
  const paidTotal = fines
    .filter((f) => f.status === 'paid')
    .reduce((sum, f) => sum + f.amount, 0);

  const handlePayFine = async (fineId: string) => {
    setBusyFineId(fineId);
    const res = await startFinePayment(fineId);

    if (!res.ok || !res.redirectUrl || !res.orderId) {
      setBusyFineId(null);
      setFeedbackModal({
        visible: true,
        title: 'Transaksi Gagal',
        message: res.message,
      });
      return;
    }

    await WebBrowser.openBrowserAsync(res.redirectUrl);
    const verifyRes = await verifyPaymentStatus(res.orderId);
    setBusyFineId(null);

    setFeedbackModal({
      visible: true,
      title: 'Status Pembayaran',
      message: verifyRes.message,
      qrisImageUrl: verifyRes.qrisImageUrl,
    });
  };

  const handleCheckStatus = async (orderId: string) => {
    setBusyOrderId(orderId);
    const verifyRes = await verifyPaymentStatus(orderId);
    setBusyOrderId(null);
    setFeedbackModal({
      visible: true,
      title: 'Verifikasi Server Midtrans',
      message: verifyRes.message,
      qrisImageUrl: verifyRes.qrisImageUrl,
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <RoleHeaderBar />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.headerBlock}>
          <Text style={styles.pageTitle}>Denda & Pembayaran Midtrans</Text>
          <Text style={styles.pageSubtitle}>
            Pembayaran denda menggunakan Midtrans Sandbox dan tidak mengubah
            status kehadiran terlambat.
          </Text>
        </View>

        {/* Ringkasan */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Tagihan Aktif</Text>
            <Text style={[styles.summaryValue, { color: LabColors.danger }]}>
              Rp {unpaidTotal.toLocaleString('id-ID')}
            </Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Total Lunas</Text>
            <Text style={[styles.summaryValue, { color: LabColors.success }]}>
              Rp {paidTotal.toLocaleString('id-ID')}
            </Text>
          </View>
        </View>

        {/* Daftar Tagihan Denda */}
        <Text style={styles.sectionTitle}>Daftar Tagihan Denda</Text>
        {fines.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="checkmark-circle-outline"
              size={38}
              color={LabColors.success}
            />
            <Text style={styles.emptyTitle}>Tidak Ada Tagihan Denda</Text>
            <Text style={styles.emptyDesc}>
              Anda belum memiliki tagihan keterlambatan praktikum.
            </Text>
          </View>
        ) : (
          fines.map((fine) => {
            const meta = FINE_STATUS_META[fine.status];
            const isPaying = busyFineId === fine.id;

            return (
              <View key={fine.id} style={styles.card}>
                <View style={styles.cardTopRow}>
                  <View style={styles.cardInfoWrap}>
                    <Text style={styles.courseTitle}>
                      {fine.courseName} ({fine.className})
                    </Text>
                    <Text style={styles.metaText}>
                      Terlambat {fine.lateMinutes} menit •{' '}
                      {formatTimestamp(fine.createdAt)}
                    </Text>
                  </View>
                  <View
                    style={[styles.statusPill, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.statusPillText, { color: meta.color }]}>
                      {meta.label}
                    </Text>
                  </View>
                </View>

                <Text style={styles.fineAmountText}>
                  Rp {fine.amount.toLocaleString('id-ID')}
                </Text>

                {fine.status !== 'paid' && (
                  <View style={styles.actionRow}>
                    <Pressable
                      onPress={() => handlePayFine(fine.id)}
                      disabled={isPaying}
                      style={styles.payBtn}>
                      {isPaying ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                      ) : (
                        <>
                          <Ionicons name="card-outline" size={16} color="#FFFFFF" />
                          <Text style={styles.payBtnText}>
                            {fine.status === 'failed'
                              ? 'Bayar Ulang (Midtrans)'
                              : 'Bayar via Midtrans'}
                          </Text>
                        </>
                      )}
                    </Pressable>

                    {fine.latestOrderId && (
                      <Pressable
                        onPress={() => handleCheckStatus(fine.latestOrderId!)}
                        disabled={busyOrderId === fine.latestOrderId}
                        style={styles.verifyBtn}>
                        {busyOrderId === fine.latestOrderId ? (
                          <ActivityIndicator
                            color={LabColors.primary}
                            size="small"
                          />
                        ) : (
                          <Text style={styles.verifyBtnText}>Cek Status</Text>
                        )}
                      </Pressable>
                    )}
                  </View>
                )}
              </View>
            );
          })
        )}

        {/* Riwayat Pembayaran */}
        <Text style={[styles.sectionTitle, { marginTop: 6 }]}>
          Riwayat Pembayaran
        </Text>
        {transactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="receipt-outline"
              size={36}
              color={LabColors.textMuted}
            />
            <Text style={styles.emptyTitle}>Belum Ada Riwayat Transaksi</Text>
            <Text style={styles.emptyDesc}>
              Riwayat pembayaran Midtrans akan tersimpan permanen di sini.
            </Text>
          </View>
        ) : (
          transactions.map((tx) => {
            const txMeta = TX_STATUS_META[tx.status];
            return (
              <View key={tx.orderId} style={styles.card}>
                <View style={styles.cardTopRow}>
                  <View style={styles.cardInfoWrap}>
                    <Text style={styles.courseTitle}>
                      {tx.courseName} ({tx.className})
                    </Text>
                    <Text style={styles.metaText}>Order: {tx.orderId}</Text>
                    <Text style={styles.metaText}>
                      Waktu: {formatTimestamp(tx.updatedAt ?? tx.createdAt)}
                      {tx.paymentType ? ` • ${tx.paymentType}` : ''}
                    </Text>
                  </View>
                  <View
                    style={[styles.statusPill, { backgroundColor: txMeta.bg }]}>
                    <Text
                      style={[styles.statusPillText, { color: txMeta.color }]}>
                      {txMeta.label}
                    </Text>
                  </View>
                </View>

                <Text style={styles.txAmountText}>
                  Rp {tx.amount.toLocaleString('id-ID')}
                </Text>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal
        animationType="fade"
        transparent
        visible={feedbackModal.visible}
        onRequestClose={() =>
          setFeedbackModal((prev) => ({ ...prev, visible: false }))
        }>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{feedbackModal.title}</Text>
            <Text style={styles.modalDesc}>{feedbackModal.message}</Text>
            {feedbackModal.qrisImageUrl && (
              <View style={styles.qrisHelpBox}>
                <Text style={styles.qrisHelpLabel}>
                  URL Gambar QRIS (untuk Simulator Midtrans):
                </Text>
                <Text selectable style={styles.qrisHelpUrl}>
                  {feedbackModal.qrisImageUrl}
                </Text>
                <Pressable
                  onPress={() =>
                    void WebBrowser.openBrowserAsync(
                      'https://simulator.sandbox.midtrans.com/qris/index'
                    )
                  }
                  style={styles.simOpenBtn}>
                  <Text style={styles.simOpenBtnText}>
                    Buka Simulator QRIS Midtrans
                  </Text>
                </Pressable>
              </View>
            )}
            <Pressable
              onPress={() =>
                setFeedbackModal((prev) => ({ ...prev, visible: false }))
              }
              style={styles.modalBtn}>
              <Text style={styles.payBtnText}>Tutup</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: LabColors.background },
  scrollView: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 28, gap: 12 },
  headerBlock: { gap: 3 },
  pageTitle: { fontSize: 18, fontWeight: '800', color: LabColors.textPrimary },
  pageSubtitle: { fontSize: 12, color: LabColors.textSecondary, lineHeight: 17 },
  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryCard: {
    flex: 1,
    backgroundColor: LabColors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 4,
  },
  summaryLabel: { fontSize: 11, color: LabColors.textMuted, fontWeight: '700' },
  summaryValue: { fontSize: 17, fontWeight: '800' },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: LabColors.textPrimary },
  emptyCard: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 6,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: LabColors.textPrimary },
  emptyDesc: { fontSize: 12, color: LabColors.textMuted, textAlign: 'center' },
  card: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 8,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardInfoWrap: { flex: 1, gap: 2 },
  courseTitle: { fontSize: 14, fontWeight: '800', color: LabColors.textPrimary },
  metaText: { fontSize: 11, color: LabColors.textSecondary },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusPillText: { fontSize: 11, fontWeight: '800' },
  fineAmountText: {
    fontSize: 17,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  txAmountText: {
    fontSize: 15,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  payBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: LabColors.primary,
    paddingVertical: 11,
    borderRadius: 10,
  },
  payBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  verifyBtn: {
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: LabColors.primaryLight,
  },
  verifyBtnText: { fontSize: 12, fontWeight: '800', color: LabColors.primaryDark },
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
  modalTitle: { fontSize: 17, fontWeight: '800', color: LabColors.textPrimary },
  modalDesc: { fontSize: 13, color: LabColors.textSecondary, lineHeight: 19 },
  modalBtn: {
    backgroundColor: LabColors.primary,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  qrisHelpBox: {
    backgroundColor: LabColors.background,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 8,
  },
  qrisHelpLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: LabColors.textSecondary,
  },
  qrisHelpUrl: {
    fontSize: 11,
    color: LabColors.primaryDark,
    fontWeight: '600',
  },
  simOpenBtn: {
    backgroundColor: LabColors.primaryLight,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  simOpenBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: LabColors.primaryDark,
  },
});
