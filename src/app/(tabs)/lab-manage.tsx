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
import {
  BulkLabDraftRow,
  BulkMemberDraftRow,
  BulkTemplateKind,
  downloadCsvTemplate,
  getCsvTemplateSample,
  parseBulkLabCsv,
  parseBulkMemberCsv,
} from '@/services/bulkTemplateService';
import { getDeviceLocation } from '@/services/locationService';
import { LabLocation } from '@/types/labsync';

export default function LabManageScreen() {
  const {
    currentUser,
    labs,
    students,
    aspraks,
    addLab,
    editLab,
    removeLab,
    bulkCreateLabs,
    bulkAssignMembersToLab,
    moveMemberBetweenLabs,
  } = useLabSync();

  const [statusBanner, setStatusBanner] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Single Lab Modal
  const [labModalVisible, setLabModalVisible] = useState(false);
  const [editingLab, setEditingLab] = useState<LabLocation | null>(null);
  const [labName, setLabName] = useState('');
  const [labBuilding, setLabBuilding] = useState('Gedung Fasilkom');
  const [labLat, setLabLat] = useState('-7.9525');
  const [labLng, setLabLng] = useState('112.6139');
  const [labRadius, setLabRadius] = useState('50');
  const [labGrace, setLabGrace] = useState('15');
  const [labFine, setLabFine] = useState('10000');
  const [labFormError, setLabFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Separate Bulk Insert Modal (labs | students | aspraks)
  const [bulkKind, setBulkKind] = useState<BulkTemplateKind | null>(null);
  const [bulkCourseName, setBulkCourseName] = useState('Pemrograman Perangkat Bergerak');
  const [bulkTargetLabId, setBulkTargetLabId] = useState('');
  const [csvInput, setCsvInput] = useState('');
  const [bulkFormError, setBulkFormError] = useState<string | null>(null);
  const [labDraftRows, setLabDraftRows] = useState<BulkLabDraftRow[]>([]);
  const [memberDraftRows, setMemberDraftRows] = useState<BulkMemberDraftRow[]>(
    []
  );

  // Move Member Modal (Praktikan / Asprak)
  const [moveModal, setMoveModal] = useState<{
    memberType: 'student' | 'asprak';
    uid: string;
    name: string;
    fromLabId: string;
  } | null>(null);
  const [moveTargetLabId, setMoveTargetLabId] = useState('');

  if (!currentUser || currentUser.role !== 'aslab') {
    return null;
  }

  const openSingleLabModal = (lab?: LabLocation) => {
    if (lab) {
      setEditingLab(lab);
      setLabName(lab.name);
      setLabBuilding(lab.building);
      setLabLat(String(lab.latitude));
      setLabLng(String(lab.longitude));
      setLabRadius(String(lab.radiusMeters));
      setLabGrace(String(lab.gracePeriodMinutes));
      setLabFine(String(lab.fineAmount));
    } else {
      setEditingLab(null);
      setLabName('');
      setLabBuilding('Gedung Fasilkom');
      setLabLat('-7.9525');
      setLabLng('112.6139');
      setLabRadius('50');
      setLabGrace('15');
      setLabFine('10000');
    }
    setLabFormError(null);
    setLabModalVisible(true);
  };

  const handleSaveSingleLab = async () => {
    setLabFormError(null);
    const lat = Number(labLat);
    const lng = Number(labLng);
    const radius = Number(labRadius);
    const grace = Number(labGrace);
    const fine = Number(labFine);

    if (!labName.trim() || !labBuilding.trim()) {
      setLabFormError('Nama laboratorium dan gedung wajib diisi.');
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setLabFormError('Koordinat latitude dan longitude tidak valid.');
      return;
    }

    setSaving(true);
    const payload = {
      name: labName.trim(),
      building: labBuilding.trim(),
      latitude: lat,
      longitude: lng,
      radiusMeters: Math.max(5, Math.round(radius || 50)),
      gracePeriodMinutes: Math.max(0, Math.round(grace || 15)),
      fineAmount: Math.max(0, Math.round(fine || 10000)),
    };

    const res = editingLab
      ? await editLab(editingLab.id, payload)
      : await addLab(payload);
    setSaving(false);
    if (res.ok) {
      setStatusBanner(res);
      setLabModalVisible(false);
    } else {
      setLabFormError(res.message);
    }
  };

  const openBulkModal = (kind: BulkTemplateKind) => {
    setBulkKind(kind);
    setBulkTargetLabId(labs[0]?.id ?? '');
    setCsvInput('');
    setLabDraftRows([]);
    setMemberDraftRows([]);
    setBulkFormError(null);
  };

  const handleParseCsv = () => {
    setBulkFormError(null);
    if (!bulkKind) return;
    if (bulkKind === 'labs') {
      setLabDraftRows(parseBulkLabCsv(csvInput));
    } else {
      setMemberDraftRows(parseBulkMemberCsv(csvInput));
    }
  };

  const handleSubmitBulk = async () => {
    setBulkFormError(null);
    if (!bulkKind) return;
    setSaving(true);
    let res: { ok: boolean; message: string };

    if (bulkKind === 'labs') {
      res = await bulkCreateLabs(bulkCourseName, labDraftRows);
    } else {
      res = await bulkAssignMembersToLab(
        bulkTargetLabId,
        bulkKind === 'students' ? 'student' : 'asprak',
        memberDraftRows
      );
    }

    setSaving(false);
    if (res.ok) {
      setStatusBanner(res);
      setBulkKind(null);
    } else {
      setBulkFormError(res.message);
    }
  };

  const handleConfirmMove = async () => {
    if (!moveModal || !moveTargetLabId) return;
    setSaving(true);
    const res = await moveMemberBetweenLabs(
      moveModal.memberType,
      moveModal.uid,
      moveModal.fromLabId,
      moveTargetLabId
    );
    setSaving(false);
    setStatusBanner(res);
    if (res.ok) {
      setMoveModal(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <RoleHeaderBar />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.headerBlock}>
          <Text style={styles.pageTitle}>Manajemen Laboratorium (Aslab)</Text>
          <Text style={styles.pageSubtitle}>
            Kelola lab, batas lokasi & keterlambatan, serta distribusi praktikan
            & asprak.
          </Text>
        </View>

        {statusBanner && (
          <View
            style={[
              styles.banner,
              statusBanner.ok ? styles.bannerOk : styles.bannerErr,
            ]}>
            <Text
              style={[
                styles.bannerText,
                { color: statusBanner.ok ? LabColors.success : LabColors.danger },
              ]}>
              {statusBanner.message}
            </Text>
            <Pressable onPress={() => setStatusBanner(null)}>
              <Ionicons name="close" size={16} color={LabColors.textSecondary} />
            </Pressable>
          </View>
        )}

        {/* Single Insert Lab */}
        <Pressable
          onPress={() => openSingleLabModal()}
          style={styles.primaryAddBtn}>
          <Ionicons name="add-circle" size={18} color="#FFFFFF" />
          <Text style={styles.primaryAddBtnText}>
            Tambah Laboratorium (Single)
          </Text>
        </Pressable>

        {/* 3 Fitur Bulk Insert Terpisah */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Bulk Insert Terpisah (CSV)</Text>
          <Text style={styles.sectionDesc}>
            Pilih jenis bulk insert sesuai kebutuhan. Setiap opsi menyediakan
            file template dan preview list interaktif.
          </Text>
          <View style={styles.bulkBtnCol}>
            <Pressable
              onPress={() => openBulkModal('labs')}
              style={styles.bulkOptionBtn}>
              <Ionicons name="business-outline" size={18} color="#6D28D9" />
              <Text style={styles.bulkOptionText}>
                1. Bulk Insert Laboratorium (per Mata Kuliah)
              </Text>
            </Pressable>
            <Pressable
              onPress={() => openBulkModal('students')}
              style={styles.bulkOptionBtn}>
              <Ionicons name="school-outline" size={18} color={LabColors.primary} />
              <Text style={styles.bulkOptionText}>
                2. Bulk Insert Praktikan ke Lab Tertentu
              </Text>
            </Pressable>
            <Pressable
              onPress={() => openBulkModal('aspraks')}
              style={styles.bulkOptionBtn}>
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color={LabColors.assistantAccent}
              />
              <Text style={styles.bulkOptionText}>
                3. Bulk Insert Asprak ke Lab Tertentu
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Daftar Laboratorium & Distribusi Anggota */}
        {labs.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="business-outline" size={38} color={LabColors.textMuted} />
            <Text style={styles.emptyTitle}>Belum Ada Laboratorium</Text>
            <Text style={styles.emptyDesc}>
              Tambahkan laboratorium secara single atau bulk insert di atas.
            </Text>
          </View>
        ) : (
          labs.map((lab) => {
            const labStudents = students.filter((s) =>
              (lab.studentUids ?? []).includes(s.uid)
            );
            const labAspraks = aspraks.filter((a) =>
              (lab.asprakUids ?? []).includes(a.uid)
            );

            return (
              <View key={lab.id} style={styles.labCard}>
                <View style={styles.labCardHeader}>
                  <View style={styles.labCardTitleWrap}>
                    <Text style={styles.labCardTitle}>{lab.name}</Text>
                    <Text style={styles.labCardSub}>{lab.building}</Text>
                    <Text style={styles.labCardMeta}>
                      Radius {lab.radiusMeters} m • Toleransi{' '}
                      {lab.gracePeriodMinutes} mnt • Denda Rp{' '}
                      {lab.fineAmount.toLocaleString('id-ID')}
                    </Text>
                  </View>
                  <View style={styles.labCardActions}>
                    <Pressable
                      onPress={() => openSingleLabModal(lab)}
                      style={styles.iconBtn}>
                      <Ionicons
                        name="create-outline"
                        size={16}
                        color={LabColors.primary}
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => void removeLab(lab.id)}
                      style={styles.iconBtnDanger}>
                      <Ionicons
                        name="trash-outline"
                        size={16}
                        color={LabColors.danger}
                      />
                    </Pressable>
                  </View>
                </View>

                {/* Daftar Asprak di Lab */}
                <View style={styles.memberSection}>
                  <Text style={styles.memberHeading}>
                    Asprak ({labAspraks.length})
                  </Text>
                  {labAspraks.length === 0 ? (
                    <Text style={styles.memberEmpty}>
                      Belum ada asprak ditugaskan.
                    </Text>
                  ) : (
                    labAspraks.map((asp) => (
                      <View key={asp.uid} style={styles.memberRow}>
                        <Text style={styles.memberName}>
                          {asp.name} ({asp.identifier})
                        </Text>
                        {labs.length > 1 && (
                          <Pressable
                            onPress={() => {
                              const other = labs.find((l) => l.id !== lab.id);
                              setMoveTargetLabId(other?.id ?? '');
                              setMoveModal({
                                memberType: 'asprak',
                                uid: asp.uid,
                                name: asp.name,
                                fromLabId: lab.id,
                              });
                            }}
                            style={styles.moveBtn}>
                            <Text style={styles.moveBtnText}>Pindah Lab</Text>
                          </Pressable>
                        )}
                      </View>
                    ))
                  )}
                </View>

                {/* Daftar Praktikan di Lab */}
                <View style={styles.memberSection}>
                  <Text style={styles.memberHeading}>
                    Praktikan ({labStudents.length})
                  </Text>
                  {labStudents.length === 0 ? (
                    <Text style={styles.memberEmpty}>
                      Belum ada praktikan di lab ini.
                    </Text>
                  ) : (
                    labStudents.map((stu) => (
                      <View key={stu.uid} style={styles.memberRow}>
                        <Text style={styles.memberName}>
                          {stu.name} ({stu.identifier})
                        </Text>
                        {labs.length > 1 && (
                          <Pressable
                            onPress={() => {
                              const other = labs.find((l) => l.id !== lab.id);
                              setMoveTargetLabId(other?.id ?? '');
                              setMoveModal({
                                memberType: 'student',
                                uid: stu.uid,
                                name: stu.name,
                                fromLabId: lab.id,
                              });
                            }}
                            style={styles.moveBtn}>
                            <Text style={styles.moveBtnText}>Pindah Lab</Text>
                          </Pressable>
                        )}
                      </View>
                    ))
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Modal Single Insert / Edit Lab */}
      <Modal
        animationType="slide"
        transparent
        visible={labModalVisible}
        onRequestClose={() => setLabModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingLab ? 'Ubah Konfigurasi Lab' : 'Tambah Laboratorium'}
              </Text>
              <Pressable onPress={() => setLabModalVisible(false)}>
                <Ionicons name="close" size={22} color={LabColors.textSecondary} />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.formStack}>
                {labFormError && (
                  <View style={[styles.banner, styles.bannerErr]}>
                    <Text style={[styles.bannerText, { color: LabColors.danger }]}>
                      {labFormError}
                    </Text>
                  </View>
                )}
                <Text style={styles.inputLabel}>Nama Laboratorium</Text>
                <TextInput
                  value={labName}
                  onChangeText={setLabName}
                  placeholder="Contoh: Lab PPK A1 (R.301)"
                  style={styles.input}
                />
                <Text style={styles.inputLabel}>Gedung / Ruangan</Text>
                <TextInput
                  value={labBuilding}
                  onChangeText={setLabBuilding}
                  style={styles.input}
                />

                <Pressable
                  onPress={async () => {
                    const res = await getDeviceLocation();
                    if (res.ok) {
                      setLabLat(res.latitude.toFixed(6));
                      setLabLng(res.longitude.toFixed(6));
                    }
                  }}
                  style={styles.gpsBtn}>
                  <Ionicons name="locate" size={16} color={LabColors.primary} />
                  <Text style={styles.gpsBtnText}>
                    Ambil Koordinat GPS Saat Ini
                  </Text>
                </Pressable>

                <View style={styles.twoColRow}>
                  <View style={styles.col}>
                    <Text style={styles.inputLabel}>Latitude</Text>
                    <TextInput
                      value={labLat}
                      onChangeText={setLabLat}
                      keyboardType="numeric"
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.col}>
                    <Text style={styles.inputLabel}>Longitude</Text>
                    <TextInput
                      value={labLng}
                      onChangeText={setLabLng}
                      keyboardType="numeric"
                      style={styles.input}
                    />
                  </View>
                </View>

                <View style={styles.twoColRow}>
                  <View style={styles.col}>
                    <Text style={styles.inputLabel}>Radius (meter)</Text>
                    <TextInput
                      value={labRadius}
                      onChangeText={setLabRadius}
                      keyboardType="numeric"
                      style={styles.input}
                    />
                  </View>
                  <View style={styles.col}>
                    <Text style={styles.inputLabel}>Toleransi (menit)</Text>
                    <TextInput
                      value={labGrace}
                      onChangeText={setLabGrace}
                      keyboardType="numeric"
                      style={styles.input}
                    />
                  </View>
                </View>

                <Text style={styles.inputLabel}>Nominal Denda Tetap (Rp)</Text>
                <TextInput
                  value={labFine}
                  onChangeText={setLabFine}
                  keyboardType="numeric"
                  style={styles.input}
                />

                <Pressable
                  onPress={handleSaveSingleLab}
                  disabled={saving}
                  style={styles.saveBtn}>
                  {saving ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveBtnText}>Simpan Laboratorium</Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal 3 Bulk Insert Terpisah + Download Template + ScrollView Preview */}
      <Modal
        animationType="slide"
        transparent
        visible={Boolean(bulkKind)}
        onRequestClose={() => setBulkKind(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {bulkKind === 'labs'
                  ? 'Bulk Insert Laboratorium'
                  : bulkKind === 'students'
                  ? 'Bulk Insert Praktikan'
                  : 'Bulk Insert Asprak'}
              </Text>
              <Pressable onPress={() => setBulkKind(null)}>
                <Ionicons name="close" size={22} color={LabColors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.formStack}>
                {bulkFormError && (
                  <View style={[styles.banner, styles.bannerErr]}>
                    <Text style={[styles.bannerText, { color: LabColors.danger }]}>
                      {bulkFormError}
                    </Text>
                  </View>
                )}
                {bulkKind === 'labs' ? (
                  <>
                    <Text style={styles.inputLabel}>
                      Mata Kuliah untuk Semua Lab
                    </Text>
                    <TextInput
                      value={bulkCourseName}
                      onChangeText={setBulkCourseName}
                      style={styles.input}
                    />
                  </>
                ) : (
                  <>
                    <Text style={styles.inputLabel}>
                      Pilih Laboratorium Tujuan
                    </Text>
                    <View style={styles.chipWrap}>
                      {labs.map((l) => {
                        const selected = l.id === bulkTargetLabId;
                        return (
                          <Pressable
                            key={l.id}
                            onPress={() => setBulkTargetLabId(l.id)}
                            style={[
                              styles.chip,
                              selected && styles.chipActive,
                            ]}>
                            <Text
                              style={[
                                styles.chipText,
                                selected && styles.chipTextActive,
                              ]}>
                              {l.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                )}

                <View style={styles.twoColRow}>
                  <Pressable
                    onPress={async () => {
                      if (!bulkKind) return;
                      const res = await downloadCsvTemplate(bulkKind);
                      setStatusBanner(res);
                    }}
                    style={styles.templateBtn}>
                    <Ionicons
                      name="download-outline"
                      size={16}
                      color={LabColors.primary}
                    />
                    <Text style={styles.templateBtnText}>Unduh Template</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      if (!bulkKind) return;
                      setCsvInput(getCsvTemplateSample(bulkKind));
                    }}
                    style={styles.sampleBtn}>
                    <Text style={styles.sampleBtnText}>Isi Contoh CSV</Text>
                  </Pressable>
                </View>

                <Text style={styles.inputLabel}>Tempel Isi CSV di Sini</Text>
                <TextInput
                  value={csvInput}
                  onChangeText={setCsvInput}
                  multiline
                  numberOfLines={4}
                  placeholder="Tempel baris CSV sesuai template..."
                  style={styles.textArea}
                />

                <Pressable onPress={handleParseCsv} style={styles.parseBtn}>
                  <Text style={styles.parseBtnText}>
                    Proses ke Daftar Preview
                  </Text>
                </Pressable>

                {/* Preview List dalam ScrollView (Accept/Deny & Editable Fields) */}
                {bulkKind === 'labs' && labDraftRows.length > 0 && (
                  <View style={styles.previewSection}>
                    <Text style={styles.inputLabel}>
                      Preview Data Lab ({labDraftRows.length} baris)
                    </Text>
                    {labDraftRows.map((row, idx) => (
                      <View
                        key={row.rowId}
                        style={[
                          styles.draftCard,
                          !row.accepted && styles.draftCardDenied,
                        ]}>
                        <View style={styles.draftHeader}>
                          <Text style={styles.draftIndex}>Baris #{idx + 1}</Text>
                          <Pressable
                            onPress={() =>
                              setLabDraftRows((prev) =>
                                prev.map((r) =>
                                  r.rowId === row.rowId
                                    ? { ...r, accepted: !r.accepted }
                                    : r
                                )
                              )
                            }
                            style={[
                              styles.acceptToggleBtn,
                              {
                                backgroundColor: row.accepted
                                  ? LabColors.successBg
                                  : LabColors.dangerBg,
                              },
                            ]}>
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: '800',
                                color: row.accepted
                                  ? LabColors.success
                                  : LabColors.danger,
                              }}>
                              {row.accepted ? 'Accept' : 'Deny'}
                            </Text>
                          </Pressable>
                        </View>
                        <TextInput
                          value={row.name}
                          onChangeText={(val) =>
                            setLabDraftRows((prev) =>
                              prev.map((r) =>
                                r.rowId === row.rowId ? { ...r, name: val } : r
                              )
                            )
                          }
                          placeholder="Nama Lab (wajib)"
                          style={styles.smallInput}
                        />
                        <TextInput
                          value={row.building}
                          onChangeText={(val) =>
                            setLabDraftRows((prev) =>
                              prev.map((r) =>
                                r.rowId === row.rowId
                                  ? { ...r, building: val }
                                  : r
                              )
                            )
                          }
                          placeholder="Gedung"
                          style={styles.smallInput}
                        />
                        <View style={styles.twoColRow}>
                          <TextInput
                            value={row.latitude}
                            onChangeText={(val) =>
                              setLabDraftRows((prev) =>
                                prev.map((r) =>
                                  r.rowId === row.rowId
                                    ? { ...r, latitude: val }
                                    : r
                                )
                              )
                            }
                            placeholder="Latitude"
                            style={[styles.smallInput, { flex: 1 }]}
                          />
                          <TextInput
                            value={row.longitude}
                            onChangeText={(val) =>
                              setLabDraftRows((prev) =>
                                prev.map((r) =>
                                  r.rowId === row.rowId
                                    ? { ...r, longitude: val }
                                    : r
                                )
                              )
                            }
                            placeholder="Longitude"
                            style={[styles.smallInput, { flex: 1 }]}
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                {bulkKind !== 'labs' && memberDraftRows.length > 0 && (
                  <View style={styles.previewSection}>
                    <Text style={styles.inputLabel}>
                      Preview Data ({memberDraftRows.length} baris)
                    </Text>
                    {memberDraftRows.map((row, idx) => (
                      <View
                        key={row.rowId}
                        style={[
                          styles.draftCard,
                          !row.accepted && styles.draftCardDenied,
                        ]}>
                        <View style={styles.draftHeader}>
                          <Text style={styles.draftIndex}>Baris #{idx + 1}</Text>
                          <Pressable
                            onPress={() =>
                              setMemberDraftRows((prev) =>
                                prev.map((r) =>
                                  r.rowId === row.rowId
                                    ? { ...r, accepted: !r.accepted }
                                    : r
                                )
                              )
                            }
                            style={[
                              styles.acceptToggleBtn,
                              {
                                backgroundColor: row.accepted
                                  ? LabColors.successBg
                                  : LabColors.dangerBg,
                              },
                            ]}>
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: '800',
                                color: row.accepted
                                  ? LabColors.success
                                  : LabColors.danger,
                              }}>
                              {row.accepted ? 'Accept' : 'Deny'}
                            </Text>
                          </Pressable>
                        </View>
                        <TextInput
                          value={row.identifier}
                          onChangeText={(val) =>
                            setMemberDraftRows((prev) =>
                              prev.map((r) =>
                                r.rowId === row.rowId
                                  ? { ...r, identifier: val }
                                  : r
                              )
                            )
                          }
                          placeholder={
                            bulkKind === 'students' ? 'NIM' : 'Kode Asprak'
                          }
                          style={styles.smallInput}
                        />
                        <TextInput
                          value={row.name}
                          onChangeText={(val) =>
                            setMemberDraftRows((prev) =>
                              prev.map((r) =>
                                r.rowId === row.rowId ? { ...r, name: val } : r
                              )
                            )
                          }
                          placeholder="Nama Lengkap"
                          style={styles.smallInput}
                        />
                        <TextInput
                          value={row.email}
                          onChangeText={(val) =>
                            setMemberDraftRows((prev) =>
                              prev.map((r) =>
                                r.rowId === row.rowId ? { ...r, email: val } : r
                              )
                            )
                          }
                          placeholder="Email"
                          style={styles.smallInput}
                        />
                      </View>
                    ))}
                  </View>
                )}

                {((bulkKind === 'labs' && labDraftRows.length > 0) ||
                  (bulkKind !== 'labs' && memberDraftRows.length > 0)) && (
                  <Pressable
                    onPress={handleSubmitBulk}
                    disabled={saving}
                    style={styles.saveBtn}>
                    {saving ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.saveBtnText}>
                        Simpan Baris yang Diterima
                      </Text>
                    )}
                  </Pressable>
                )}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal Pindah Praktikan / Asprak antar Lab */}
      <Modal
        animationType="fade"
        transparent
        visible={Boolean(moveModal)}
        onRequestClose={() => setMoveModal(null)}>
        <View style={styles.centerBackdrop}>
          <View style={styles.centerBox}>
            <Text style={styles.modalTitle}>
              Pindahkan{' '}
              {moveModal?.memberType === 'student' ? 'Praktikan' : 'Asprak'}
            </Text>
            <Text style={styles.modalDesc}>
              Pilih laboratorium tujuan untuk {moveModal?.name} (jadwal
              praktikum tidak berubah).
            </Text>
            <View style={styles.chipWrap}>
              {labs
                .filter((l) => l.id !== moveModal?.fromLabId)
                .map((l) => {
                  const selected = l.id === moveTargetLabId;
                  return (
                    <Pressable
                      key={l.id}
                      onPress={() => setMoveTargetLabId(l.id)}
                      style={[styles.chip, selected && styles.chipActive]}>
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextActive,
                        ]}>
                        {l.name}
                      </Text>
                    </Pressable>
                  );
                })}
            </View>
            <View style={styles.twoColRow}>
              <Pressable
                onPress={() => setMoveModal(null)}
                style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Batal</Text>
              </Pressable>
              <Pressable onPress={handleConfirmMove} style={styles.confirmMoveBtn}>
                <Text style={styles.saveBtnText}>Pindahkan</Text>
              </Pressable>
            </View>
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
  pageSubtitle: { fontSize: 12, color: LabColors.textSecondary },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 11,
    borderRadius: 10,
    gap: 8,
  },
  bannerOk: { backgroundColor: LabColors.successBg },
  bannerErr: { backgroundColor: LabColors.dangerBg },
  bannerText: { flex: 1, fontSize: 12, fontWeight: '700' },
  primaryAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#6D28D9',
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryAddBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  card: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: LabColors.textPrimary },
  sectionDesc: { fontSize: 12, color: LabColors.textSecondary, lineHeight: 17 },
  bulkBtnCol: { gap: 8 },
  bulkOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: LabColors.background,
    borderWidth: 1,
    borderColor: LabColors.border,
    padding: 11,
    borderRadius: 10,
  },
  bulkOptionText: { fontSize: 13, fontWeight: '700', color: LabColors.textPrimary },
  emptyCard: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: LabColors.textPrimary },
  emptyDesc: { fontSize: 13, color: LabColors.textMuted, textAlign: 'center' },
  labCard: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 10,
  },
  labCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  labCardTitleWrap: { flex: 1, gap: 2 },
  labCardTitle: { fontSize: 15, fontWeight: '800', color: LabColors.textPrimary },
  labCardSub: { fontSize: 12, color: LabColors.textSecondary },
  labCardMeta: { fontSize: 11, color: LabColors.primaryDark, fontWeight: '600' },
  labCardActions: { flexDirection: 'row', gap: 6 },
  iconBtn: { padding: 6, borderRadius: 8, backgroundColor: LabColors.primaryLight },
  iconBtnDanger: { padding: 6, borderRadius: 8, backgroundColor: LabColors.dangerBg },
  memberSection: {
    borderTopWidth: 1,
    borderTopColor: LabColors.border,
    paddingTop: 8,
    gap: 6,
  },
  memberHeading: { fontSize: 12, fontWeight: '800', color: LabColors.textSecondary },
  memberEmpty: { fontSize: 12, color: LabColors.textMuted },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: LabColors.background,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  memberName: { fontSize: 12, fontWeight: '600', color: LabColors.textPrimary, flex: 1 },
  moveBtn: {
    backgroundColor: LabColors.primaryLight,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  moveBtnText: { fontSize: 11, fontWeight: '700', color: LabColors.primaryDark },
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
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: LabColors.textPrimary },
  modalDesc: { fontSize: 13, color: LabColors.textSecondary, lineHeight: 18 },
  formStack: { gap: 10, paddingBottom: 16 },
  inputLabel: { fontSize: 12, fontWeight: '700', color: LabColors.textSecondary },
  input: {
    borderWidth: 1,
    borderColor: LabColors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: LabColors.textPrimary,
    backgroundColor: LabColors.background,
  },
  textArea: {
    borderWidth: 1,
    borderColor: LabColors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 12,
    color: LabColors.textPrimary,
    backgroundColor: LabColors.background,
    minHeight: 86,
    textAlignVertical: 'top',
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: LabColors.primaryLight,
    paddingVertical: 9,
    borderRadius: 10,
  },
  gpsBtnText: { fontSize: 12, fontWeight: '700', color: LabColors.primaryDark },
  twoColRow: { flexDirection: 'row', gap: 10 },
  col: { flex: 1, gap: 5 },
  saveBtn: {
    backgroundColor: '#6D28D9',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  saveBtnText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: LabColors.border,
    backgroundColor: LabColors.background,
  },
  chipActive: { borderColor: '#6D28D9', backgroundColor: '#EDE9FE' },
  chipText: { fontSize: 12, color: LabColors.textSecondary, fontWeight: '600' },
  chipTextActive: { color: '#6D28D9', fontWeight: '700' },
  templateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: LabColors.primaryLight,
    paddingVertical: 9,
    borderRadius: 10,
  },
  templateBtnText: { fontSize: 12, fontWeight: '700', color: LabColors.primaryDark },
  sampleBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: LabColors.surfaceMuted,
    paddingVertical: 9,
    borderRadius: 10,
  },
  sampleBtnText: { fontSize: 12, fontWeight: '700', color: LabColors.textSecondary },
  parseBtn: {
    backgroundColor: LabColors.primary,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  parseBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  previewSection: { gap: 8, marginTop: 4 },
  draftCard: {
    backgroundColor: LabColors.background,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 6,
  },
  draftCardDenied: { opacity: 0.55 },
  draftHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  draftIndex: { fontSize: 12, fontWeight: '800', color: LabColors.textPrimary },
  acceptToggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  smallInput: {
    borderWidth: 1,
    borderColor: LabColors.border,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
    fontSize: 12,
    color: LabColors.textPrimary,
    backgroundColor: LabColors.surface,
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
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: LabColors.border,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '700', color: LabColors.textSecondary },
  confirmMoveBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#6D28D9',
    alignItems: 'center',
  },
});
