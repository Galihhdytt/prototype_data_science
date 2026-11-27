import * as XLSX from 'xlsx';
import type {
  CleanTransaction,
  NumericDistributionStats,
  PreprocessingSummary,
  RawTransactionRow,
  RFMRecord,
  SegmentedCustomer,
  SegmentLabel,
} from '../types/analytics.ts';
import { computeDistributionStats } from '../utils/formatters.ts';
import { NON_PRODUCT_STOCK_CODES } from './excelParser.ts';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function runPreprocessingAndRFM(rawRows: RawTransactionRow[]): {
  preprocessing: PreprocessingSummary;
  cleanTransactions: CleanTransaction[];
  rfmRecords: RFMRecord[];
  rfmStats: {
    recency: NumericDistributionStats;
    frequency: NumericDistributionStats;
    monetary: NumericDistributionStats;
  };
  customerTransactionsIndex: Record<string, CleanTransaction[]>;
} {
  const startMs = performance.now();
  const rawRowCount = rawRows.length;

  // 1. Menghapus baris dengan CustomerID kosong
  const withCustomer: RawTransactionRow[] = [];
  for (let i = 0; i < rawRows.length; i++) {
    if (rawRows[i].CustomerID !== '') {
      withCustomer.push(rawRows[i]);
    }
  }
  const afterDropMissingCustomer = withCustomer.length;
  const removedMissingCustomer = rawRowCount - afterDropMissingCustomer;

  // 2. Menghapus data duplikat
  const seen = new Set<string>();
  const deduped: RawTransactionRow[] = [];
  for (let i = 0; i < withCustomer.length; i++) {
    const r = withCustomer[i];
    const fp = `${r.InvoiceNo}\u0001${r.StockCode}\u0001${r.Description}\u0001${r.Quantity ?? ''}\u0001${r.InvoiceDate}\u0001${r.UnitPrice ?? ''}\u0001${r.CustomerID}\u0001${r.Country}`;
    if (!seen.has(fp)) {
      seen.add(fp);
      deduped.push(r);
    }
  }
  const afterDeduplication = deduped.length;
  const removedDuplicates = afterDropMissingCustomer - afterDeduplication;

  // 3. Menghapus transaksi pembatalan yang InvoiceNo diawali huruf C
  const nonCancelled: RawTransactionRow[] = [];
  for (let i = 0; i < deduped.length; i++) {
    const inv = deduped[i].InvoiceNo.toUpperCase();
    if (inv !== '' && !inv.startsWith('C')) {
      nonCancelled.push(deduped[i]);
    }
  }
  const afterRemoveCancellations = nonCancelled.length;
  const removedCancellations = afterDeduplication - afterRemoveCancellations;

  // 4. Menghapus transaksi dengan Quantity <= 0
  const positiveQty: RawTransactionRow[] = [];
  for (let i = 0; i < nonCancelled.length; i++) {
    const q = nonCancelled[i].Quantity;
    if (q !== null && q > 0) {
      positiveQty.push(nonCancelled[i]);
    }
  }
  const afterPositiveQuantity = positiveQty.length;
  const removedNonPositiveQuantity = afterRemoveCancellations - afterPositiveQuantity;

  // 5. Menghapus transaksi dengan UnitPrice <= 0
  const positivePrice: RawTransactionRow[] = [];
  for (let i = 0; i < positiveQty.length; i++) {
    const p = positiveQty[i].UnitPrice;
    if (p !== null && p > 0) {
      positivePrice.push(positiveQty[i]);
    }
  }
  const afterPositivePrice = positivePrice.length;
  const removedNonPositivePrice = afterPositiveQuantity - afterPositivePrice;

  // 6. Menghapus kode non-produk: POST, DOT, M, BANK CHARGES, C2, CRUK, S, AMAZONFEE, B, D, m
  const productOnly: RawTransactionRow[] = [];
  for (let i = 0; i < positivePrice.length; i++) {
    const code = positivePrice[i].StockCode.trim();
    if (!NON_PRODUCT_STOCK_CODES.has(code)) {
      productOnly.push(positivePrice[i]);
    }
  }
  const afterRemoveNonProductCodes = productOnly.length;
  const removedNonProductCodes = afterPositivePrice - afterRemoveNonProductCodes;

  // Validasi tanggal & hitung Total = Quantity * UnitPrice
  const cleanTransactions: CleanTransaction[] = [];
  let maxValidTimestamp = -Infinity;

  for (let i = 0; i < productOnly.length; i++) {
    const r = productOnly[i];
    if (r.parsedTimestamp === null) continue;
    const qty = r.Quantity as number;
    const price = r.UnitPrice as number;
    if (r.parsedTimestamp > maxValidTimestamp) {
      maxValidTimestamp = r.parsedTimestamp;
    }
    cleanTransactions.push({
      InvoiceNo: r.InvoiceNo,
      StockCode: r.StockCode,
      Description: r.Description || '(Tanpa Deskripsi)',
      Quantity: qty,
      InvoiceDate: new Date(r.parsedTimestamp).toISOString(),
      timestamp: r.parsedTimestamp,
      UnitPrice: price,
      TotalAmount: qty * price,
      CustomerID: r.CustomerID,
      Country: r.Country || 'Unknown',
    });
  }

  const afterValidDate = cleanTransactions.length;
  const removedInvalidDates = afterRemoveNonProductCodes - afterValidDate;

  // Tanggal acuan (snapshot) = 1 hari setelah tanggal transaksi terakhir yang valid
  const maxDateObj = Number.isFinite(maxValidTimestamp)
    ? new Date(maxValidTimestamp)
    : new Date();
  const snapshotMidnightUtc =
    Date.UTC(maxDateObj.getUTCFullYear(), maxDateObj.getUTCMonth(), maxDateObj.getUTCDate()) +
    MS_PER_DAY;
  const snapshotDateIso = new Date(snapshotMidnightUtc).toISOString();

  // Agregasi transaksi berdasarkan CustomerID untuk menghitung R, F, M
  interface CustomerBucket {
    invoices: Set<string>;
    monetary: number;
    transactionCount: number;
    maxTs: number;
    minTs: number;
    countryCounts: Map<string, number>;
    transactions: CleanTransaction[];
  }

  const customerMap = new Map<string, CustomerBucket>();
  let totalRevenue = 0;

  for (let i = 0; i < cleanTransactions.length; i++) {
    const tx = cleanTransactions[i];
    totalRevenue += tx.TotalAmount;

    let bucket = customerMap.get(tx.CustomerID);
    if (!bucket) {
      bucket = {
        invoices: new Set<string>(),
        monetary: 0,
        transactionCount: 0,
        maxTs: tx.timestamp,
        minTs: tx.timestamp,
        countryCounts: new Map<string, number>(),
        transactions: [],
      };
      customerMap.set(tx.CustomerID, bucket);
    }

    bucket.invoices.add(tx.InvoiceNo);
    bucket.monetary += tx.TotalAmount;
    bucket.transactionCount += 1;
    if (tx.timestamp > bucket.maxTs) bucket.maxTs = tx.timestamp;
    if (tx.timestamp < bucket.minTs) bucket.minTs = tx.timestamp;
    bucket.countryCounts.set(tx.Country, (bucket.countryCounts.get(tx.Country) || 0) + 1);
    bucket.transactions.push(tx);
  }

  const rfmRecords: RFMRecord[] = [];
  const customerTransactionsIndex: Record<string, CleanTransaction[]> = {};

  for (const [customerId, bucket] of customerMap.entries()) {
    const lastDateObj = new Date(bucket.maxTs);
    const lastMidnightUtc = Date.UTC(
      lastDateObj.getUTCFullYear(),
      lastDateObj.getUTCMonth(),
      lastDateObj.getUTCDate()
    );
    const recency = Math.max(1, Math.floor((snapshotMidnightUtc - lastMidnightUtc) / MS_PER_DAY));
    const frequency = bucket.invoices.size;
    const monetary = Number(bucket.monetary.toFixed(2));

    let primaryCountry = 'Unknown';
    let bestCountryCount = -1;
    for (const [country, count] of bucket.countryCounts.entries()) {
      if (count > bestCountryCount) {
        bestCountryCount = count;
        primaryCountry = country;
      }
    }

    bucket.transactions.sort((a, b) => b.timestamp - a.timestamp);
    customerTransactionsIndex[customerId] = bucket.transactions;

    rfmRecords.push({
      customerId,
      recency,
      frequency,
      monetary,
      transactionCount: bucket.transactionCount,
      lastPurchaseDate: new Date(bucket.maxTs).toISOString(),
      firstPurchaseDate: new Date(bucket.minTs).toISOString(),
      country: primaryCountry,
      avgOrderValue: frequency > 0 ? monetary / frequency : 0,
    });
  }

  rfmRecords.sort((a, b) => a.customerId.localeCompare(b.customerId, undefined, { numeric: true }));

  const rfmStats = {
    recency: computeDistributionStats(rfmRecords.map((r) => r.recency)),
    frequency: computeDistributionStats(rfmRecords.map((r) => r.frequency)),
    monetary: computeDistributionStats(rfmRecords.map((r) => r.monetary)),
  };

  const endMs = performance.now();

  const preprocessing: PreprocessingSummary = {
    rawRowCount,
    afterDropMissingCustomer,
    removedMissingCustomer,
    afterDeduplication,
    removedDuplicates,
    afterRemoveCancellations,
    removedCancellations,
    afterPositiveQuantity,
    removedNonPositiveQuantity,
    afterPositivePrice,
    removedNonPositivePrice,
    afterRemoveNonProductCodes,
    removedNonProductCodes,
    afterValidDate,
    removedInvalidDates,
    finalCleanTransactions: cleanTransactions.length,
    uniqueCustomers: rfmRecords.length,
    totalRevenue,
    snapshotDateIso,
    processingTimeMs: Math.round(endMs - startMs),
  };

  return {
    preprocessing,
    cleanTransactions,
    rfmRecords,
    rfmStats,
    customerTransactionsIndex,
  };
}

