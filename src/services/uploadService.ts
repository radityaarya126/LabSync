import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { LeaveAttachment } from '@/types/labsync';

function getBackendBaseUrl(): string | null {
  const raw = process.env.EXPO_PUBLIC_PAYMENT_API_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, '');
}

async function readUriAsBase64(uri: string): Promise<string> {
  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Gagal membaca file di browser.'));
        }
      };
      reader.onerror = () => reject(new Error('Gagal membaca file.'));
      reader.readAsDataURL(blob);
    });
  }

  const file = new File(uri);
  return await file.base64();
}

export async function uploadLeaveAttachment(params: {
  uri: string;
  filename: string;
  mimeType: string;
  kind: 'image' | 'file';
  base64?: string | null;
}): Promise<{ ok: true; attachment: LeaveAttachment } | { ok: false; message: string }> {
  const baseUrl = getBackendBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      message: 'URL backend belum dikonfigurasi pada .env untuk mengunggah lampiran.',
    };
  }

  try {
    const base64Data = params.base64 || (await readUriAsBase64(params.uri));

    const response = await fetch(`${baseUrl}/api/uploads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: params.filename,
        mimeType: params.mimeType,
        base64Data,
      }),
    });

    const data = (await response.json()) as {
      ok?: boolean;
      urlPath?: string;
      filename?: string;
      mimeType?: string;
      message?: string;
    };

    if (!response.ok || !data.ok || !data.urlPath) {
      return {
        ok: false,
        message: data.message || 'Gagal mengunggah lampiran ke server.',
      };
    }

    return {
      ok: true,
      attachment: {
        url: `${baseUrl}${data.urlPath}`,
        name: data.filename || params.filename,
        mimeType: data.mimeType || params.mimeType,
        kind: params.kind,
      },
    };
  } catch {
    return {
      ok: false,
      message: 'Tidak dapat menghubungi backend untuk mengunggah lampiran.',
    };
  }
}
