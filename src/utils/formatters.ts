import type {
  AnalyticsWorkspace,
  NumericDistributionStats,
  SegmentedCustomer,
  SegmentLabel,
} from '../types/analytics.ts';

export const SEGMENT_ORDER: SegmentLabel[] = [
  'Pelanggan Terbaik',
  'Pelanggan Setia',
  'Pelanggan Baru / Potensial',
  'Pelanggan Tidak Aktif',
];

export function formatCurrency(value: number): string {
  if (!Number.isFinite(value)) return '£0.00';
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPercentage(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0%';
  return `${value.toFixed(decimals)}%`;
}

export function formatDateShort(isoOrStr: string | null): string {
  if (!isoOrStr) return '-';
  const d = new Date(isoOrStr);
  if (Number.isNaN(d.getTime())) return isoOrStr;
  return d.toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getSegmentBadgeStyle(label: SegmentLabel): {
  text: string;
  bg: string;
  border: string;
  cardGradient: string;
  topBar: string;
  statBg: string;
  accentHex: string;
  shortLabel: string;
} {
  switch (label) {
    case 'Pelanggan Terbaik':
      return {
        text: 'text-teal-700',
        bg: 'bg-teal-50/90',
        border: 'border-teal-200/90',
        cardGradient: 'bg-gradient-to-br from-white via-white to-teal-50/70',
        topBar: 'bg-gradient-to-r from-[#0D9488] to-[#14B8A6]',
        statBg: 'bg-teal-50/65 border-teal-100/90',
        accentHex: '#0D9488',
        shortLabel: 'Pelanggan Terbaik',
      };
    case 'Pelanggan Setia':
      return {
        text: 'text-blue-700',
        bg: 'bg-blue-50/90',
        border: 'border-blue-200/90',
        cardGradient: 'bg-gradient-to-br from-white via-white to-blue-50/70',
        topBar: 'bg-gradient-to-r from-[#2563EB] to-[#3B82F6]',
        statBg: 'bg-blue-50/65 border-blue-100/90',
        accentHex: '#2563EB',
        shortLabel: 'Pelanggan Setia',
      };
    case 'Pelanggan Baru / Potensial':
      return {
        text: 'text-amber-700',
        bg: 'bg-amber-50/90',
        border: 'border-amber-200/90',
        cardGradient: 'bg-gradient-to-br from-white via-white to-amber-50/70',
        topBar: 'bg-gradient-to-r from-[#D97706] to-[#F59E0B]',
        statBg: 'bg-amber-50/65 border-amber-100/90',
        accentHex: '#D97706',
        shortLabel: 'Baru / Potensial',
      };
    case 'Pelanggan Tidak Aktif':
      return {
        text: 'text-slate-700',
        bg: 'bg-slate-100/90',
        border: 'border-slate-200/95',
        cardGradient: 'bg-gradient-to-br from-white via-white to-slate-100/80',
        topBar: 'bg-gradient-to-r from-[#64748B] to-[#94A3B8]',
        statBg: 'bg-slate-100/70 border-slate-200/80',
        accentHex: '#64748B',
        shortLabel: 'Tidak Aktif',
      };
  }
}

export function quantileSorted(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (base + 1 < sorted.length) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeDistributionStats(values: number[]): NumericDistributionStats {
  if (values.length === 0) {
    return { min: 0, q1: 0, median: 0, mean: 0, q3: 0, max: 0, stdDev: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  let sum = 0;
  for (let i = 0; i < sorted.length; i++) {
    sum += sorted[i];
  }
  const mean = sum / sorted.length;
  let sqDiffSum = 0;
  for (let i = 0; i < sorted.length; i++) {
    const diff = sorted[i] - mean;
    sqDiffSum += diff * diff;
  }
  const stdDev = Math.sqrt(sqDiffSum / sorted.length);
  return {
    min: sorted[0],
    q1: quantileSorted(sorted, 0.25),
    median: quantileSorted(sorted, 0.5),
    mean,
    q3: quantileSorted(sorted, 0.75),
    max: sorted[sorted.length - 1],
    stdDev,
  };
}

export function exportSegmentedCustomersToCsv(
  rows: SegmentedCustomer[],
  filename = 'hasil_segmentasi.csv'
): void {
  const headers = [
    'CustomerID',
    'Country',
    'Recency',
    'Frequency',
    'Monetary',
    'Cluster',
    'Segment',
    'PCA1',
    'PCA2',
  ];

  const escapeCell = (val: string | number): string => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.join(','),
    ...rows.map((r) =>
      [
        r.customerId,
        r.country,
        r.recency,
        r.frequency,
        r.monetary.toFixed(2),
        r.cluster,
        r.segmentLabel,
        r.pca1.toFixed(4),
        r.pca2.toFixed(4),
      ]
        .map(escapeCell)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportSummaryReport(workspace: AnalyticsWorkspace): void {
  const { inspection, preprocessing, mlMetadata } = workspace;
  const ev = mlMetadata.evaluation;

  const lines: string[] = [
    '====================================================================',
    'LAPORAN RINGKASAN SEGMENTASI PELANGGAN — CUSTOMERINSIGHT',
    'Acuan Metodologi: SegmentasiPelanggan_RFM_Clustering.ipynb',
    '====================================================================',
    `Sumber Dataset       : ${inspection.fileName}`,
    `Tanggal Snapshot RFM : ${formatDateShort(preprocessing.snapshotDateIso)}`,
    `Waktu Pemrosesan     : ${preprocessing.processingTimeMs} ms`,
    `Engine Eksekusi      : ${mlMetadata.engineDescription}`,
    '',
    '1. RINGKASAN DATA PREPROCESSING',
    `   - Baris Mentah                     : ${formatNumber(preprocessing.rawRowCount)}`,
    `   - Dihapus CustomerID Kosong        : -${formatNumber(preprocessing.removedMissingCustomer)}`,
    `   - Dihapus Data Duplikat            : -${formatNumber(preprocessing.removedDuplicates)}`,
    `   - Dihapus Pembatalan (Invoice C)   : -${formatNumber(preprocessing.removedCancellations)}`,
    `   - Dihapus Quantity <= 0            : -${formatNumber(preprocessing.removedNonPositiveQuantity)}`,
    `   - Dihapus UnitPrice <= 0           : -${formatNumber(preprocessing.removedNonPositivePrice)}`,
    `   - Dihapus Kode Non-Produk          : -${formatNumber(preprocessing.removedNonProductCodes)}`,
    `   - Transaksi Bersih Akhir           : ${formatNumber(preprocessing.finalCleanTransactions)}`,
    `   - Total Pelanggan Unik (RFM)       : ${formatNumber(preprocessing.uniqueCustomers)}`,
    `   - Total Pendapatan (GBP)           : ${formatCurrency(preprocessing.totalRevenue)}`,
    '',
    '2. EVALUASI MODEL K-MEANS (k=4, init=k-means++, n_init=10, random_state=42)',
    `   - Silhouette Score                 : ${ev.silhouetteScore.toFixed(4)} (Target >= ${ev.targets.silhouetteMin})`,
    `   - Davies-Bouldin Index             : ${ev.daviesBouldinIndex.toFixed(4)} (Target <= ${ev.targets.daviesBouldinMax})`,
    `   - Stabilitas ARI                   : ${ev.stabilityAri.toFixed(4)} (Target >= ${ev.targets.ariMin})`,
    `   - Cluster Terkecil (%)             : ${ev.smallestClusterPct.toFixed(2)}% (Target >= ${ev.targets.smallestClusterMinPct}%)`,
    '',
    '3. PROFIL KEEMPAT SEGMEN PELANGGAN',
    ...mlMetadata.clusterProfiles.flatMap((p) => [
      `   [${p.segmentLabel}] (Cluster ${p.clusterId})`,
      `     - Jumlah Pelanggan  : ${formatNumber(p.customerCount)} (${p.percentage.toFixed(2)}%)`,
      `     - Kontribusi Revenue: ${formatCurrency(p.totalRevenue)} (${p.revenueShare.toFixed(2)}%)`,
      `     - Avg / Med Recency : ${p.meanRecency.toFixed(1)} / ${p.medianRecency.toFixed(1)} hari`,
      `     - Avg / Med Freq    : ${p.meanFrequency.toFixed(2)} / ${p.medianFrequency.toFixed(1)} invoice`,
      `     - Avg / Med Monetary: ${formatCurrency(p.meanMonetary)} / ${formatCurrency(p.medianMonetary)}`,
      '',
    ]),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'laporan_ringkasan_segmentasi.txt');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
