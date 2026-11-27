import {
  computePca2D,
  profileFourClusters,
  runNotebookKMeansSegmentation,
} from '../ml/kmeansEngine.ts';
import type {
  AnalyticsWorkspace,
  CleanTransaction,
  MLMetadata,
  RFMRecord,
  SegmentedCustomer,
  SegmentLabel,
  TopProductSummary,
} from '../types/analytics.ts';
import { computeDistributionStats } from '../utils/formatters.ts';

export interface BackendHealthStatus {
  status: string;
  pythonConfigured: boolean;
  pythonReachable: boolean;
  joblibLoaded: boolean;
  activeEngine: 'python-joblib' | 'python-sklearn' | 'typescript-kmeans';
  snapshotDate?: string | null;
}

const CUSTOM_API_URL_KEY = 'customerinsight_python_api_url';

export function getConfiguredApiBaseUrl(): string {
  const fromStorage =
    typeof window !== 'undefined' ? window.localStorage.getItem(CUSTOM_API_URL_KEY) : null;
  const envUrl = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL;
  return (fromStorage || envUrl || '').trim().replace(/\/+$/, '');
}

export function setConfiguredApiBaseUrl(url: string): void {
  if (typeof window === 'undefined') return;
  const cleaned = url.trim().replace(/\/+$/, '');
  if (cleaned) {
    window.localStorage.setItem(CUSTOM_API_URL_KEY, cleaned);
  } else {
    window.localStorage.removeItem(CUSTOM_API_URL_KEY);
  }
}

export async function fetchBackendHealth(): Promise<BackendHealthStatus> {
  const baseUrl = getConfiguredApiBaseUrl();
  const target = baseUrl ? `${baseUrl}/api/health` : '/api/health';

  try {
    const res = await fetch(target);
    if (!res.ok) throw new Error('Health endpoint unavailable');
    const data = (await res.json()) as Partial<BackendHealthStatus>;
    return {
      status: data.status || 'ok',
      pythonConfigured: Boolean(data.pythonConfigured || baseUrl),
      pythonReachable: Boolean(data.pythonReachable),
      joblibLoaded: Boolean(data.joblibLoaded),
      activeEngine: data.activeEngine || 'typescript-kmeans',
      snapshotDate: data.snapshotDate ?? null,
    };
  } catch {
    return {
      status: 'offline',
      pythonConfigured: Boolean(baseUrl),
      pythonReachable: false,
      joblibLoaded: false,
      activeEngine: 'typescript-kmeans',
    };
  }
}

