import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export type PushRegistrationResult =
  | { ok: true; token: string }
  | {
      ok: false;
      reason: 'permission_denied' | 'not_physical_device' | 'unavailable';
      message: string;
    };

/**
 * Meminta izin notifikasi dan mengambil Expo Push Token perangkat.
 */
export async function registerForPushNotificationsAsync(): Promise<PushRegistrationResult> {
  if (Platform.OS === 'web') {
    return {
      ok: false,
      reason: 'not_physical_device',
      message: 'Push notification native tidak tersedia di browser web.',
    };
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('labsync-default', {
      name: 'Notifikasi LabSync',
      importance: 5, // AndroidImportance.MAX
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#1D4ED8',
    });
  }

  if (!Device.isDevice) {
    return {
      ok: false,
      reason: 'not_physical_device',
      message:
        'Push notification memerlukan perangkat fisik (emulator/simulator tidak mendukung push token).',
    };
  }

  try {
    const { status: existingStatus } =
      await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return {
        ok: false,
        reason: 'permission_denied',
        message:
          'Izin notifikasi ditolak. Aktifkan notifikasi di pengaturan agar Anda mendapat kabar pembukaan sesi & izin.',
      };
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    const tokenResponse = projectId
      ? await Notifications.getExpoPushTokenAsync({ projectId })
      : await Notifications.getExpoPushTokenAsync();

    return { ok: true, token: tokenResponse.data };
  } catch {
    return {
      ok: false,
      reason: 'unavailable',
      message:
        'Token notifikasi belum dapat diperoleh. Periksa koneksi internet atau konfigurasi EAS projectId.',
    };
  }
}

/**
 * Mengirim push notification melalui Expo Push API ke daftar token tujuan.
 */
export async function sendExpoPushNotifications(
  tokens: string[],
  title: string,
  body: string,
  data?: Record<string, string>
): Promise<{ ok: boolean; error?: string }> {
  const validTokens = Array.from(
    new Set(tokens.map((t) => t.trim()).filter((t) => t.length > 0))
  );

  if (validTokens.length === 0) {
    return { ok: true };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const messages = validTokens.map((to) => ({
      to,
      sound: 'default',
      title,
      body,
      data: data ?? {},
    }));

    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `Push server merespons dengan status ${response.status}.`,
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Gagal mengirim push notification ke server notifikasi.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Menampilkan notifikasi lokal langsung pada perangkat (bekerja gratis di Expo Go iOS/Android).
 */
export async function triggerLocalNotification(
  title: string,
  body: string,
  data?: Record<string, string>
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        data: data ?? {},
      },
      trigger: null,
    });
  } catch {
    // Abaikan jika perangkat tidak mendukung local notification
  }
}
