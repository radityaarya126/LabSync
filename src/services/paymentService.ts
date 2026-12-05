import { PaymentStatus } from '@/types/labsync';

const PAYMENT_TIMEOUT_MS = 20000;

function getPaymentBaseUrl(): string | null {
  const raw = process.env.EXPO_PUBLIC_PAYMENT_API_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, '');
}

export interface CreateTransactionResponse {
  ok: boolean;
  message?: string;
  orderId?: string;
  snapToken?: string;
  redirectUrl?: string;
}

export interface VerifyPaymentResponse {
  ok: boolean;
  message?: string;
  orderId?: string;
  paymentStatus?: PaymentStatus;
  midtransStatus?: string;
  paymentType?: string;
  qrisImageUrl?: string;
}

export async function createMidtransTransaction(payload: {
  fineId: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  amount: number;
  courseName: string;
  className: string;
}): Promise<CreateTransactionResponse> {
  const baseUrl = getPaymentBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      message:
        'EXPO_PUBLIC_PAYMENT_API_URL belum dikonfigurasi pada file .env.',
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), PAYMENT_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl}/api/midtrans/create-transaction`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = (await response.json()) as CreateTransactionResponse;
    if (!response.ok || !data.ok) {
      return {
        ok: false,
        message:
          data.message || `Gagal membuat transaksi (HTTP ${response.status}).`,
      };
    }

    return data;
  } catch (error) {
    const isAbort = error instanceof Error && error.name === 'AbortError';
    return {
      ok: false,
      message: isAbort
        ? 'Koneksi ke server pembayaran timeout.'
        : 'Tidak dapat menghubungi backend pembayaran Midtrans. Pastikan server backend berjalan.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function verifyMidtransTransaction(
  orderId: string
): Promise<VerifyPaymentResponse> {
  const baseUrl = getPaymentBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      message: 'EXPO_PUBLIC_PAYMENT_API_URL belum dikonfigurasi.',
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), PAYMENT_TIMEOUT_MS);

  try {
    const response = await fetch(
      `${baseUrl}/api/midtrans/status/${encodeURIComponent(orderId)}`,
      { signal: controller.signal }
    );
    const data = (await response.json()) as VerifyPaymentResponse;
    if (!response.ok || !data.ok) {
      return {
        ok: false,
        message:
          data.message || 'Status transaksi belum terkonfirmasi di Midtrans.',
      };
    }
    return data;
  } catch (error) {
    const detail =
      error instanceof Error && error.name === 'AbortError'
        ? 'Timeout saat menghubungi server.'
        : error instanceof Error
        ? error.message
        : 'Koneksi gagal.';
    return {
      ok: false,
      message: `Gagal memverifikasi status pembayaran ke server (${detail}).`,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
