import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LabColors } from '@/constants/labsyncTheme';
import { LabLocation } from '@/types/labsync';

interface LabMapViewProps {
  labs: LabLocation[];
  selectedLabId: string | null;
  onSelectLab: (labId: string) => void;
  userCoords: { latitude: number; longitude: number } | null;
}

export function LabMapView({
  labs,
  selectedLabId,
  onSelectLab,
  userCoords,
}: LabMapViewProps) {
  return (
    <View style={styles.webContainer}>
      <View style={styles.webHeader}>
        <Ionicons name="map-outline" size={20} color={LabColors.primary} />
        <Text style={styles.webTitle}>
          Pratinjau Peta Laboratorium (Mode Web)
        </Text>
      </View>
      <Text style={styles.webSubtitle}>
        {userCoords
          ? `Posisi Anda: ${userCoords.latitude.toFixed(5)}, ${userCoords.longitude.toFixed(5)}`
          : 'Peta interaktif penuh tersedia di Android / iOS melalui react-native-maps.'}
      </Text>
      <View style={styles.markerGrid}>
        {labs.map((lab) => {
          const selected = lab.id === selectedLabId;
          return (
            <Pressable
              key={lab.id}
              onPress={() => onSelectLab(lab.id)}
              style={[styles.markerChip, selected && styles.markerChipActive]}>
              <Ionicons
                name="location"
                size={15}
                color={selected ? '#FFFFFF' : LabColors.assistantAccent}
              />
              <Text
                style={[
                  styles.markerText,
                  selected && styles.markerTextActive,
                ]}>
                {lab.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  webContainer: {
    backgroundColor: LabColors.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: LabColors.border,
    gap: 10,
  },
  webHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  webTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: LabColors.textPrimary,
  },
  webSubtitle: {
    fontSize: 12,
    color: LabColors.textSecondary,
  },
  markerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  markerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: LabColors.border,
    backgroundColor: LabColors.background,
  },
  markerChipActive: {
    backgroundColor: LabColors.primary,
    borderColor: LabColors.primary,
  },
  markerText: {
    fontSize: 12,
    fontWeight: '700',
    color: LabColors.textPrimary,
  },
  markerTextActive: {
    color: '#FFFFFF',
  },
});
