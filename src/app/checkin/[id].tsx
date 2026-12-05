import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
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

import { RoleHeaderBar } from '@/components/RoleHeaderBar';
import { StatusBadge } from '@/components/StatusBadge';
import { LabColors } from '@/constants/labsyncTheme';
import { useLabSync } from '@/context/LabSyncContext';
import {
  calculateDistanceMeters,
  getDeviceLocation,
  LocationResult,
} from '@/services/locationService';

const QUICK_NOTES = [
  'Hadir luring di laboratorium',
  'Hadir tepat waktu',
  'Perangkat siap digunakan',
];

export default function CheckInScreen() {
  const { id, qrCode, autoSubmit } = useLocalSearchParams<{
    id: string;
    qrCode?: string;
    autoSubmit?: string;
  }>();
  const {
    currentUser,
    sessions,
    labs,
    submitAttendance,
    hasStudentCheckedIn,
  } = useLabSync();

  const session = sessions.find((s) => s.id === id);
  const linkedLab = labs.find((l) => l.id === session?.labId);

  const [locationLoading, setLocationLoading] = useState(true);
  const [locationState, setLocationState] = useState<LocationResult | null>(
    null
  );
  const [attendanceNote, setAttendanceNote] = useState(QUICK_NOTES[0]);
  const [enteredCode, setEnteredCode] = useState(qrCode ? String(qrCode) : '');
  const [qrVerified, setQrVerified] = useState(Boolean(qrCode));
  const [scannerVisible, setScannerVisible] = useState(false);
  const scanLockRef = useRef(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [submitting, setSubmitting] = useState(false);
  const autoSubmittedRef = useRef(false);
  const [feedbackModal, setFeedbackModal] = useState<{
    visible: boolean;
    success: boolean;
    message: string;
  }>({ visible: false, success: true, message: '' });

  const refreshLocation = useCallback(async () => {
    setLocationLoading(true);
    const result = await getDeviceLocation();
    setLocationState(result);
    setLocationLoading(false);
  }, []);

  useEffect(() => {
    let mounted = true;
    void getDeviceLocation().then((result) => {
      if (mounted) {
        setLocationState(result);
        setLocationLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (
      autoSubmit !== '1' ||
      autoSubmittedRef.current ||
      !session ||
      !currentUser ||
      currentUser.role !== 'praktikan' ||
      locationLoading ||
      !locationState
    ) {
      return;
    }

    autoSubmittedRef.current = true;

    const already = hasStudentCheckedIn(session.id, currentUser.uid);
    if (already) {
      void Promise.resolve().then(() => {
        setFeedbackModal({
          visible: true,
          success: false,
          message: `Anda sudah absen pada sesi ini pukul ${already.recordedAt}.`,
        });
      });
      return;
    }

    const coords = locationState.ok
      ? { latitude: locationState.latitude, longitude: locationState.longitude }
      : null;

    void submitAttendance(
      session.id,
      'Hadir via Scan QR',
      qrCode ? String(qrCode) : '',
      coords
    ).then((result) => {
      setFeedbackModal({
        visible: true,
        success: result.ok,
        message: result.message,
      });
    });
  }, [
    autoSubmit,
    session,
    currentUser,
    locationLoading,
    locationState,
    qrCode,
    hasStudentCheckedIn,
    submitAttendance,
  ]);

  if (!currentUser) return null;

  if (!session) {
    return (
      <View style={styles.centerEmpty}>
        <Ionicons
          name="alert-circle-outline"
          size={42}
          color={LabColors.textMuted}
        />
        <Text style={styles.emptyTitle}>Sesi Tidak Ditemukan</Text>
        <Text style={styles.emptyDesc}>
          Jadwal sesi praktikum tidak tersedia.
        </Text>
      </View>
    );
  }

  const existingRecord = hasStudentCheckedIn(session.id, currentUser.uid);

  const labLat = session.latitude ?? linkedLab?.latitude;
  const labLng = session.longitude ?? linkedLab?.longitude;
  const allowedRadius = session.radiusMeters ?? linkedLab?.radiusMeters ?? 50;
  const hasLabCoordinates =
    typeof labLat === 'number' && typeof labLng === 'number';

  const distanceMeters =
    hasLabCoordinates && locationState?.ok
      ? calculateDistanceMeters(
          locationState.latitude,
          locationState.longitude,
          labLat,
          labLng
        )
      : null;

  const isWithinRadius =
    !hasLabCoordinates ||
    (distanceMeters !== null && distanceMeters <= allowedRadius);

  const canSubmit =
    currentUser.role === 'praktikan' &&
    session.status === 'dibuka' &&
    !existingRecord &&
    !locationLoading &&
    (!hasLabCoordinates || (locationState?.ok === true && isWithinRadius));

  const handleOpenScanner = async () => {
    scanLockRef.current = false;
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        setFeedbackModal({
          visible: true,
          success: false,
          message:
            'Izin kamera ditolak. Aktifkan izin kamera pada pengaturan untuk memindai QR Code presensi.',
        });
        return;
      }
    }
    setScannerVisible(true);
  };

  const handleBarcodeScanned = async (rawData: string) => {
    if (scanLockRef.current) return;
    scanLockRef.current = true;
    setScannerVisible(false);

    let scannedCode = rawData.trim().toUpperCase();

    try {
      const parsed = JSON.parse(rawData) as {
        app?: string;
        sessionId?: string;
        code?: string;
      };
      if (parsed.app === 'labsync' && parsed.sessionId) {
        if (parsed.sessionId !== session.id) {
          setFeedbackModal({
            visible: true,
            success: false,
            message:
              'QR Code yang dipindai bukan milik sesi praktikum ini.',
          });
          return;
        }
        scannedCode = parsed.code || session.sessionCode || '';
      }
    } catch {
      // Fallback jika QR berisi kode teks biasa
    }

    setEnteredCode(scannedCode);
    setQrVerified(true);

    // Langsung proses presensi otomatis jika lokasi memenuhi syarat
    setSubmitting(true);
    let currentLoc = locationState;
    if (!currentLoc || !currentLoc.ok) {
      currentLoc = await getDeviceLocation();
      setLocationState(currentLoc);
      setLocationLoading(false);
    }

    const coords = currentLoc.ok
      ? { latitude: currentLoc.latitude, longitude: currentLoc.longitude }
      : null;

    const result = await submitAttendance(
      session.id,
      'Hadir via Scan QR',
      scannedCode,
      coords
    );
    setSubmitting(false);
    setFeedbackModal({
      visible: true,
      success: result.ok,
      message: result.message,
    });
  };

  const handleCheckIn = async () => {
    setSubmitting(true);
    const coords =
      locationState && locationState.ok
        ? {
            latitude: locationState.latitude,
            longitude: locationState.longitude,
          }
        : null;

    const result = await submitAttendance(
      session.id,
      attendanceNote,
      enteredCode,
      coords
    );
    setSubmitting(false);

    setFeedbackModal({
      visible: true,
      success: result.ok,
      message: result.message,
    });
  };

  return (
    <View style={styles.container}>
      <RoleHeaderBar />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Info Sesi */}
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.classPill}>
              <Text style={styles.classPillText}>
                Kelas {session.className}
              </Text>
            </View>
            <StatusBadge status={session.status} />
          </View>

          <Text style={styles.courseTitle}>{session.courseName}</Text>
          <Text style={styles.moduleSubtitle}>{session.moduleTitle}</Text>

          <View style={styles.metaRow}>
            <Ionicons
              name="time-outline"
              size={15}
              color={LabColors.textSecondary}
            />
            <Text style={styles.metaText}>
              {session.scheduleDate} • {session.timeRange}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Ionicons
              name="location-outline"
              size={15}
              color={LabColors.textSecondary}
            />
            <Text style={styles.metaText}>{session.room}</Text>
          </View>
          <View style={styles.metaRow}>
            <Ionicons
              name="hourglass-outline"
              size={15}
              color={LabColors.textSecondary}
            />
            <Text style={styles.metaText}>
              Toleransi keterlambatan:{' '}
              {session.gracePeriodMinutes ??
                linkedLab?.gracePeriodMinutes ??
                15}{' '}
              menit • Denda terlambat: Rp{' '}
              {(
                session.fineAmount ??
                linkedLab?.fineAmount ??
                10000
              ).toLocaleString('id-ID')}
            </Text>
          </View>
        </View>

        {/* Validasi Lokasi Perangkat */}
        <View style={styles.card}>
          <View style={styles.locationHeader}>
            <Text style={styles.sectionTitle}>Validasi Lokasi Presensi</Text>
            <Pressable
              onPress={refreshLocation}
              disabled={locationLoading}
              style={styles.refreshBtn}>
              <Ionicons name="refresh" size={15} color={LabColors.primary} />
              <Text style={styles.refreshBtnText}>Perbarui GPS</Text>
            </Pressable>
          </View>

          {!hasLabCoordinates ? (
            <View style={styles.infoBanner}>
              <Ionicons
                name="information-circle-outline"
                size={18}
                color={LabColors.primaryDark}
              />
              <Text style={styles.infoBannerText}>
                Sesi ini belum memiliki titik koordinat laboratorium khusus.
                Koordinat perangkat tetap akan dicatat bila tersedia.
              </Text>
            </View>
          ) : (
            <Text style={styles.radiusHint}>
              Radius yang diizinkan: maksimal {allowedRadius} meter dari{' '}
              {linkedLab?.name ?? session.room}.
            </Text>
          )}

          {locationLoading ? (
            <View style={styles.locLoadingBox}>
              <ActivityIndicator color={LabColors.primary} />
              <Text style={styles.locLoadingText}>
                Memeriksa koordinat GPS perangkat...
              </Text>
            </View>
          ) : locationState && !locationState.ok ? (
            <View style={styles.locErrorBox}>
              <Ionicons
                name="warning-outline"
                size={22}
                color={LabColors.danger}
              />
              <View style={styles.locTextWrap}>
                <Text style={styles.locErrorTitle}>
                  Lokasi Tidak Dapat Diperoleh
                </Text>
                <Text style={styles.locErrorDesc}>{locationState.message}</Text>
              </View>
            </View>
          ) : locationState?.ok ? (
            <View
              style={[
                styles.locResultBox,
                isWithinRadius ? styles.locSuccessBg : styles.locOutBg,
              ]}>
              <Ionicons
                name={isWithinRadius ? 'navigate-circle' : 'close-circle'}
                size={24}
                color={isWithinRadius ? LabColors.success : LabColors.danger}
              />
              <View style={styles.locTextWrap}>
                <Text
                  style={[
                    styles.locResultTitle,
                    {
                      color: isWithinRadius
                        ? LabColors.success
                        : LabColors.danger,
                    },
                  ]}>
                  {hasLabCoordinates
                    ? isWithinRadius
                      ? `Dalam Radius Lab (${distanceMeters} m)`
                      : `Di Luar Radius Lab (${distanceMeters} m)`
                    : 'Koordinat Perangkat Terdeteksi'}
                </Text>
                <Text style={styles.locCoordsText}>
                  GPS Anda: {locationState.latitude.toFixed(5)},{' '}
                  {locationState.longitude.toFixed(5)}
                </Text>
                {!isWithinRadius && (
                  <Text style={styles.locOutHint}>
                    Dekati ruang praktikum hingga jarak ≤ {allowedRadius} m lalu
                    tekan Perbarui GPS.
                  </Text>
                )}
              </View>
            </View>
          ) : null}
        </View>

        {/* Form Presensi */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Pencatatan Kehadiran</Text>

          {existingRecord ? (
            <View
              style={[
                styles.checkedInBox,
                existingRecord.punctualityStatus === 'terlambat' &&
                  styles.checkedInLateBox,
              ]}>
              <Ionicons
                name={
                  existingRecord.punctualityStatus === 'terlambat'
                    ? 'time'
                    : 'checkmark-circle'
                }
                size={26}
                color={
                  existingRecord.punctualityStatus === 'terlambat'
                    ? LabColors.warning
                    : LabColors.success
                }
              />
              <View style={styles.locTextWrap}>
                <Text
                  style={[
                    styles.checkedInTitle,
                    existingRecord.punctualityStatus === 'terlambat' && {
                      color: LabColors.warning,
                    },
                  ]}>
                  {existingRecord.punctualityStatus === 'terlambat'
                    ? `Presensi Tercatat (Terlambat ${existingRecord.lateMinutes} Menit)`
                    : 'Presensi Sudah Tercatat (Tepat Waktu)'}
                </Text>
                <Text
                  style={[
                    styles.checkedInMeta,
                    existingRecord.punctualityStatus === 'terlambat' && {
                      color: LabColors.warning,
                    },
                  ]}>
                  Waktu: {existingRecord.recordedAt}
                  {typeof existingRecord.distanceMeters === 'number'
                    ? ` • Jarak ${existingRecord.distanceMeters} m`
                    : ''}
                </Text>
                <Text style={styles.checkedInNote}>
                  Catatan: {existingRecord.note}
                </Text>
              </View>
            </View>
          ) : session.status !== 'dibuka' ? (
            <View style={styles.lockedBox}>
              <Ionicons
                name="lock-closed-outline"
                size={26}
                color={LabColors.warning}
              />
              <Text style={styles.lockedTitle}>
                {session.status === 'belum_dibuka'
                  ? 'Sesi Belum Dibuka'
                  : 'Sesi Sudah Ditutup'}
              </Text>
              <Text style={styles.lockedDesc}>
                Presensi hanya dapat dilakukan ketika asisten membuka sesi.
              </Text>
            </View>
          ) : (
            <View style={styles.formStack}>
              <Text style={styles.formLabel}>Pilih Catatan Cepat</Text>
              <View style={styles.quickNoteRow}>
                {QUICK_NOTES.map((item) => {
                  const selected = attendanceNote === item;
                  return (
                    <Pressable
                      key={item}
                      onPress={() => setAttendanceNote(item)}
                      style={[
                        styles.quickNoteChip,
                        selected && styles.quickNoteChipActive,
                      ]}>
                      <Text
                        style={[
                          styles.quickNoteText,
                          selected && styles.quickNoteTextActive,
                        ]}>
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.formLabel}>Catatan Kehadiran</Text>
              <TextInput
                value={attendanceNote}
                onChangeText={setAttendanceNote}
                placeholder="Contoh: Hadir di PC-05"
                placeholderTextColor={LabColors.textMuted}
                style={styles.textInput}
              />

              <>
                <Text style={styles.formLabel}>
                  Kode Sesi / QR Code
                  {session.sessionCode
                    ? ` (Kode aktif: ${session.sessionCode})`
                    : ''}
                </Text>
                <View style={styles.codeRow}>
                  <TextInput
                    value={enteredCode}
                    onChangeText={(val) => {
                      setEnteredCode(val);
                      setQrVerified(false);
                    }}
                    autoCapitalize="characters"
                    placeholder={
                      session.sessionCode
                        ? `Masukkan ${session.sessionCode} atau scan QR`
                        : 'Scan QR Code dari asisten'
                    }
                    placeholderTextColor={LabColors.textMuted}
                    style={[styles.textInput, { flex: 1 }]}
                  />
                  <Pressable
                    onPress={handleOpenScanner}
                    style={styles.scanQrBtn}>
                    <Ionicons name="qr-code" size={18} color="#FFFFFF" />
                    <Text style={styles.scanQrBtnText}>Scan QR</Text>
                  </Pressable>
                </View>
                {qrVerified && (
                  <View style={styles.qrVerifiedPill}>
                    <Ionicons
                      name="checkmark-circle"
                      size={14}
                      color={LabColors.success}
                    />
                    <Text style={styles.qrVerifiedText}>
                      QR Code Sesi Terverifikasi
                    </Text>
                  </View>
                )}
              </>

              <Pressable
                onPress={handleCheckIn}
                disabled={!canSubmit || submitting}
                style={({ pressed }) => [
                  styles.submitBtn,
                  (!canSubmit || submitting) && styles.submitBtnDisabled,
                  pressed && canSubmit && styles.pressed,
                ]}>
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons
                      name="checkmark-done-outline"
                      size={18}
                      color="#FFFFFF"
                    />
                    <Text style={styles.submitBtnText}>
                      Catat Presensi Sekarang
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Modal Scanner QR Code */}
      <Modal
        animationType="slide"
        visible={scannerVisible}
        onRequestClose={() => setScannerVisible(false)}>
        <View style={styles.scannerScreen}>
          <View style={styles.scannerHeader}>
            <Text style={styles.scannerTitle}>Scan QR Code Sesi</Text>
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
                ? ({ data }) => handleBarcodeScanned(data)
                : undefined
            }
          />
          <View style={styles.scannerFooter}>
            <Text style={styles.scannerHint}>
              Arahkan kamera ke QR Code yang ditampilkan oleh Asprak/Aslab.
            </Text>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        transparent
        visible={feedbackModal.visible}
        onRequestClose={() =>
          setFeedbackModal((prev) => ({ ...prev, visible: false }))
        }>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Ionicons
              name={feedbackModal.success ? 'checkmark-circle' : 'alert-circle'}
              size={46}
              color={feedbackModal.success ? LabColors.success : LabColors.danger}
              style={{ alignSelf: 'center' }}
            />
            <Text style={[styles.modalTitle, { textAlign: 'center' }]}>
              {feedbackModal.success ? 'Presensi Berhasil' : 'Presensi Ditolak'}
            </Text>
            <Text style={[styles.modalDesc, { textAlign: 'center' }]}>
              {feedbackModal.message}
            </Text>
            <Pressable
              onPress={() =>
                setFeedbackModal((prev) => ({ ...prev, visible: false }))
              }
              style={[
                styles.modalConfirmBtn,
                {
                  backgroundColor: feedbackModal.success
                    ? LabColors.success
                    : LabColors.primary,
                },
              ]}>
              <Text style={styles.submitBtnText}>Mengerti</Text>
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
  centerEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  emptyDesc: {
    fontSize: 13,
    color: LabColors.textMuted,
  },
  card: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 10,
  },
  topRow: {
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
    fontSize: 18,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  moduleSubtitle: {
    fontSize: 13,
    color: LabColors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  metaText: {
    fontSize: 12,
    color: LabColors.textSecondary,
    flex: 1,
  },
  locationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: LabColors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  refreshBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.primaryDark,
  },
  radiusHint: {
    fontSize: 12,
    color: LabColors.textSecondary,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: LabColors.primaryLight,
    padding: 10,
    borderRadius: 10,
  },
  infoBannerText: {
    flex: 1,
    fontSize: 12,
    color: LabColors.primaryDark,
    lineHeight: 17,
  },
  locLoadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: LabColors.background,
    padding: 12,
    borderRadius: 12,
  },
  locLoadingText: {
    fontSize: 13,
    color: LabColors.textSecondary,
  },
  locErrorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: LabColors.dangerBg,
    padding: 12,
    borderRadius: 12,
  },
  locTextWrap: {
    flex: 1,
    gap: 2,
  },
  locErrorTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: LabColors.danger,
  },
  locErrorDesc: {
    fontSize: 12,
    color: LabColors.danger,
    lineHeight: 17,
  },
  locResultBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 12,
  },
  locSuccessBg: {
    backgroundColor: LabColors.successBg,
  },
  locOutBg: {
    backgroundColor: LabColors.dangerBg,
  },
  locResultTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  locCoordsText: {
    fontSize: 11,
    color: LabColors.textSecondary,
  },
  locOutHint: {
    fontSize: 12,
    color: LabColors.danger,
    marginTop: 2,
  },
  checkedInBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: LabColors.successBg,
    padding: 14,
    borderRadius: 12,
  },
  checkedInLateBox: {
    backgroundColor: LabColors.warningBg,
  },
  checkedInTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: LabColors.success,
  },
  checkedInMeta: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.success,
  },
  checkedInNote: {
    fontSize: 12,
    color: LabColors.textPrimary,
    marginTop: 2,
  },
  lockedBox: {
    alignItems: 'center',
    padding: 18,
    backgroundColor: LabColors.warningBg,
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
  },
  formStack: {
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
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: LabColors.studentAccent,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 4,
  },
  submitBtnDisabled: {
    opacity: 0.45,
  },
  pressed: {
    opacity: 0.85,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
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
  modalConfirmBtn: {
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  codeRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  scanQrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: LabColors.primary,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 10,
  },
  scanQrBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  qrVerifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: LabColors.successBg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  qrVerifiedText: {
    fontSize: 11,
    fontWeight: '700',
    color: LabColors.success,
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
});
