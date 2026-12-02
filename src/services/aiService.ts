import { AIClassification } from '@/types/labsync';

const AI_TIMEOUT_MS = 10000;

interface RawAIResponse {
  category?: string;
  label?: string;
  prediction?: string;
  class?: string;
  klasifikasi?: string;
  confidence?: number;
  score?: number;
  probability?: number;
}

/**
 * Mengirim alasan izin ke API model AI yang disediakan pengajar.
 * Hasil klasifikasi hanya bersifat informasi pendukung dan tidak pernah
 * menentukan diterima atau ditolaknya pengajuan izin.
 */
export async function classifyLeaveReason(reason: string): Promise<AIClassification> {
  const apiUrl = process.env.EXPO_PUBLIC_AI_API_URL?.trim();
  const apiKey = process.env.EXPO_PUBLIC_AI_API_KEY?.trim();

  if (!apiUrl || apiUrl.includes('example.com')) {
    return {
      category: 'Belum Terklasifikasi',
      status: 'tidak_tersedia',
      errorMessage:
        'Endpoint API AI belum dikonfigurasi. Pengajuan tetap disimpan untuk diperiksa asisten.',
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        text: reason,
        reason,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        category: 'Belum Terklasifikasi',
        status: 'tidak_tersedia',
        errorMessage: `Layanan AI merespons dengan status ${response.status}.`,
      };
    }

    const data = (await response.json()) as RawAIResponse;
    const category =
      data.category ||
      data.label ||
      data.prediction ||
      data.class ||
      data.klasifikasi;

    if (!category || typeof category !== 'string') {
      return {
        category: 'Belum Terklasifikasi',
        status: 'tidak_tersedia',
        errorMessage: 'Format respons layanan AI tidak dikenali.',
      };
    }

    const rawConfidence = data.confidence ?? data.score ?? data.probability;
    const confidence =
      typeof rawConfidence === 'number' && Number.isFinite(rawConfidence)
        ? rawConfidence
        : undefined;

    return {
      category: category.trim(),
      confidence,
      status: 'berhasil',
    };
  } catch (error) {
    const isAbort = error instanceof Error && error.name === 'AbortError';
    return {
      category: 'Belum Terklasifikasi',
      status: 'tidak_tersedia',
      errorMessage: isAbort
        ? 'Waktu tunggu layanan AI habis (timeout). Pengajuan tetap dapat diproses asisten.'
        : 'Tidak dapat menghubungi layanan AI. Periksa koneksi internet Anda.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
