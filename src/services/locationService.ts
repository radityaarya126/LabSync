import * as Location from 'expo-location';

export type LocationResult =
  | {
      ok: true;
      latitude: number;
      longitude: number;
    }
  | {
      ok: false;
      reason: 'permission_denied' | 'services_disabled' | 'unavailable';
      message: string;
    };

/**
 * Menghitung jarak antara dua koordinat GPS dalam meter menggunakan rumus Haversine.
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusMeters = 6371000;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusMeters * c);
}

/**
 * Memeriksa izin lokasi, status layanan GPS perangkat, dan mengambil koordinat terkini.
 */
export async function getDeviceLocation(): Promise<LocationResult> {
  try {
    const servicesEnabled = await Location.hasServicesEnabledAsync();
    if (!servicesEnabled) {
      return {
        ok: false,
        reason: 'services_disabled',
        message:
          'Layanan lokasi (GPS) perangkat tidak aktif. Aktifkan GPS terlebih dahulu.',
      };
    }

    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return {
        ok: false,
        reason: 'permission_denied',
        message:
          'Izin akses lokasi ditolak. Aktifkan izin lokasi pada pengaturan aplikasi untuk melakukan presensi.',
      };
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    return {
      ok: true,
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    };
  } catch {
    return {
      ok: false,
      reason: 'unavailable',
      message:
        'Lokasi perangkat belum tersedia saat ini. Pastikan sinyal GPS memadai lalu coba lagi.',
    };
  }
}