export async function parseNotebookSegmentationCsv(file: File): Promise<{
  rows: Array<{
    customerId: string;
    recency: number;
    frequency: number;
    monetary: number;
    cluster?: number;
    segmentLabel?: SegmentLabel;
    country?: string;
  }>;
}> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: null });
  if (json.length === 0) {
    throw new Error('File hasil_segmentasi.csv kosong.');
  }

  const normalize = (s: string) => s.trim().toLowerCase().replace(/[\s_-]+/g, '');
  const headers = Object.keys(json[0]);
  const findCol = (candidates: string[]) =>
    headers.find((h) => candidates.includes(normalize(h)));

  const cidCol = findCol(['customerid', 'custid', 'id']);
  const rCol = findCol(['recency', 'r']);
  const fCol = findCol(['frequency', 'f']);
  const mCol = findCol(['monetary', 'm']);
  const clusterCol = findCol(['cluster', 'clusterid', 'label']);
  const segCol = findCol(['segment', 'segmentlabel', 'segmen', 'namasegmen']);
  const countryCol = findCol(['country', 'negara']);

  if (!cidCol || !rCol || !fCol || !mCol) {
    throw new Error(
      'File CSV segmentasi wajib memiliki kolom CustomerID, Recency, Frequency, dan Monetary.'
    );
  }

  const validSegments = new Set<SegmentLabel>([
    'Pelanggan Terbaik',
    'Pelanggan Setia',
    'Pelanggan Baru / Potensial',
    'Pelanggan Tidak Aktif',
  ]);

  const rows = json
    .map((item) => {
      const rawCid = item[cidCol];
      const customerId =
        rawCid === null || rawCid === undefined
          ? ''
          : String(rawCid).trim().replace(/\.0$/, '');
      const recency = Number(item[rCol]);
      const frequency = Number(item[fCol]);
      const monetary = Number(item[mCol]);
      const clusterVal = clusterCol ? Number(item[clusterCol]) : undefined;
      const segRaw = segCol && item[segCol] ? String(item[segCol]).trim() : undefined;
      const segmentLabel =
        segRaw && validSegments.has(segRaw as SegmentLabel)
          ? (segRaw as SegmentLabel)
          : undefined;

      return {
        customerId,
        recency,
        frequency,
        monetary,
        cluster: Number.isFinite(clusterVal) ? clusterVal : undefined,
        segmentLabel,
        country: countryCol && item[countryCol] ? String(item[countryCol]).trim() : 'Unknown',
      };
    })
    .filter(
      (r) =>
        r.customerId !== '' &&
        Number.isFinite(r.recency) &&
        Number.isFinite(r.frequency) &&
        Number.isFinite(r.monetary)
    );

  if (rows.length < 4) {
    throw new Error('Minimal 4 baris pelanggan valid diperlukan pada file segmentasi.');
  }

  return { rows };
}
