import React from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker, PROVIDER_DEFAULT } from 'react-native-maps';

import { LabColors } from '@/constants/labsyncTheme';
import { LabLocation } from '@/types/labsync';

interface LabMapViewProps {
  labs: LabLocation[];
  selectedLabId: string | null;
  onSelectLab: (labId: string) => void;
  userCoords: { latitude: number; longitude: number } | null;
}

const DEFAULT_REGION = {
  latitude: -7.9525,
  longitude: 112.6139,
  latitudeDelta: 0.006,
  longitudeDelta: 0.006,
};

export function LabMapView({
  labs,
  selectedLabId,
  onSelectLab,
  userCoords,
}: LabMapViewProps) {
  const selectedLab = labs.find((l) => l.id === selectedLabId) ?? labs[0];

  const initialRegion = selectedLab
    ? {
        latitude: selectedLab.latitude,
        longitude: selectedLab.longitude,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      }
    : userCoords
    ? {
        latitude: userCoords.latitude,
        longitude: userCoords.longitude,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      }
    : DEFAULT_REGION;

  return (
    <View style={styles.mapContainer}>
      <MapView
        style={styles.map}
        provider={PROVIDER_DEFAULT}
        initialRegion={initialRegion}
        showsUserLocation={Boolean(userCoords)}
        showsMyLocationButton>
        {labs.map((lab) => {
          const isSelected = lab.id === selectedLabId;
          return (
            <React.Fragment key={lab.id}>
              <Marker
                coordinate={{
                  latitude: lab.latitude,
                  longitude: lab.longitude,
                }}
                title={lab.name}
                description={`${lab.building} • Radius ${lab.radiusMeters} m`}
                pinColor={isSelected ? LabColors.primary : LabColors.assistantAccent}
                onPress={() => onSelectLab(lab.id)}
              />
              <Circle
                center={{
                  latitude: lab.latitude,
                  longitude: lab.longitude,
                }}
                radius={lab.radiusMeters}
                strokeWidth={isSelected ? 2 : 1}
                strokeColor={
                  isSelected
                    ? 'rgba(29, 78, 216, 0.85)'
                    : 'rgba(15, 118, 110, 0.6)'
                }
                fillColor={
                  isSelected
                    ? 'rgba(29, 78, 216, 0.16)'
                    : 'rgba(15, 118, 110, 0.1)'
                }
              />
            </React.Fragment>
          );
        })}

        {userCoords && (
          <Marker
            coordinate={userCoords}
            title="Lokasi Saya"
            description="Posisi perangkat saat ini"
            pinColor="#E11D48"
          />
        )}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  mapContainer: {
    height: 270,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: LabColors.border,
  },
  map: {
    flex: 1,
  },
});
