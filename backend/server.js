require('dotenv').config();
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const admin = require('firebase-admin');

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));

const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
app.use('/uploads', express.static(UPLOADS_DIR));

const PORT = Number(process.env.PORT || 4000);
const MIDTRANS_SERVER_KEY = process.env.MIDTRANS_SERVER_KEY || '';
const MIDTRANS_SNAP_URL =
  'https://app.sandbox.midtrans.com/snap/v1/transactions';
const MIDTRANS_STATUS_BASE = 'https://api.sandbox.midtrans.com/v2';

// Inisialisasi Firebase Admin SDK untuk verifikasi webhook & update Firestore dari server
let db = null;
const saPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH
  ? path.resolve(__dirname, process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
  : null;

if (saPath && fs.existsSync(saPath)) {
  const serviceAccount = require(saPath);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
  db = admin.firestore();
  console.log('[LabSync Backend] Firebase Admin terhubung.');
} else {
  console.warn(
    '[LabSync Backend] Peringatan: serviceAccountKey.json belum ditemukan. Update Firestore dari webhook tidak aktif sampai kredensial Admin SDK dipasang.'
  );
}

function getMidtransAuthHeader() {
  if (!MIDTRANS_SERVER_KEY || MIDTRANS_SERVER_KEY.includes('your_sandbox')) {
    throw new Error('MIDTRANS_SERVER_KEY belum dikonfigurasi di backend/.env');
  }
  const encoded = Buffer.from(`${MIDTRANS_SERVER_KEY}:`).toString('base64');
  return `Basic ${encoded}`;
}

function mapMidtransStatus(transactionStatus, fraudStatus) {
  if (
    transactionStatus === 'settlement' ||
    (transactionStatus === 'capture' && fraudStatus !== 'challenge')
  ) {
    return { paymentStatus: 'success', fineStatus: 'paid' };
  }
  if (transactionStatus === 'pending' || transactionStatus === 'capture') {
    return { paymentStatus: 'pending', fineStatus: 'pending' };
  }
  return { paymentStatus: 'failed', fineStatus: 'failed' };
}

async function sendExpoPush(token, title, body, data) {
  if (!token) return;
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([{ to: token, sound: 'default', title, body, data }]),
    });
  } catch (err) {
    console.warn('[LabSync Backend] Gagal kirim push notification:', err.message);
  }
}

async function applyVerifiedPaymentStatus({
  orderId,
  transactionStatus,
  fraudStatus,
  paymentType,
}) {
  const { paymentStatus, fineStatus } = mapMidtransStatus(
    transactionStatus,
    fraudStatus
  );

  if (!db) {
    return { paymentStatus, fineStatus };
  }

  const txRef = db.collection('transactions').doc(orderId);
  const txSnap = await txRef.get();
  if (!txSnap.exists) {
    return { paymentStatus, fineStatus };
  }

  const txData = txSnap.data();
  const previousStatus = txData.status;

  await txRef.update({
    status: paymentStatus,
    midtransStatus: transactionStatus,
    paymentType: paymentType || txData.paymentType || 'midtrans',
    updatedAt: Date.now(),
  });

  if (txData.fineId) {
    await db
      .collection('fines')
      .doc(txData.fineId)
      .update({
        status: fineStatus,
        latestOrderId: orderId,
        updatedAt: Date.now(),
        ...(fineStatus === 'paid' ? { paidAt: Date.now() } : {}),
      });
  }

  if (previousStatus !== paymentStatus && txData.studentUid) {
    const userSnap = await db.collection('users').doc(txData.studentUid).get();
    const pushToken = userSnap.exists ? userSnap.data().expoPushToken : null;

    if (paymentStatus === 'success') {
      await sendExpoPush(
        pushToken,
        'Pembayaran Denda Berhasil',
        `Tagihan denda ${txData.courseName || 'praktikum'} sebesar Rp ${Number(
          txData.amount || 0
        ).toLocaleString('id-ID')} telah lunas.`,
        { type: 'payment_success', orderId, fineId: txData.fineId || '' }
      );
    } else if (paymentStatus === 'failed') {
      await sendExpoPush(
        pushToken,
        'Pembayaran Denda Gagal',
        `Pembayaran denda ${txData.courseName || 'praktikum'} gagal atau kedaluwarsa. Silakan ulangi transaksi.`,
        { type: 'payment_failed', orderId, fineId: txData.fineId || '' }
      );
    }
  }

  return { paymentStatus, fineStatus };
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'LabSync Midtrans Backend', firebaseAdmin: Boolean(db) });
});

app.post('/api/uploads', (req, res) => {
  try {
    const { filename, mimeType, base64Data } = req.body || {};
    if (!filename || !base64Data) {
      return res.status(400).json({
        ok: false,
        message: 'Nama file dan data base64 wajib dikirim.',
      });
    }

    const cleanedBase64 = String(base64Data).replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanedBase64, 'base64');
    const safeName = String(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
    const storedName = `${Date.now()}_${safeName}`;
    const fullPath = path.join(UPLOADS_DIR, storedName);

    fs.writeFileSync(fullPath, buffer);
    return res.json({
      ok: true,
      urlPath: `/uploads/${storedName}`,
      filename: safeName,
      mimeType: mimeType || 'application/octet-stream',
    });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      message: error.message || 'Gagal menyimpan lampiran.',
    });
  }
});

