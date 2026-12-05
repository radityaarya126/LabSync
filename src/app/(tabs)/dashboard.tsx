import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RoleHeaderBar } from '@/components/RoleHeaderBar';
import { StatusBadge } from '@/components/StatusBadge';
import { LabColors } from '@/constants/labsyncTheme';
import { useLabSync } from '@/context/LabSyncContext';

type TimeFilter = 'hari' | 'minggu' | 'bulan';

function isWithinPeriod(timestampMs: number, period: TimeFilter): boolean {
  const now = Date.now();
  const diff = now - timestampMs;
  const dayMs = 24 * 60 * 60 * 1000;
  if (period === 'hari') return diff <= dayMs;
  if (period === 'minggu') return diff <= 7 * dayMs;
  return diff <= 30 * dayMs;
}

export default function DashboardScreen() {
  const router = useRouter();
  const { currentUser, labs, students, aspraks, sessions, fines, transactions } =
    useLabSync();

  const [periodFilter, setPeriodFilter] = useState<TimeFilter>('minggu');

  if (!currentUser || currentUser.role !== 'aslab') {
    return null;
  }

  const periodSessions = sessions.filter((s) =>
    isWithinPeriod(s.createdAt, periodFilter)
  );
  const ongoingSessions = periodSessions.filter((s) => s.status === 'dibuka');
  const upcomingSessions = periodSessions.filter(
    (s) => s.status === 'belum_dibuka'
  );
  const historySessions = periodSessions.filter((s) => s.status === 'ditutup');

  const periodFines = fines.filter((f) =>
    isWithinPeriod(f.createdAt, periodFilter)
  );
  const periodTransactions = transactions.filter((t) =>
    isWithinPeriod(t.createdAt, periodFilter)
  );

  const totalPaidAmount = periodTransactions
    .filter((t) => t.status === 'success')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalPendingFines = periodFines
    .filter((f) => f.status !== 'paid')
    .reduce((sum, f) => sum + f.amount, 0);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <RoleHeaderBar />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.headerBlock}>
          <Text style={styles.pageTitle}>Dashboard Laboratorium</Text>
          <Text style={styles.pageSubtitle}>
            Pantau keberlangsungan praktikum, status lab, dan keuangan denda.
          </Text>
        </View>

        {/* Filter Periode: Hari / Minggu / Bulan */}
        <View style={styles.periodRow}>
          {(
            [
              { key: 'hari', label: 'Hari Ini' },
              { key: 'minggu', label: '7 Hari' },
              { key: 'bulan', label: '30 Hari' },
            ] as { key: TimeFilter; label: string }[]
          ).map((item) => {
            const active = periodFilter === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setPeriodFilter(item.key)}
                style={[styles.periodChip, active && styles.periodChipActive]}>
                <Text
                  style={[
                    styles.periodChipText,
                    active && styles.periodChipTextActive,
                  ]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* KPI Cards */}
        <View style={styles.kpiGrid}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>{labs.length}</Text>
            <Text style={styles.kpiLabel}>Laboratorium</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: LabColors.studentAccent }]}>
              {students.length}
            </Text>
            <Text style={styles.kpiLabel}>Praktikan</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text
              style={[styles.kpiValue, { color: LabColors.assistantAccent }]}>
              {aspraks.length}
            </Text>
            <Text style={styles.kpiLabel}>Asprak</Text>
          </View>
        </View>

        {/* Ringkasan Keuangan Denda */}
        <View style={styles.financeCard}>
          <View style={styles.financeHeader}>
            <Ionicons name="wallet-outline" size={20} color={LabColors.primary} />
            <Text style={styles.sectionTitle}>Keuangan Denda Praktikum</Text>
          </View>
          <View style={styles.financeRow}>
            <View style={styles.financeCol}>
              <Text style={styles.financeLabel}>Denda Lunas</Text>
              <Text style={[styles.financeAmount, { color: LabColors.success }]}>
                Rp {totalPaidAmount.toLocaleString('id-ID')}
              </Text>
            </View>
            <View style={styles.financeCol}>
              <Text style={styles.financeLabel}>Tagihan Belum Lunas</Text>
              <Text style={[styles.financeAmount, { color: LabColors.warning }]}>
                Rp {totalPendingFines.toLocaleString('id-ID')}
              </Text>
            </View>
          </View>

          {periodTransactions.length === 0 ? (
            <Text style={styles.mutedHint}>
              Belum ada transaksi pembayaran denda pada periode ini.
            </Text>
          ) : (
            <View style={styles.txList}>
              {periodTransactions.slice(0, 5).map((tx) => (
                <View key={tx.orderId} style={styles.txItem}>
                  <View style={styles.txInfo}>
                    <Text style={styles.txName}>
                      {tx.studentName} • {tx.courseName}
                    </Text>
                    <Text style={styles.txMeta}>
                      Order {tx.orderId} • Rp {tx.amount.toLocaleString('id-ID')}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.txBadge,
                      {
                        backgroundColor:
                          tx.status === 'success'
                            ? LabColors.successBg
                            : tx.status === 'pending'
                            ? LabColors.warningBg
                            : LabColors.dangerBg,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.txBadgeText,
                        {
                          color:
                            tx.status === 'success'
                              ? LabColors.success
                              : tx.status === 'pending'
                              ? LabColors.warning
                              : LabColors.danger,
                        },
                      ]}>
                      {tx.status.toUpperCase()}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Status Setiap Laboratorium */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Status Kegiatan per Lab</Text>
          {labs.length === 0 ? (
            <Text style={styles.mutedHint}>
              Belum ada laboratorium terdaftar. Tambahkan di tab Kelola Lab.
            </Text>
          ) : (
            labs.map((lab) => {
              const activeSession = sessions.find(
                (s) =>
                  (s.labId === lab.id ||
                    s.room.toLowerCase().includes(lab.name.toLowerCase())) &&
                  s.status === 'dibuka'
              );
              const nextSession = sessions.find(
                (s) =>
                  (s.labId === lab.id ||
                    s.room.toLowerCase().includes(lab.name.toLowerCase())) &&
                  s.status === 'belum_dibuka'
              );

              return (
                <View key={lab.id} style={styles.labStatusCard}>
                  <View style={styles.labStatusTop}>
                    <View style={styles.labInfoWrap}>
                      <Text style={styles.labName}>{lab.name}</Text>
                      <Text style={styles.labMeta}>
                        {lab.building}
                        {lab.courseName ? ` • ${lab.courseName}` : ''}
                      </Text>
                      <Text style={styles.labMeta}>
                        {(lab.studentUids ?? []).length} praktikan •{' '}
                        {(lab.asprakUids ?? []).length} asprak • Toleransi{' '}
                        {lab.gracePeriodMinutes} mnt
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.labStatePill,
                        {
                          backgroundColor: activeSession
                            ? LabColors.successBg
                            : LabColors.surfaceMuted,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.labStateText,
                          {
                            color: activeSession
                              ? LabColors.success
                              : LabColors.textSecondary,
                          },
                        ]}>
                        {activeSession ? 'Berlangsung' : 'Standby'}
                      </Text>
                    </View>
                  </View>

                  {activeSession && (
                    <Text style={styles.activeSessionLine}>
                      Aktif: {activeSession.courseName} ({activeSession.className}) •{' '}
                      {activeSession.timeRange}
                    </Text>
                  )}
                  {!activeSession && nextSession && (
                    <Text style={styles.nextSessionLine}>
                      Berikutnya: {nextSession.courseName} ({nextSession.className}) •{' '}
                      {nextSession.scheduleDate} {nextSession.timeRange}
                    </Text>
                  )}
                </View>
              );
            })
          )}
        </View>

        {/* Jadwal Berlangsung & Akan Datang */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Sedang Berlangsung & Akan Datang (
            {ongoingSessions.length + upcomingSessions.length})
          </Text>
          {ongoingSessions.length + upcomingSessions.length === 0 ? (
            <Text style={styles.mutedHint}>
              Tidak ada sesi aktif atau mendatang pada periode ini.
            </Text>
          ) : (
            [...ongoingSessions, ...upcomingSessions].map((session) => (
              <Pressable
                key={session.id}
                onPress={() => router.push(`/session/${session.id}`)}
                style={styles.sessionRow}>
                <View style={styles.sessionInfo}>
                  <Text style={styles.sessionTitle}>
                    {session.courseName} ({session.className})
                  </Text>
                  <Text style={styles.sessionMeta}>
                    {session.room} • {session.scheduleDate} {session.timeRange}
                  </Text>
                </View>
                <StatusBadge status={session.status} />
              </Pressable>
            ))
          )}
        </View>

        {/* Riwayat Kegiatan Laboratorium */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Riwayat Kegiatan Laboratorium ({historySessions.length})
          </Text>
          {historySessions.length === 0 ? (
            <Text style={styles.mutedHint}>
              Belum ada sesi praktikum yang selesai pada periode ini.
            </Text>
          ) : (
            historySessions.map((session) => (
              <Pressable
                key={session.id}
                onPress={() => router.push(`/session/${session.id}`)}
                style={styles.sessionRow}>
                <View style={styles.sessionInfo}>
                  <Text style={styles.sessionTitle}>
                    {session.courseName} ({session.className})
                  </Text>
                  <Text style={styles.sessionMeta}>
                    {session.room} • Ditutup {session.closedAt || '-'}
                  </Text>
                </View>
                <StatusBadge status={session.status} />
              </Pressable>
            ))
          )}
        </View>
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
    gap: 3,
  },
  pageTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  pageSubtitle: {
    fontSize: 12,
    color: LabColors.textSecondary,
  },
  periodRow: {
    flexDirection: 'row',
    gap: 8,
  },
  periodChip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: LabColors.surface,
    borderWidth: 1,
    borderColor: LabColors.border,
    alignItems: 'center',
  },
  periodChipActive: {
    backgroundColor: '#6D28D9',
    borderColor: '#6D28D9',
  },
  periodChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.textSecondary,
  },
  periodChipTextActive: {
    color: '#FFFFFF',
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: LabColors.surface,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: LabColors.border,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  kpiLabel: {
    fontSize: 11,
    color: LabColors.textMuted,
    marginTop: 2,
  },
  financeCard: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 10,
  },
  financeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  financeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  financeCol: {
    flex: 1,
    backgroundColor: LabColors.background,
    borderRadius: 12,
    padding: 12,
    gap: 3,
  },
  financeLabel: {
    fontSize: 11,
    color: LabColors.textMuted,
    fontWeight: '600',
  },
  financeAmount: {
    fontSize: 16,
    fontWeight: '800',
  },
  txList: {
    gap: 8,
  },
  txItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: LabColors.background,
    padding: 10,
    borderRadius: 10,
  },
  txInfo: {
    flex: 1,
    gap: 2,
  },
  txName: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.textPrimary,
  },
  txMeta: {
    fontSize: 11,
    color: LabColors.textSecondary,
  },
  txBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  txBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  card: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  mutedHint: {
    fontSize: 12,
    color: LabColors.textMuted,
  },
  labStatusCard: {
    backgroundColor: LabColors.background,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  labStatusTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  labInfoWrap: {
    flex: 1,
    gap: 2,
  },
  labName: {
    fontSize: 14,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  labMeta: {
    fontSize: 11,
    color: LabColors.textSecondary,
  },
  labStatePill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  labStateText: {
    fontSize: 11,
    fontWeight: '800',
  },
  activeSessionLine: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.success,
  },
  nextSessionLine: {
    fontSize: 12,
    fontWeight: '600',
    color: LabColors.primaryDark,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: LabColors.background,
    padding: 11,
    borderRadius: 12,
  },
  sessionInfo: {
    flex: 1,
    gap: 2,
  },
  sessionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.textPrimary,
  },
  sessionMeta: {
    fontSize: 11,
    color: LabColors.textSecondary,
  },
});
