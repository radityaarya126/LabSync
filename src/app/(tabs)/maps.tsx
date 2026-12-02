import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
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

import { LabMapView } from '@/components/LabMapView';
import { RoleHeaderBar } from '@/components/RoleHeaderBar';
import { StatusBadge } from '@/components/StatusBadge';
import { LabColors } from '@/constants/labsyncTheme';
import { useLabSync } from '@/context/LabSyncContext';
import {
  calculateDistanceMeters,
  getDeviceLocation,
} from '@/services/locationService';
import { LabLocation } from '@/types/labsync';

export default function MapsScreen() {
  const router = useRouter();
  const { currentUser, labs, sessions, addLab, editLab, removeLab } =
    useLabSync();

  const [selectedLabId, setSelectedLabId] = useState<string | null>(null);
  const [userCoords, setUserCoords] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(true);

  // Modal Kelola Lab (Asisten)
  const [labModalVisible, setLabModalVisible] = useState(false);
  const [editingLab, setEditingLab] = useState<LabLocation | null>(null);
  const [labName, setLabName] = useState('');
  const [labBuilding, setLabBuilding] = useState('');
  const [labLat, setLabLat] = useState('-7.9525');
  const [labLng, setLabLng] = useState('112.6139');
  const [labRadius, setLabRadius] = useState('50');
  const [labFormError, setLabFormError] = useState<string | null>(null);
  const [savingLab, setSavingLab] = useState(false);

  const startLocationWatcher = useCallback(async () => {
    setTrackingLoading(true);
    setLocationError(null);

    const initial = await getDeviceLocation();
    if (!initial.ok) {
      setLocationError(initial.message);
      setTrackingLoading(false);
      return null;
    }

    setUserCoords({
      latitude: initial.latitude,
      longitude: initial.longitude,
    });
    setTrackingLoading(false);

    try {
      return await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: 5,
          timeInterval: 5000,
        },
        (loc) => {
          setUserCoords({
            latitude: loc.coords.latitude,
            longitude: loc.coords.longitude,
          });
        }
      );
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let subscription: Location.LocationSubscription | null = null;
    let mounted = true;

    void getDeviceLocation().then(async (initial) => {
      if (!mounted) return;
      if (!initial.ok) {
        setLocationError(initial.message);
        setTrackingLoading(false);
        return;
      }

      setUserCoords({
        latitude: initial.latitude,
        longitude: initial.longitude,
      });
      setTrackingLoading(false);

      try {
        const sub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            distanceInterval: 5,
            timeInterval: 5000,
          },
          (loc) => {
            setUserCoords({
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
            });
          }
        );
        if (mounted) {
          subscription = sub;
        } else {
          sub.remove();
        }
      } catch {
        // Abaikan jika watcher gagal dimulai
      }
    });

    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);

  if (!currentUser) return null;

  const isAssistant = currentUser.role === 'aslab';
  const activeLab =
    labs.find((l) => l.id === selectedLabId) ?? labs[0] ?? null;

  const labSessions = activeLab
    ? sessions.filter(
        (s) =>
          s.labId === activeLab.id ||
          s.room.toLowerCase().includes(activeLab.name.toLowerCase())
      )
    : [];

  const ongoingSessions = labSessions.filter((s) => s.status === 'dibuka');
  const upcomingSessions = labSessions.filter(
    (s) => s.status === 'belum_dibuka'
  );

  const distanceToSelectedLab =
    activeLab && userCoords
      ? calculateDistanceMeters(
          userCoords.latitude,
          userCoords.longitude,
          activeLab.latitude,
          activeLab.longitude
        )
      : null;

  const openCreateLabModal = () => {
    setEditingLab(null);
    setLabName('');
    setLabBuilding('Gedung Fasilkom');
    setLabLat(userCoords ? userCoords.latitude.toFixed(6) : '-7.9525');
    setLabLng(userCoords ? userCoords.longitude.toFixed(6) : '112.6139');
    setLabRadius('50');
    setLabFormError(null);
    setLabModalVisible(true);
  };

  const openEditLabModal = (lab: LabLocation) => {
    setEditingLab(lab);
    setLabName(lab.name);
    setLabBuilding(lab.building);
    setLabLat(String(lab.latitude));
    setLabLng(String(lab.longitude));
    setLabRadius(String(lab.radiusMeters));
    setLabFormError(null);
    setLabModalVisible(true);
  };

  const handleUseCurrentGps = async () => {
    const res = await getDeviceLocation();
    if (!res.ok) {
      setLabFormError(res.message);
      return;
    }
    setLabLat(res.latitude.toFixed(6));
    setLabLng(res.longitude.toFixed(6));
  };

  const handleSaveLab = async () => {
    setLabFormError(null);
    const parsedLat = Number(labLat);
    const parsedLng = Number(labLng);
    const parsedRadius = Number(labRadius);

    if (!labName.trim() || !labBuilding.trim()) {
      setLabFormError('Nama laboratorium dan gedung wajib diisi.');
      return;
    }
    if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLng)) {
      setLabFormError('Koordinat latitude dan longitude harus berupa angka.');
      return;
    }
    if (!Number.isFinite(parsedRadius) || parsedRadius < 5) {
      setLabFormError('Radius minimal 5 meter.');
      return;
    }

    setSavingLab(true);
      const payload = {
        name: labName.trim(),
        courseName: 'Praktikum Umum',
        building: labBuilding.trim(),
        latitude: parsedLat,
        longitude: parsedLng,
        radiusMeters: Math.max(5, Math.round(parsedRadius)),
        gracePeriodMinutes: 15,
        fineAmount: 10000,
      };

    const result = editingLab
      ? await editLab(editingLab.id, payload)
      : await addLab(payload);
    setSavingLab(false);

    if (!result.ok) {
      setLabFormError(result.message);
      return;
    }
    setLabModalVisible(false);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <RoleHeaderBar />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <View style={styles.headerTextWrap}>
            <Text style={styles.pageTitle}>Peta Laboratorium Informatika</Text>
            <Text style={styles.pageSubtitle}>
              Ketuk marker lab untuk melihat praktikum berlangsung & berikutnya.
            </Text>
          </View>

          {isAssistant && (
            <Pressable
              onPress={openCreateLabModal}
              style={styles.addLabBtn}>
              <Ionicons name="add" size={18} color="#FFFFFF" />
              <Text style={styles.addLabBtnText}>Lab</Text>
            </Pressable>
          )}
        </View>

        {locationError && (
          <View style={styles.locationWarningCard}>
            <Ionicons name="warning-outline" size={20} color={LabColors.warning} />
            <Text style={styles.locationWarningText}>{locationError}</Text>
            <Pressable
              onPress={() => void startLocationWatcher()}
              style={styles.retryGpsBtn}>
              <Text style={styles.retryGpsText}>Coba Lagi</Text>
            </Pressable>
          </View>
        )}

        {trackingLoading && !userCoords && (
          <View style={styles.gpsLoadingStrip}>
            <ActivityIndicator size="small" color={LabColors.primary} />
            <Text style={styles.gpsLoadingText}>
              Mengaktifkan pelacakan lokasi perangkat...
            </Text>
          </View>
        )}

        {labs.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons
              name="map-outline"
              size={42}
              color={LabColors.textMuted}
            />
            <Text style={styles.emptyTitle}>Belum Ada Lokasi Laboratorium</Text>
            <Text style={styles.emptyDesc}>
              {isAssistant
                ? 'Tambahkan lokasi laboratorium beserta koordinat dan radius presensinya.'
                : 'Asisten belum menambahkan data lokasi laboratorium ke Firestore.'}
            </Text>
            {isAssistant && (
              <Pressable
                onPress={openCreateLabModal}
                style={styles.primaryActionBtn}>
                <Text style={styles.primaryActionBtnText}>
                  + Tambah Lokasi Lab
                </Text>
              </Pressable>
            )}
          </View>
        ) : (
          <>
            <LabMapView
              labs={labs}
              selectedLabId={activeLab?.id ?? null}
              onSelectLab={setSelectedLabId}
              userCoords={userCoords}
            />

            {/* Pilihan Cepat Lab */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.labChipRow}>
              {labs.map((lab) => {
                const selected = lab.id === activeLab?.id;
                return (
                  <Pressable
                    key={lab.id}
                    onPress={() => setSelectedLabId(lab.id)}
                    style={[styles.labChip, selected && styles.labChipActive]}>
                    <Text
                      style={[
                        styles.labChipText,
                        selected && styles.labChipTextActive,
                      ]}>
                      {lab.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {activeLab && (
              <View style={styles.labDetailCard}>
                <View style={styles.labDetailHeader}>
                  <View style={styles.labDetailTitleWrap}>
                    <Text style={styles.labDetailTitle}>{activeLab.name}</Text>
                    <Text style={styles.labDetailMeta}>
                      {activeLab.building} • Radius presensi{' '}
                      {activeLab.radiusMeters} m
                    </Text>
                    {distanceToSelectedLab !== null && (
                      <Text style={styles.distanceText}>
                        Jarak dari posisi Anda: {distanceToSelectedLab} m
                      </Text>
                    )}
                  </View>

                  {isAssistant && (
                    <View style={styles.labCrudBtns}>
                      <Pressable
                        onPress={() => openEditLabModal(activeLab)}
                        style={styles.iconBtn}>
                        <Ionicons
                          name="create-outline"
                          size={17}
                          color={LabColors.primary}
                        />
                      </Pressable>
                      <Pressable
                        onPress={() => void removeLab(activeLab.id)}
                        style={styles.iconBtnDanger}>
                        <Ionicons
                          name="trash-outline"
                          size={17}
                          color={LabColors.danger}
                        />
                      </Pressable>
                    </View>
                  )}
                </View>

                <View style={styles.activitySection}>
                  <Text style={styles.activityHeading}>
                    Sedang Berlangsung ({ongoingSessions.length})
                  </Text>
                  {ongoingSessions.length === 0 ? (
                    <Text style={styles.noActivityText}>
                      Tidak ada sesi praktikum yang sedang dibuka di lab ini.
                    </Text>
                  ) : (
                    ongoingSessions.map((session) => (
                      <Pressable
                        key={session.id}
                        onPress={() => router.push(`/session/${session.id}`)}
                        style={styles.activityCard}>
                        <View style={styles.activityInfo}>
                          <Text style={styles.activityTitle}>
                            {session.courseName} ({session.className})
                          </Text>
                          <Text style={styles.activityTime}>
                            {session.scheduleDate} • {session.timeRange}
                          </Text>
                        </View>
                        <StatusBadge status={session.status} />
                      </Pressable>
                    ))
                  )}
                </View>

                <View style={styles.activitySection}>
                  <Text style={styles.activityHeading}>
                    Praktikum Berikutnya ({upcomingSessions.length})
                  </Text>
                  {upcomingSessions.length === 0 ? (
                    <Text style={styles.noActivityText}>
                      Belum ada jadwal praktikum berikutnya di lab ini.
                    </Text>
                  ) : (
                    upcomingSessions.map((session) => (
                      <Pressable
                        key={session.id}
                        onPress={() => router.push(`/session/${session.id}`)}
                        style={styles.activityCard}>
                        <View style={styles.activityInfo}>
                          <Text style={styles.activityTitle}>
                            {session.courseName} ({session.className})
                          </Text>
                          <Text style={styles.activityTime}>
                            {session.scheduleDate} • {session.timeRange}
                          </Text>
                        </View>
                        <StatusBadge status={session.status} />
                      </Pressable>
                    ))
                  )}
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* Modal Tambah / Edit Lokasi Lab */}
      <Modal
        animationType="slide"
        transparent
        visible={labModalVisible}
        onRequestClose={() => setLabModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingLab
                  ? 'Ubah Lokasi Laboratorium'
                  : 'Tambah Lokasi Laboratorium'}
              </Text>
              <Pressable onPress={() => setLabModalVisible(false)}>
                <Ionicons
                  name="close"
                  size={22}
                  color={LabColors.textSecondary}
                />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.formStack}>
                {labFormError && (
                  <Text style={styles.formErrorText}>{labFormError}</Text>
                )}

                <Text style={styles.inputLabel}>Nama Laboratorium</Text>
                <TextInput
                  value={labName}
                  onChangeText={setLabName}
                  placeholder="Contoh: Lab Mobile Computing (R.302)"
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.input}
                />

                <Text style={styles.inputLabel}>Gedung / Lokasi</Text>
                <TextInput
                  value={labBuilding}
                  onChangeText={setLabBuilding}
                  placeholder="Contoh: Gedung Fasilkom Lt. 3"
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.input}
                />

                <Pressable
                  onPress={handleUseCurrentGps}
                  style={styles.gpsFillBtn}>
                  <Ionicons name="locate" size={16} color={LabColors.primary} />
                  <Text style={styles.gpsFillBtnText}>
                    Gunakan Koordinat GPS Saya Saat Ini
                  </Text>
                </Pressable>

                <View style={styles.coordRow}>
                  <View style={styles.coordCol}>
                    <Text style={styles.inputLabel}>Latitude</Text>
                    <TextInput
                      value={labLat}
                      onChangeText={setLabLat}
                      keyboardType="numeric"
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.coordCol}>
                    <Text style={styles.inputLabel}>Longitude</Text>
                    <TextInput
                      value={labLng}
                      onChangeText={setLabLng}
                      keyboardType="numeric"
                      style={styles.input}
                    />
                  </View>
                </View>

                <Text style={styles.inputLabel}>Radius Presensi (Meter)</Text>
                <TextInput
                  value={labRadius}
                  onChangeText={setLabRadius}
                  keyboardType="numeric"
                  placeholder="50"
                  placeholderTextColor={LabColors.textMuted}
                  style={styles.input}
                />

                <Pressable
                  onPress={handleSaveLab}
                  disabled={savingLab}
                  style={styles.saveLabBtn}>
                  {savingLab ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveLabBtnText}>
                      {editingLab ? 'Simpan Perubahan' : 'Simpan Lokasi Lab'}
                    </Text>
                  )}
                </Pressable>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  headerTextWrap: {
    flex: 1,
    gap: 2,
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
  addLabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: LabColors.assistantAccent,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addLabBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  locationWarningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: LabColors.warningBg,
    padding: 12,
    borderRadius: 12,
  },
  locationWarningText: {
    flex: 1,
    fontSize: 12,
    color: LabColors.warning,
    fontWeight: '600',
  },
  retryGpsBtn: {
    backgroundColor: LabColors.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  retryGpsText: {
    fontSize: 11,
    fontWeight: '800',
    color: LabColors.primary,
  },
  gpsLoadingStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: LabColors.surface,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: LabColors.border,
  },
  gpsLoadingText: {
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
    backgroundColor: LabColors.assistantAccent,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  primaryActionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  labChipRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  labChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: LabColors.surface,
    borderWidth: 1,
    borderColor: LabColors.border,
  },
  labChipActive: {
    backgroundColor: LabColors.primary,
    borderColor: LabColors.primary,
  },
  labChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.textSecondary,
  },
  labChipTextActive: {
    color: '#FFFFFF',
  },
  labDetailCard: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 14,
  },
  labDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  labDetailTitleWrap: {
    flex: 1,
    gap: 3,
  },
  labDetailTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  labDetailMeta: {
    fontSize: 12,
    color: LabColors.textSecondary,
  },
  distanceText: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.primary,
  },
  labCrudBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  iconBtn: {
    padding: 7,
    borderRadius: 8,
    backgroundColor: LabColors.primaryLight,
  },
  iconBtnDanger: {
    padding: 7,
    borderRadius: 8,
    backgroundColor: LabColors.dangerBg,
  },
  activitySection: {
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: LabColors.border,
  },
  activityHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  noActivityText: {
    fontSize: 12,
    color: LabColors.textMuted,
  },
  activityCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    backgroundColor: LabColors.background,
    padding: 11,
    borderRadius: 12,
  },
  activityInfo: {
    flex: 1,
    gap: 2,
  },
  activityTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.textPrimary,
  },
  activityTime: {
    fontSize: 11,
    color: LabColors.textSecondary,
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
  gpsFillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: LabColors.primaryLight,
    paddingVertical: 10,
    borderRadius: 10,
  },
  gpsFillBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: LabColors.primaryDark,
  },
  coordRow: {
    flexDirection: 'row',
    gap: 10,
  },
  coordCol: {
    flex: 1,
    gap: 6,
  },
  saveLabBtn: {
    backgroundColor: LabColors.assistantAccent,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  saveLabBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