app.post('/api/ai/classify', (req, res) => {
  const rawText = String(req.body?.text || req.body?.reason || '').toLowerCase();
  if (!rawText.trim()) {
    return res.status(400).json({ message: 'Teks alasan izin kosong.' });
  }

  let category = 'Keperluan Pribadi / Lainnya';
  let confidence = 0.76;

  if (/(sakit|demam|flu|batuk|rumah sakit|dokter|rawat|pusing|mual|cedera)/.test(rawText)) {
    category = 'Kesehatan / Sakit';
    confidence = 0.93;
  } else if (/(lomba|kompetisi|seminar|kegiatan kampus|organisasi|himpunan|ukt|akademik|sidang|bimbingan)/.test(rawText)) {
    category = 'Kegiatan Akademik / Kampus';
    confidence = 0.89;
  } else if (/(keluarga|meninggal|duka|nikah|orang tua|acara keluarga|pulang kampung|mudik)/.test(rawText)) {
    category = 'Urusan Keluarga / Mendesak';
    confidence = 0.87;
  } else if (/(ban bocor|macet|hujan|banjir|transportasi|kendaraan|motor|mogok|kereta)/.test(rawText)) {
    category = 'Kendala Transportasi / Cuaca';
    confidence = 0.85;
  }

  return res.json({ category, confidence });
});

app.post('/api/midtrans/create-transaction', async (req, res) => {
  try {
    const {
      fineId,
      studentUid,
      studentName,
      studentEmail,
      amount,
      courseName,
      className,
    } = req.body || {};

    if (!fineId || !studentUid || !amount || Number(amount) <= 0) {
      return res.status(400).json({
        ok: false,
        message: 'Data tagihan tidak lengkap atau nominal tidak valid.',
      });
    }

    const grossAmount = Math.round(Number(amount));
    const orderId = `LABSYNC-${fineId.slice(0, 14)}-${Date.now()}`;

    const midtransPayload = {
      transaction_details: {
        order_id: orderId,
        gross_amount: grossAmount,
      },
      item_details: [
        {
          id: fineId,
          price: grossAmount,
          quantity: 1,
          name: `Denda Keterlambatan ${courseName || 'Praktikum'} (${className || ''})`.slice(
            0,
            50
          ),
        },
      ],
      customer_details: {
        first_name: studentName || 'Praktikan LabSync',
        email: studentEmail || 'praktikan@labsync.local',
      },
    };

    const snapResponse = await fetch(MIDTRANS_SNAP_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: getMidtransAuthHeader(),
      },
      body: JSON.stringify(midtransPayload),
    });

    const snapData = await snapResponse.json();
    if (!snapResponse.ok || !snapData.redirect_url) {
      return res.status(502).json({
        ok: false,
        message:
          snapData.error_messages?.join(', ') ||
          'Gagal membuat transaksi di Midtrans Sandbox.',
      });
    }

    if (db) {
      const now = Date.now();
      await db.collection('transactions').doc(orderId).set({
        orderId,
        fineId,
        studentUid,
        studentName: studentName || '',
        courseName: courseName || '',
        className: className || '',
        amount: grossAmount,
        status: 'pending',
        snapToken: snapData.token,
        redirectUrl: snapData.redirect_url,
        createdAt: now,
        updatedAt: now,
      });

      await db.collection('fines').doc(fineId).update({
        status: 'pending',
        latestOrderId: orderId,
        updatedAt: now,
      });
    }

    return res.json({
      ok: true,
      orderId,
      snapToken: snapData.token,
      redirectUrl: snapData.redirect_url,
    });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      message: error.message || 'Kesalahan server saat membuat transaksi.',
    });
  }
});

app.post('/api/midtrans/webhook', async (req, res) => {
  try {
    const {
      order_id: orderId,
      status_code: statusCode,
      gross_amount: grossAmount,
      signature_key: signatureKey,
      transaction_status: transactionStatus,
      fraud_status: fraudStatus,
      payment_type: paymentType,
    } = req.body || {};

    if (!orderId || !statusCode || !grossAmount || !signatureKey) {
      return res.status(400).json({ ok: false, message: 'Payload webhook tidak valid.' });
    }

    const expectedSignature = crypto
      .createHash('sha512')
      .update(`${orderId}${statusCode}${grossAmount}${MIDTRANS_SERVER_KEY}`)
      .digest('hex');

    if (signatureKey !== expectedSignature) {
      return res.status(403).json({ ok: false, message: 'Signature webhook tidak valid.' });
    }

    const result = await applyVerifiedPaymentStatus({
      orderId,
      transactionStatus,
      fraudStatus,
      paymentType,
    });

    return res.json({ ok: true, orderId, ...result });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      message: error.message || 'Gagal memproses webhook Midtrans.',
    });
  }
});

app.get('/api/midtrans/status/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;
    const response = await fetch(`${MIDTRANS_STATUS_BASE}/${orderId}/status`, {
      headers: {
        Accept: 'application/json',
        Authorization: getMidtransAuthHeader(),
      },
    });

    const data = await response.json();
    if (!response.ok || data.status_code === '404') {
      return res.status(404).json({
        ok: false,
        message: data.status_message || 'Transaksi belum ditemukan di Midtrans.',
      });
    }

    const result = await applyVerifiedPaymentStatus({
      orderId,
      transactionStatus: data.transaction_status,
      fraudStatus: data.fraud_status,
      paymentType: data.payment_type,
    });

    const qrisImageUrl =
      data.payment_type === 'qris' && data.transaction_id
        ? `https://api.sandbox.midtrans.com/v2/qris/${data.transaction_id}/qr-code`
        : undefined;

    return res.json({
      ok: true,
      orderId,
      midtransStatus: data.transaction_status,
      paymentType: data.payment_type,
      qrisImageUrl,
      ...result,
    });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      message: error.message || 'Gagal memverifikasi status pembayaran.',
    });
  }
});

app.listen(PORT, () => {
  console.log(`[LabSync Backend] Berjalan di http://localhost:${PORT}`);
});
