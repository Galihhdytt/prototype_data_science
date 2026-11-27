export type PageId =
  | 'overview'
  | 'dataset'
  | 'rfm'
  | 'segmentation'
  | 'customer-detail'
  | 'segments'
  | 'recommendations'
  | 'evaluation';

export type SegmentLabel =
  | 'Pelanggan Terbaik'
  | 'Pelanggan Setia'
  | 'Pelanggan Baru / Potensial'
  | 'Pelanggan Tidak Aktif';

export interface RawTransactionRow {
  rowIndex: number;
  InvoiceNo: string;
  StockCode: string;
  Description: string;
  Quantity: number | null;
  InvoiceDate: string;
  parsedTimestamp: number | null;
  UnitPrice: number | null;
  CustomerID: string;
  Country: string;
}

export interface CleanTransaction {
  InvoiceNo: string;
  StockCode: string;
  Description: string;
  Quantity: number;
  InvoiceDate: string;
  timestamp: number;
  UnitPrice: number;
  TotalAmount: number;
  CustomerID: string;
  Country: string;
}

export interface ColumnInspection {
  column: string;
  missingCount: number;
  missingPercentage: number;
  nonNullCount: number;
}

export interface DatasetInspection {
  fileName: string;
  fileSizeBytes: number;
  sheetName: string;
  totalRows: number;
  totalColumns: number;
  columnsFound: string[];
  missingRequiredColumns: string[];
  duplicateRowsCount: number;
  cancelledInvoicesCount: number;
  nonPositiveQuantityCount: number;
  nonPositivePriceCount: number;
  nonProductCodeCount: number;
  invalidDateCount: number;
  columnStats: ColumnInspection[];
  numericSummary: {
    quantityMin: number;
    quantityMax: number;
    quantityMean: number;
    unitPriceMin: number;
    unitPriceMax: number;
    unitPriceMean: number;
    uniqueInvoices: number;
    uniqueProducts: number;
    uniqueCountries: number;
    uniqueCustomersRaw: number;
    minDate: string | null;
    maxDate: string | null;
  };
}

export interface PreprocessingSummary {
  rawRowCount: number;
  afterDropMissingCustomer: number;
  removedMissingCustomer: number;
  afterDeduplication: number;
  removedDuplicates: number;
  afterRemoveCancellations: number;
  removedCancellations: number;
  afterPositiveQuantity: number;
  removedNonPositiveQuantity: number;
  afterPositivePrice: number;
  removedNonPositivePrice: number;
  afterRemoveNonProductCodes: number;
  removedNonProductCodes: number;
  afterValidDate: number;
  removedInvalidDates: number;
  finalCleanTransactions: number;
  uniqueCustomers: number;
  totalRevenue: number;
  snapshotDateIso: string;
  processingTimeMs: number;
}

export interface NumericDistributionStats {
  min: number;
  q1: number;
  median: number;
  mean: number;
  q3: number;
  max: number;
  stdDev: number;
}

export interface RFMRecord {
  customerId: string;
  recency: number;
  frequency: number;
  monetary: number;
  transactionCount: number;
  lastPurchaseDate: string;
  firstPurchaseDate: string;
  country: string;
  avgOrderValue: number;
}

export interface SegmentedCustomer extends RFMRecord {
  cluster: number;
  segmentLabel: SegmentLabel;
  logRecency: number;
  logFrequency: number;
  logMonetary: number;
  scaledRecency: number;
  scaledFrequency: number;
  scaledMonetary: number;
  pca1: number;
  pca2: number;
}

export interface ClusterMappingInfo {
  clusterId: number;
  segmentLabel: SegmentLabel;
  customerCount: number;
  percentage: number;
  engagementScore: number;
  meanRecency: number;
  meanFrequency: number;
  meanMonetary: number;
  medianRecency: number;
  medianFrequency: number;
  medianMonetary: number;
  totalRevenue: number;
  revenueShare: number;
  recencyStats: NumericDistributionStats;
  frequencyStats: NumericDistributionStats;
  monetaryStats: NumericDistributionStats;
  rationale: string;
}

export interface ModelEvaluationMetrics {
  silhouetteScore: number;
  daviesBouldinIndex: number;
  stabilityAri: number;
  smallestClusterPct: number;
  targets: {
    silhouetteMin: number;
    daviesBouldinMax: number;
    ariMin: number;
    smallestClusterMinPct: number;
  };
}

export interface MLMetadata {
  engine: 'python-joblib' | 'python-sklearn' | 'typescript-kmeans' | 'notebook-csv';
  engineDescription: string;
  pythonIntegrated: boolean;
  joblibLoaded: boolean;
  nClusters: number;
  initMethod: string;
  randomState: number;
  nInit: number;
  inertia: number;
  iterations: number;
  pcaExplainedVarianceRatio: [number, number];
  evaluation: ModelEvaluationMetrics;
  scalerParams: {
    logRecencyMean: number;
    logRecencyStd: number;
    logFreqMean: number;
    logFreqStd: number;
    logMonetaryMean: number;
    logMonetaryStd: number;
  };
  clusterProfiles: ClusterMappingInfo[];
  marketingStrategies?: Record<string, string[]>;
  executedAtIso: string;
}

export interface TopProductSummary {
  stockCode: string;
  description: string;
  totalQuantity: number;
  totalRevenue: number;
  orderCount: number;
}

export interface AnalyticsWorkspace {
  inspection: DatasetInspection;
  previewRows: RawTransactionRow[];
  preprocessing: PreprocessingSummary;
  cleanTransactions: CleanTransaction[];
  rfmRecords: RFMRecord[];
  rfmStats: {
    recency: NumericDistributionStats;
    frequency: NumericDistributionStats;
    monetary: NumericDistributionStats;
  };
  segmentedCustomers: SegmentedCustomer[];
  mlMetadata: MLMetadata;
  customerTransactionsIndex: Record<string, CleanTransaction[]>;
  segmentTopProducts: Record<SegmentLabel, TopProductSummary[]>;
}