export async function uploadJoblibToBackend(file: File): Promise<{ message: string }> {
  const baseUrl = getConfiguredApiBaseUrl();
  if (!baseUrl) {
    throw new Error(
      'URL Backend Python FastAPI belum dikonfigurasi. Isi VITE_API_BASE_URL atau masukkan URL FastAPI terlebih dahulu.'
    );
  }
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${baseUrl}/api/model/upload-joblib`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(err.detail || `Gagal mengunggah model joblib (${res.status})`);
  }
  return (await res.json()) as { message: string };
}

export async function fetchBundleDashboardFromBackend(): Promise<AnalyticsWorkspace> {
  const baseUrl = getConfiguredApiBaseUrl();
  if (!baseUrl) {
    throw new Error('URL Backend Python FastAPI belum dikonfigurasi.');
  }

  const res = await fetch(`${baseUrl}/api/bundle/dashboard`);
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { detail?: string };
    throw new Error(err.detail || 'Bundle model joblib atau hasil_segmentasi.csv belum tersedia di backend.');
  }

  const payload = (await res.json()) as {
    bundleMetadata?: {
      snapshotDate?: string;
      clusterToSegment?: Record<string, SegmentLabel>;
      marketingStrategies?: Record<string, string[]>;
    };
    records: Array<{
      customerId: string;
      recency: number;
      frequency: number;
      monetary: number;
      cluster: number;
      segmentLabel?: SegmentLabel;
      pca1: number;
      pca2: number;
      scaledRecency: number;
      scaledFrequency: number;
      scaledMonetary: number;
    }>;
    pcaExplainedVarianceRatio: [number, number];
    inertia: number;
    iterations: number;
    silhouetteScore: number;
    daviesBouldinIndex: number;
    stabilityAri: number;
  };

  const rfmRecords: RFMRecord[] = payload.records.map((r) => ({
    customerId: r.customerId,
    recency: r.recency,
    frequency: r.frequency,
    monetary: r.monetary,
    transactionCount: r.frequency,
    lastPurchaseDate: payload.bundleMetadata?.snapshotDate || new Date().toISOString(),
    firstPurchaseDate: payload.bundleMetadata?.snapshotDate || new Date().toISOString(),
    country: 'Dataset Bundle',
    avgOrderValue: r.frequency > 0 ? r.monetary / r.frequency : 0,
  }));

  const labels = payload.records.map((r) => r.cluster);
  const explicitMapRaw = payload.bundleMetadata?.clusterToSegment;
  const explicitMap: Record<number, SegmentLabel> | undefined =
    explicitMapRaw && Object.keys(explicitMapRaw).length === 4
      ? Object.fromEntries(Object.entries(explicitMapRaw).map(([k, v]) => [Number(k), v]))
      : undefined;

  const { clusterToLabel, profiles } = profileFourClusters(rfmRecords, labels, explicitMap);
  const smallestClusterPct = Math.min(...profiles.map((p) => p.percentage));

  const segmentedCustomers: SegmentedCustomer[] = payload.records.map((r, i) => ({
    ...rfmRecords[i],
    cluster: r.cluster,
    segmentLabel: r.segmentLabel || clusterToLabel[r.cluster],
    logRecency: Math.log1p(Math.max(0, r.recency)),
    logFrequency: Math.log1p(Math.max(0, r.frequency)),
    logMonetary: Math.log1p(Math.max(0, r.monetary)),
    scaledRecency: r.scaledRecency,
    scaledFrequency: r.scaledFrequency,
    scaledMonetary: r.scaledMonetary,
    pca1: r.pca1,
    pca2: r.pca2,
  }));

  const totalRevenue = rfmRecords.reduce((s, r) => s + r.monetary, 0);

  return {
    inspection: {
      fileName: 'rfm_kmeans_model.joblib + hasil_segmentasi.csv',
      fileSizeBytes: 0,
      sheetName: 'Python Bundle',
      totalRows: rfmRecords.length,
      totalColumns: 6,
      columnsFound: ['CustomerID', 'Recency', 'Frequency', 'Monetary', 'Cluster', 'Segment'],
      missingRequiredColumns: [],
      duplicateRowsCount: 0,
      cancelledInvoicesCount: 0,
      nonPositiveQuantityCount: 0,
      nonPositivePriceCount: 0,
      nonProductCodeCount: 0,
      invalidDateCount: 0,
      columnStats: [],
      numericSummary: {
        quantityMin: 0,
        quantityMax: 0,
        quantityMean: 0,
        unitPriceMin: 0,
        unitPriceMax: 0,
        unitPriceMean: 0,
        uniqueInvoices: rfmRecords.reduce((s, r) => s + r.frequency, 0),
        uniqueProducts: 0,
        uniqueCountries: 1,
        uniqueCustomersRaw: rfmRecords.length,
        minDate: null,
        maxDate: payload.bundleMetadata?.snapshotDate || null,
      },
    },
    previewRows: [],
    preprocessing: {
      rawRowCount: rfmRecords.length,
      afterDropMissingCustomer: rfmRecords.length,
      removedMissingCustomer: 0,
      afterDeduplication: rfmRecords.length,
      removedDuplicates: 0,
      afterRemoveCancellations: rfmRecords.length,
      removedCancellations: 0,
      afterPositiveQuantity: rfmRecords.length,
      removedNonPositiveQuantity: 0,
      afterPositivePrice: rfmRecords.length,
      removedNonPositivePrice: 0,
      afterRemoveNonProductCodes: rfmRecords.length,
      removedNonProductCodes: 0,
      afterValidDate: rfmRecords.length,
      removedInvalidDates: 0,
      finalCleanTransactions: rfmRecords.reduce((s, r) => s + r.frequency, 0),
      uniqueCustomers: rfmRecords.length,
      totalRevenue,
      snapshotDateIso: payload.bundleMetadata?.snapshotDate || new Date().toISOString(),
      processingTimeMs: 0,
    },
    cleanTransactions: [],
    rfmRecords,
    rfmStats: {
      recency: computeDistributionStats(rfmRecords.map((r) => r.recency)),
      frequency: computeDistributionStats(rfmRecords.map((r) => r.frequency)),
      monetary: computeDistributionStats(rfmRecords.map((r) => r.monetary)),
    },
    segmentedCustomers,
    mlMetadata: {
      engine: 'python-joblib',
      engineDescription: 'Python FastAPI + Model Bundle (rfm_kmeans_model.joblib)',
      pythonIntegrated: true,
      joblibLoaded: true,
      nClusters: 4,
      initMethod: 'k-means++',
      randomState: 42,
      nInit: 10,
      inertia: payload.inertia,
      iterations: payload.iterations,
      pcaExplainedVarianceRatio: payload.pcaExplainedVarianceRatio,
      evaluation: {
        silhouetteScore: payload.silhouetteScore,
        daviesBouldinIndex: payload.daviesBouldinIndex,
        stabilityAri: payload.stabilityAri,
        smallestClusterPct,
        targets: {
          silhouetteMin: 0.3,
          daviesBouldinMax: 1.2,
          ariMin: 0.9,
          smallestClusterMinPct: 5,
        },
      },
      scalerParams: {
        logRecencyMean: 0,
        logRecencyStd: 1,
        logFreqMean: 0,
        logFreqStd: 1,
        logMonetaryMean: 0,
        logMonetaryStd: 1,
      },
      clusterProfiles: profiles,
      marketingStrategies: payload.bundleMetadata?.marketingStrategies,
      executedAtIso: new Date().toISOString(),
    },
    customerTransactionsIndex: {},
    segmentTopProducts: {
      'Pelanggan Terbaik': [],
      'Pelanggan Setia': [],
      'Pelanggan Baru / Potensial': [],
      'Pelanggan Tidak Aktif': [],
    },
  };
}

export function buildWorkspaceFromNotebookCsv(
  fileName: string,
  fileSizeBytes: number,
  csvRows: Array<{
    customerId: string;
    recency: number;
    frequency: number;
    monetary: number;
    cluster?: number;
    segmentLabel?: SegmentLabel;
    country?: string;
  }>
): AnalyticsWorkspace {
  const startMs = performance.now();
  const rfmRecords: RFMRecord[] = csvRows.map((r) => ({
    customerId: r.customerId,
    recency: r.recency,
    frequency: r.frequency,
    monetary: r.monetary,
    transactionCount: r.frequency,
    lastPurchaseDate: '2011-12-09T00:00:00.000Z',
    firstPurchaseDate: '2010-12-01T00:00:00.000Z',
    country: r.country || 'Online Retail',
    avgOrderValue: r.frequency > 0 ? r.monetary / r.frequency : 0,
  }));

  const hasExistingClusters = csvRows.every(
    (r) => typeof r.cluster === 'number' && r.segmentLabel !== undefined
  );

  let segmentedCustomers: SegmentedCustomer[];
  let mlMetadata: MLMetadata;

  if (hasExistingClusters) {
    // Preserve exact cluster & segment labels from notebook hasil_segmentasi.csv, compute PCA & metrics mathematically
    const baseResult = runNotebookKMeansSegmentation(rfmRecords, {
      nClusters: 4,
      randomState: 42,
      nInit: 10,
    });

    const logRec = rfmRecords.map((r) => Math.log1p(Math.max(0, r.recency)));
    const logFreq = rfmRecords.map((r) => Math.log1p(Math.max(0, r.frequency)));
    const logMon = rfmRecords.map((r) => Math.log1p(Math.max(0, r.monetary)));

    const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
    const std = (arr: number[], m: number) => {
      const v = Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / arr.length);
      return v > 1e-9 ? v : 1;
    };

    const mR = mean(logRec);
    const sR = std(logRec, mR);
    const mF = mean(logFreq);
    const sF = std(logFreq, mF);
    const mM = mean(logMon);
    const sM = std(logMon, mM);

    const scaled: [number, number, number][] = rfmRecords.map((_, i) => [
      (logRec[i] - mR) / sR,
      (logFreq[i] - mF) / sF,
      (logMon[i] - mM) / sM,
    ]);
    const pca = computePca2D(scaled);

    const explicitMap: Record<number, SegmentLabel> = {};
    for (const r of csvRows) {
      if (typeof r.cluster === 'number' && r.segmentLabel) {
        explicitMap[r.cluster] = r.segmentLabel;
      }
    }
    const labels = csvRows.map((r) => r.cluster as number);
    const { profiles } = profileFourClusters(rfmRecords, labels, explicitMap);
    const smallestClusterPct = Math.min(...profiles.map((p) => p.percentage));

    segmentedCustomers = rfmRecords.map((rec, i) => ({
      ...rec,
      cluster: csvRows[i].cluster as number,
      segmentLabel: csvRows[i].segmentLabel as SegmentLabel,
      logRecency: logRec[i],
      logFrequency: logFreq[i],
      logMonetary: logMon[i],
      scaledRecency: scaled[i][0],
      scaledFrequency: scaled[i][1],
      scaledMonetary: scaled[i][2],
      pca1: pca.coords[i][0],
      pca2: pca.coords[i][1],
    }));

    mlMetadata = {
      ...baseResult.mlMetadata,
      engine: 'notebook-csv',
      engineDescription: `Output Resmi Notebook (${fileName}) dengan PCA & Evaluasi Terhitung`,
      pcaExplainedVarianceRatio: pca.explainedVarianceRatio,
      clusterProfiles: profiles,
      evaluation: {
        ...baseResult.mlMetadata.evaluation,
        smallestClusterPct,
      },
    };
  } else {
    const res = runNotebookKMeansSegmentation(rfmRecords, {
      nClusters: 4,
      randomState: 42,
      nInit: 10,
    });
    segmentedCustomers = res.segmentedCustomers;
    mlMetadata = res.mlMetadata;
  }

  const totalRevenue = rfmRecords.reduce((s, r) => s + r.monetary, 0);
  const totalFreq = rfmRecords.reduce((s, r) => s + r.frequency, 0);
  const endMs = performance.now();

  return {
    inspection: {
      fileName,
      fileSizeBytes,
      sheetName: 'CSV Segmentasi',
      totalRows: rfmRecords.length,
      totalColumns: 6,
      columnsFound: ['CustomerID', 'Recency', 'Frequency', 'Monetary', 'Cluster', 'Segment'],
      missingRequiredColumns: [],
      duplicateRowsCount: 0,
      cancelledInvoicesCount: 0,
      nonPositiveQuantityCount: 0,
      nonPositivePriceCount: 0,
      nonProductCodeCount: 0,
      invalidDateCount: 0,
      columnStats: [],
      numericSummary: {
        quantityMin: 0,
        quantityMax: 0,
        quantityMean: 0,
        unitPriceMin: 0,
        unitPriceMax: 0,
        unitPriceMean: 0,
        uniqueInvoices: totalFreq,
        uniqueProducts: 0,
        uniqueCountries: 1,
        uniqueCustomersRaw: rfmRecords.length,
        minDate: null,
        maxDate: null,
      },
    },
    previewRows: [],
    preprocessing: {
      rawRowCount: rfmRecords.length,
      afterDropMissingCustomer: rfmRecords.length,
      removedMissingCustomer: 0,
      afterDeduplication: rfmRecords.length,
      removedDuplicates: 0,
      afterRemoveCancellations: rfmRecords.length,
      removedCancellations: 0,
      afterPositiveQuantity: rfmRecords.length,
      removedNonPositiveQuantity: 0,
      afterPositivePrice: rfmRecords.length,
      removedNonPositivePrice: 0,
      afterRemoveNonProductCodes: rfmRecords.length,
      removedNonProductCodes: 0,
      afterValidDate: rfmRecords.length,
      removedInvalidDates: 0,
      finalCleanTransactions: totalFreq,
      uniqueCustomers: rfmRecords.length,
      totalRevenue,
      snapshotDateIso: '2011-12-10T00:00:00.000Z',
      processingTimeMs: Math.round(endMs - startMs),
    },
    cleanTransactions: [],
    rfmRecords,
    rfmStats: {
      recency: computeDistributionStats(rfmRecords.map((r) => r.recency)),
      frequency: computeDistributionStats(rfmRecords.map((r) => r.frequency)),
      monetary: computeDistributionStats(rfmRecords.map((r) => r.monetary)),
    },
    segmentedCustomers,
    mlMetadata,
    customerTransactionsIndex: {},
    segmentTopProducts: {
      'Pelanggan Terbaik': [],
      'Pelanggan Setia': [],
      'Pelanggan Baru / Potensial': [],
      'Pelanggan Tidak Aktif': [],
    },
  };
}

export async function runSegmentationViaApi(rfmRecords: RFMRecord[]): Promise<{
  segmentedCustomers: SegmentedCustomer[];
  mlMetadata: MLMetadata;
}> {
  const baseUrl = getConfiguredApiBaseUrl();
  const target = baseUrl ? `${baseUrl}/api/ml/segment` : '/api/ml/segment';

  try {
    const res = await fetch(target, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        records: rfmRecords,
        nClusters: 4,
        randomState: 42,
        nInit: 10,
      }),
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string; detail?: string };
      throw new Error(errData.error || errData.detail || `API error (${res.status})`);
    }

    return (await res.json()) as {
      segmentedCustomers: SegmentedCustomer[];
      mlMetadata: MLMetadata;
    };
  } catch (err) {
    if (err instanceof TypeError) {
      return runNotebookKMeansSegmentation(rfmRecords, {
        nClusters: 4,
        randomState: 42,
        nInit: 10,
      });
    }
    throw err;
  }
}

export function computeTopProductsBySegment(
  segmentedCustomers: SegmentedCustomer[],
  customerTransactionsIndex: Record<string, CleanTransaction[]>
): Record<SegmentLabel, TopProductSummary[]> {
  const segmentMaps: Record<SegmentLabel, Map<string, TopProductSummary>> = {
    'Pelanggan Terbaik': new Map(),
    'Pelanggan Setia': new Map(),
    'Pelanggan Baru / Potensial': new Map(),
    'Pelanggan Tidak Aktif': new Map(),
  };

  for (let i = 0; i < segmentedCustomers.length; i++) {
    const cust = segmentedCustomers[i];
    const txs = customerTransactionsIndex[cust.customerId] || [];
    const targetMap = segmentMaps[cust.segmentLabel];
    if (!targetMap) continue;

    for (let j = 0; j < txs.length; j++) {
      const tx = txs[j];
      const key = tx.StockCode || tx.Description;
      if (!key) continue;
      const existing = targetMap.get(key);
      if (existing) {
        existing.totalQuantity += tx.Quantity;
        existing.totalRevenue += tx.TotalAmount;
        existing.orderCount += 1;
      } else {
        targetMap.set(key, {
          stockCode: tx.StockCode,
          description: tx.Description,
          totalQuantity: tx.Quantity,
          totalRevenue: tx.TotalAmount,
          orderCount: 1,
        });
      }
    }
  }

  const sortTop = (m: Map<string, TopProductSummary>): TopProductSummary[] =>
    Array.from(m.values())
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 5);

  return {
    'Pelanggan Terbaik': sortTop(segmentMaps['Pelanggan Terbaik']),
    'Pelanggan Setia': sortTop(segmentMaps['Pelanggan Setia']),
    'Pelanggan Baru / Potensial': sortTop(segmentMaps['Pelanggan Baru / Potensial']),
    'Pelanggan Tidak Aktif': sortTop(segmentMaps['Pelanggan Tidak Aktif']),
  };
}
