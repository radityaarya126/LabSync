import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export type BulkTemplateKind = 'labs' | 'students' | 'aspraks';

const TEMPLATE_CONTENT: Record<
  BulkTemplateKind,
  { filename: string; content: string }
> = {
  labs: {
    filename: 'template_bulk_laboratorium.csv',
    content: [
      'name,building,latitude,longitude,radiusMeters,gracePeriodMinutes,fineAmount',
      'Lab PPK A1 (R.301),Gedung Fasilkom Lt.3,-7.952500,112.613900,50,15,10000',
      'Lab PPK A2 (R.302),Gedung Fasilkom Lt.3,-7.952600,112.614100,50,15,10000',
    ].join('\n'),
  },
  students: {
    filename: 'template_bulk_praktikan.csv',
    content: [
      'nim,name,email',
      '235150201111001,Budi Santoso,budi@student.ub.ac.id',
      '235150201111002,Siti Rahmawati,siti@student.ub.ac.id',
    ].join('\n'),
  },
  aspraks: {
    filename: 'template_bulk_asprak.csv',
    content: [
      'kodeAsprak,name,email',
      'ASP-01,Raditya Pratama,raditya@ub.ac.id',
      'ASP-02,Nadia Kusuma,nadia@ub.ac.id',
    ].join('\n'),
  },
};

export function getCsvTemplateSample(kind: BulkTemplateKind): string {
  return TEMPLATE_CONTENT[kind].content;
}

export async function downloadCsvTemplate(
  kind: BulkTemplateKind
): Promise<{ ok: boolean; message: string }> {
  const { filename, content } = TEMPLATE_CONTENT[kind];

  try {
    if (Platform.OS === 'web') {
      const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
      return {
        ok: true,
        message: `Template ${filename} berhasil diunduh.`,
      };
    }

    const file = new File(Paths.cache, filename);
    if (file.exists) {
      file.delete();
    }
    file.create();
    file.write(content);

    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'text/csv',
        dialogTitle: `Simpan ${filename}`,
      });
    }

    return {
      ok: true,
      message: `Template ${filename} siap disimpan.`,
    };
  } catch {
    return {
      ok: false,
      message: 'Gagal mengunduh file template CSV.',
    };
  }
}

export interface BulkLabDraftRow {
  rowId: string;
  accepted: boolean;
  name: string;
  building: string;
  latitude: string;
  longitude: string;
  radiusMeters: string;
  gracePeriodMinutes: string;
  fineAmount: string;
}

export interface BulkMemberDraftRow {
  rowId: string;
  accepted: boolean;
  identifier: string; // NIM atau Kode Asprak
  name: string;
  email: string;
}

function splitCsvLine(line: string): string[] {
  return line.split(',').map((cell) => cell.trim());
}

export function parseBulkLabCsv(rawText: string): BulkLabDraftRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const dataLines =
    lines[0]?.toLowerCase().startsWith('name,') ? lines.slice(1) : lines;

  return dataLines.map((line, index) => {
    const cols = splitCsvLine(line);
    return {
      rowId: `lab-row-${Date.now()}-${index}`,
      accepted: true,
      name: cols[0] ?? '',
      building: cols[1] ?? '',
      latitude: cols[2] ?? '',
      longitude: cols[3] ?? '',
      radiusMeters: cols[4] ?? '50',
      gracePeriodMinutes: cols[5] ?? '15',
      fineAmount: cols[6] ?? '10000',
    };
  });
}

export function parseBulkMemberCsv(rawText: string): BulkMemberDraftRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const firstLower = lines[0]?.toLowerCase() ?? '';
  const dataLines =
    firstLower.startsWith('nim,') || firstLower.startsWith('kodeasprak,')
      ? lines.slice(1)
      : lines;

  return dataLines.map((line, index) => {
    const cols = splitCsvLine(line);
    return {
      rowId: `member-row-${Date.now()}-${index}`,
      accepted: true,
      identifier: (cols[0] ?? '').toUpperCase(),
      name: cols[1] ?? '',
      email: cols[2] ?? '',
    };
  });
}
