import * as XLSX from 'xlsx';
import type {
  ColumnInspection,
  DatasetInspection,
  RawTransactionRow,
} from '../types/analytics.ts';

export const NON_PRODUCT_STOCK_CODES = new Set([
  'POST',
  'DOT',
  'M',
  'BANK CHARGES',
  'C2',
  'CRUK',
  'S',
  'AMAZONFEE',
  'B',
  'D',
  'm',
]);

const REQUIRED_COLUMNS = [
  'InvoiceNo',
  'StockCode',
  'Description',
  'Quantity',
  'InvoiceDate',
  'UnitPrice',
  'CustomerID',
  'Country',
];

function normalizeHeaderKey(key: string): string {
  return key.trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function resolveColumnMapping(headers: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  const normalizedToActual = new Map<string, string>();
  for (const h of headers) {
    normalizedToActual.set(normalizeHeaderKey(h), h);
  }

  const aliases: Record<string, string[]> = {
    InvoiceNo: ['invoiceno', 'invoice', 'invoicenumber'],
    StockCode: ['stockcode', 'productcode', 'sku', 'itemcode'],
    Description: ['description', 'productname', 'itemdescription'],
    Quantity: ['quantity', 'qty'],
    InvoiceDate: ['invoicedate', 'date', 'orderdate', 'transactiondate'],
    UnitPrice: ['unitprice', 'price', 'rate'],
    CustomerID: ['customerid', 'custid', 'clientid'],
    Country: ['country', 'region'],
  };

  for (const reqCol of REQUIRED_COLUMNS) {
    const list = aliases[reqCol] || [reqCol.toLowerCase()];
    for (const alias of list) {
      const match = normalizedToActual.get(alias);
      if (match) {
        map[reqCol] = match;
        break;
      }
    }
  }
  return map;
}

function parseExcelDateValue(val: unknown): { iso: string; timestamp: number | null } {
  if (val === null || val === undefined || val === '') {
    return { iso: '', timestamp: null };
  }

  if (typeof val === 'number' && Number.isFinite(val)) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const dt = new Date(
        Date.UTC(parsed.y, parsed.m - 1, parsed.d, parsed.H || 0, parsed.M || 0, parsed.S || 0)
      );
      const ts = dt.getTime();
      if (!Number.isNaN(ts)) {
        return { iso: dt.toISOString(), timestamp: ts };
      }
    }
    return { iso: String(val), timestamp: null };
  }

  if (val instanceof Date) {
    const ts = val.getTime();
    if (!Number.isNaN(ts)) {
      return { iso: val.toISOString(), timestamp: ts };
    }
    return { iso: String(val), timestamp: null };
  }

  const str = String(val).trim();
  if (!str) return { iso: '', timestamp: null };

  // ISO-style YYYY-MM-DD[T ]HH:MM(:SS)? parsed strictly as UTC (timezone-independent)
  const ymdMatch = str.match(
    /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?(?:\.\d+)?Z?$/
  );
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const hour = Number(ymdMatch[4] || 0);
    const min = Number(ymdMatch[5] || 0);
    const sec = Number(ymdMatch[6] || 0);
    const dt = new Date(Date.UTC(year, month - 1, day, hour, min, sec));
    if (!Number.isNaN(dt.getTime())) {
      return { iso: dt.toISOString(), timestamp: dt.getTime() };
    }
  }

  // Slash/dash dates like MM/DD/YYYY HH:MM or DD/MM/YYYY HH:MM parsed strictly as UTC
  const slashMatch = str.match(
    /^(\d{1,2})([/-])(\d{1,2})\2(\d{2,4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/
  );
  if (slashMatch) {
    const p1 = Number(slashMatch[1]);
    const sep = slashMatch[2];
    const p2 = Number(slashMatch[3]);
    let year = Number(slashMatch[4]);
    if (year < 100) year += 2000;
    const hour = Number(slashMatch[5] || 0);
    const min = Number(slashMatch[6] || 0);
    const sec = Number(slashMatch[7] || 0);

    let month: number;
    let day: number;
    if (p1 > 12) {
      day = p1;
      month = p2;
    } else if (p2 > 12) {
      month = p1;
      day = p2;
    } else if (sep === '/') {
      // Matches pandas/Online Retail CSV convention (MM/DD/YYYY)
      month = p1;
      day = p2;
    } else {
      day = p1;
      month = p2;
    }

    const dt = new Date(Date.UTC(year, month - 1, day, hour, min, sec));
    if (!Number.isNaN(dt.getTime())) {
      return { iso: dt.toISOString(), timestamp: dt.getTime() };
    }
  }

  const direct = Date.parse(str);
  if (!Number.isNaN(direct)) {
    return { iso: new Date(direct).toISOString(), timestamp: direct };
  }

  return { iso: str, timestamp: null };
}

function cleanCustomerId(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    return Number.isInteger(val) ? String(val) : String(Math.trunc(val));
  }
  const str = String(val).trim();
  if (!str || str.toLowerCase() === 'nan' || str.toLowerCase() === 'null') return '';
  return str.endsWith('.0') ? str.slice(0, -2) : str;
}

function toNullableNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const cleaned = String(val).trim().replace(/,/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export async function parseAndInspectExcelFile(
  file: File,
  onProgress?: (message: string) => void
): Promise<{
  rawRows: RawTransactionRow[];
  inspection: DatasetInspection;
}> {
  onProgress?.('Membaca file dengan SheetJS...');
  const buffer = await file.arrayBuffer();
  await new Promise((r) => setTimeout(r, 20));

  const workbook = XLSX.read(buffer, {
    type: 'array',
    cellDates: false,
    raw: true,
  });

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('File Excel/CSV tidak memiliki worksheet yang dapat dibaca.');
  }

  const sheet = workbook.Sheets[sheetName];
  onProgress?.(`Mengekstrak baris dari sheet "${sheetName}"...`);
  await new Promise((r) => setTimeout(r, 20));

  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: true,
  });

  if (jsonRows.length === 0) {
    throw new Error('Dataset kosong. Pastikan file berisi header dan minimal satu baris transaksi.');
  }

  const columnsFound = Object.keys(jsonRows[0]);
  const colMap = resolveColumnMapping(columnsFound);
  const missingRequiredColumns = REQUIRED_COLUMNS.filter((c) => !colMap[c]);

  if (missingRequiredColumns.length > 0) {
    throw new Error(
      `Kolom wajib tidak ditemukan: ${missingRequiredColumns.join(', ')}. Pastikan struktur sesuai Online Retail Dataset.`
    );
  }

  onProgress?.(`Menginspeksi ${jsonRows.length.toLocaleString('id-ID')} baris transaksi...`);
  await new Promise((r) => setTimeout(r, 20));

  const rawRows: RawTransactionRow[] = new Array(jsonRows.length);
  const missingCounts: Record<string, number> = {};
  for (const col of REQUIRED_COLUMNS) {
    missingCounts[col] = 0;
  }

  const seenFingerprints = new Set<string>();
  let duplicateRowsCount = 0;
  let cancelledInvoicesCount = 0;
  let nonPositiveQuantityCount = 0;
  let nonPositivePriceCount = 0;
  let nonProductCodeCount = 0;
  let invalidDateCount = 0;

  let qMin = Infinity;
  let qMax = -Infinity;
  let qSum = 0;
  let qCnt = 0;

  let pMin = Infinity;
  let pMax = -Infinity;
  let pSum = 0;
  let pCnt = 0;

  const uniqueInvoices = new Set<string>();
  const uniqueProducts = new Set<string>();
  const uniqueCountries = new Set<string>();
  const uniqueCustomersRaw = new Set<string>();

  let minTs = Infinity;
  let maxTs = -Infinity;

  for (let i = 0; i < jsonRows.length; i++) {
    const src = jsonRows[i];

    const invRaw = src[colMap.InvoiceNo];
    const stockRaw = src[colMap.StockCode];
    const descRaw = src[colMap.Description];
    const qtyRaw = src[colMap.Quantity];
    const dateRaw = src[colMap.InvoiceDate];
    const priceRaw = src[colMap.UnitPrice];
    const custRaw = src[colMap.CustomerID];
    const countryRaw = src[colMap.Country];

    const InvoiceNo = invRaw === null || invRaw === undefined ? '' : String(invRaw);
    const StockCode = stockRaw === null || stockRaw === undefined ? '' : String(stockRaw);
    const Description = descRaw === null || descRaw === undefined ? '' : String(descRaw);
    const Quantity = toNullableNumber(qtyRaw);
    const { iso: InvoiceDate, timestamp: parsedTimestamp } = parseExcelDateValue(dateRaw);
    const UnitPrice = toNullableNumber(priceRaw);
    const CustomerID = cleanCustomerId(custRaw);
    const Country = countryRaw === null || countryRaw === undefined ? '' : String(countryRaw);

    if (!InvoiceNo.trim()) missingCounts.InvoiceNo++;
    if (!StockCode.trim()) missingCounts.StockCode++;
    if (!Description) missingCounts.Description++;
    if (Quantity === null) missingCounts.Quantity++;
    if (!InvoiceDate) missingCounts.InvoiceDate++;
    if (UnitPrice === null) missingCounts.UnitPrice++;
    if (!CustomerID) missingCounts.CustomerID++;
    if (!Country.trim()) missingCounts.Country++;

    if (InvoiceNo.startsWith('C')) cancelledInvoicesCount++;
    if (Quantity !== null && Quantity <= 0) nonPositiveQuantityCount++;
    if (UnitPrice !== null && UnitPrice <= 0) nonPositivePriceCount++;
    if (NON_PRODUCT_STOCK_CODES.has(StockCode)) nonProductCodeCount++;
    if (parsedTimestamp === null) invalidDateCount++;

    if (Quantity !== null) {
      if (Quantity < qMin) qMin = Quantity;
      if (Quantity > qMax) qMax = Quantity;
      qSum += Quantity;
      qCnt++;
    }
    if (UnitPrice !== null) {
      if (UnitPrice < pMin) pMin = UnitPrice;
      if (UnitPrice > pMax) pMax = UnitPrice;
      pSum += UnitPrice;
      pCnt++;
    }

    if (InvoiceNo) uniqueInvoices.add(InvoiceNo);
    if (StockCode) uniqueProducts.add(StockCode);
    if (Country) uniqueCountries.add(Country);
    if (CustomerID) uniqueCustomersRaw.add(CustomerID);

    if (parsedTimestamp !== null) {
      if (parsedTimestamp < minTs) minTs = parsedTimestamp;
      if (parsedTimestamp > maxTs) maxTs = parsedTimestamp;
    }

    const fingerprint = `${InvoiceNo}\u0001${StockCode}\u0001${Description}\u0001${Quantity ?? ''}\u0001${InvoiceDate}\u0001${UnitPrice ?? ''}\u0001${CustomerID}\u0001${Country}`;
    if (seenFingerprints.has(fingerprint)) {
      duplicateRowsCount++;
    } else {
      seenFingerprints.add(fingerprint);
    }

    rawRows[i] = {
      rowIndex: i + 1,
      InvoiceNo,
      StockCode,
      Description,
      Quantity,
      InvoiceDate,
      parsedTimestamp,
      UnitPrice,
      CustomerID,
      Country,
    };
  }

  const totalRows = rawRows.length;
  const columnStats: ColumnInspection[] = REQUIRED_COLUMNS.map((col) => {
    const missingCount = missingCounts[col];
    return {
      column: col,
      missingCount,
      missingPercentage: totalRows > 0 ? (missingCount / totalRows) * 100 : 0,
      nonNullCount: totalRows - missingCount,
    };
  });

  const inspection: DatasetInspection = {
    fileName: file.name,
    fileSizeBytes: file.size,
    sheetName,
    totalRows,
    totalColumns: columnsFound.length,
    columnsFound,
    missingRequiredColumns,
    duplicateRowsCount,
    cancelledInvoicesCount,
    nonPositiveQuantityCount,
    nonPositivePriceCount,
    nonProductCodeCount,
    invalidDateCount,
    columnStats,
    numericSummary: {
      quantityMin: qCnt > 0 ? qMin : 0,
      quantityMax: qCnt > 0 ? qMax : 0,
      quantityMean: qCnt > 0 ? qSum / qCnt : 0,
      unitPriceMin: pCnt > 0 ? pMin : 0,
      unitPriceMax: pCnt > 0 ? pMax : 0,
      unitPriceMean: pCnt > 0 ? pSum / pCnt : 0,
      uniqueInvoices: uniqueInvoices.size,
      uniqueProducts: uniqueProducts.size,
      uniqueCountries: uniqueCountries.size,
      uniqueCustomersRaw: uniqueCustomersRaw.size,
      minDate: Number.isFinite(minTs) ? new Date(minTs).toISOString() : null,
      maxDate: Number.isFinite(maxTs) ? new Date(maxTs).toISOString() : null,
    },
  };

  return { rawRows, inspection };
}
