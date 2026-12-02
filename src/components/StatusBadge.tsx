import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { LabColors } from '@/constants/labsyncTheme';
import { SessionStatus } from '@/types/labsync';

interface StatusBadgeProps {
  status: SessionStatus;
}

const STATUS_CONFIG: Record<
  SessionStatus,
  {
    label: string;
    bg: string;
    color: string;
    icon: keyof typeof Ionicons.glyphMap;
  }
> = {
  belum_dibuka: {
    label: 'Belum Dibuka',
    bg: LabColors.warningBg,
    color: LabColors.warning,
    icon: 'time-outline',
  },
  dibuka: {
    label: 'Dibuka',
    bg: LabColors.successBg,
    color: LabColors.success,
    icon: 'radio-button-on',
  },
  ditutup: {
    label: 'Ditutup',
    bg: LabColors.neutralBg,
    color: LabColors.neutral,
    icon: 'lock-closed-outline',
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];

  return (
    <View style={[styles.badge, { backgroundColor: config.bg }]}>
      <Ionicons name={config.icon} size={13} color={config.color} />
      <Text style={[styles.label, { color: config.color }]}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
  },
});
