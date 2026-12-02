import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { LabColors } from '@/constants/labsyncTheme';
import { useLabSync } from '@/context/LabSyncContext';

export function RoleHeaderBar() {
  const { currentUser, logout, connectionError, clearConnectionError } =
    useLabSync();
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);

  if (!currentUser) {
    return null;
  }

  const isAslab = currentUser.role === 'aslab';
  const isAsprak = currentUser.role === 'asprak';
  const isStaff = isAslab || isAsprak;
  const roleLabel = isAslab ? 'Aslab' : isAsprak ? 'Asprak' : 'Praktikan';
  const roleBg = isAslab
    ? '#EDE9FE'
    : isAsprak
    ? LabColors.assistantLight
    : LabColors.studentLight;
  const roleColor = isAslab
    ? '#6D28D9'
    : isAsprak
    ? LabColors.assistantAccent
    : LabColors.studentAccent;

  return (
    <>
      <View style={styles.headerContainer}>
        <View style={styles.brandRow}>
          <View style={styles.logoBox}>
            <Ionicons name="flask" size={18} color="#FFFFFF" />
          </View>
          <View style={styles.brandTextGroup}>
            <Text style={styles.brandTitle}>LabSync</Text>
            <Text style={styles.brandSubtitle}>
              Sinkronisasi Real-Time • Firestore
            </Text>
          </View>
          <Pressable
            onPress={() => setLogoutModalVisible(true)}
            style={({ pressed }) => [
              styles.logoutIconBtn,
              pressed && styles.pressedOpacity,
            ]}>
            <Ionicons name="log-out-outline" size={18} color={LabColors.danger} />
          </Pressable>
        </View>

        <View style={styles.userCardRow}>
          <View style={[styles.rolePill, { backgroundColor: roleBg }]}>
            <Text style={[styles.rolePillText, { color: roleColor }]}>
              {roleLabel}
            </Text>
          </View>
          <View style={styles.userInfoText}>
            <Text style={styles.userName} numberOfLines={1}>
              {currentUser.name}
            </Text>
            <Text style={styles.userMeta} numberOfLines={1}>
              {currentUser.identifier} • {currentUser.email}
            </Text>
          </View>
          <View style={styles.liveDotRow}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>Live</Text>
          </View>
        </View>

        {connectionError && (
          <View style={styles.errorBanner}>
            <Ionicons name="cloud-offline" size={16} color={LabColors.danger} />
            <Text style={styles.errorText}>{connectionError}</Text>
            <Pressable onPress={clearConnectionError}>
              <Ionicons name="close" size={16} color={LabColors.danger} />
            </Pressable>
          </View>
        )}
      </View>

      <Modal
        animationType="fade"
        transparent
        visible={logoutModalVisible}
        onRequestClose={() => setLogoutModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Keluar dari LabSync?</Text>
            <Text style={styles.modalDesc}>
              Anda sedang login sebagai {currentUser.name} ({roleLabel}
              {isStaff ? ` • ${currentUser.identifier}` : ''}).
            </Text>
            <View style={styles.modalActionRow}>
              <Pressable
                onPress={() => setLogoutModalVisible(false)}
                style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Batal</Text>
              </Pressable>
              <Pressable
                onPress={async () => {
                  setLogoutModalVisible(false);
                  await logout();
                }}
                style={styles.confirmLogoutBtn}>
                <Text style={styles.confirmLogoutText}>Keluar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    backgroundColor: LabColors.surface,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: LabColors.border,
    gap: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: LabColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextGroup: {
    flex: 1,
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  brandSubtitle: {
    fontSize: 11,
    color: LabColors.textMuted,
  },
  logoutIconBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: LabColors.dangerBg,
  },
  pressedOpacity: {
    opacity: 0.78,
  },
  userCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: LabColors.background,
    borderWidth: 1,
    borderColor: LabColors.border,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 10,
  },
  rolePill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  rolePillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  userInfoText: {
    flex: 1,
  },
  userName: {
    fontSize: 13,
    fontWeight: '700',
    color: LabColors.textPrimary,
  },
  userMeta: {
    fontSize: 11,
    color: LabColors.textSecondary,
  },
  liveDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: LabColors.successBg,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: LabColors.success,
  },
  liveText: {
    fontSize: 11,
    fontWeight: '700',
    color: LabColors.success,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: LabColors.dangerBg,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  errorText: {
    flex: 1,
    fontSize: 12,
    color: LabColors.danger,
    fontWeight: '600',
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
  confirmLogoutText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
