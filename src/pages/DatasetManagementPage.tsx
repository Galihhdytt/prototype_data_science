import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Play,
  RotateCcw,
  Search,
  Server,
  Upload,
} from 'lucide-react';
import {
  getConfiguredApiBaseUrl,
  setConfiguredApiBaseUrl,
  type BackendHealthStatus,
} from '../services/mlApiService.ts';
import type { AnalyticsWorkspace, DatasetInspection, RawTransactionRow } from '../types/analytics.ts';
import {
  formatDateShort,
  formatFileSize,
  formatNumber,
  formatPercentage,
} from '../utils/formatters.ts';

interface DatasetManagementPageProps {
  workspace: AnalyticsWorkspace | null;
  rawRows: RawTransactionRow[];
  inspection: DatasetInspection | null;
  backendHealth: BackendHealthStatus | null;
  isLoading: boolean;
  loadingMessage: string;
  onFileSelected: (file: File) => void;
  onUploadJoblib: (file: File) => void;
  onLoadFromBackendBundle: () => void;
  onRefreshBackendHealth: () => void;
  onRerunPreprocessing: () => void;
  onResetDataset: () => void;
}

export function DatasetManagementPage({
  workspace,
  rawRows,
  inspection,
  backendHealth,
  isLoading,
  loadingMessage,
  onFileSelected,
  onUploadJoblib,
  onLoadFromBackendBundle,
  onRefreshBackendHealth,
  onRerunPreprocessing,
  onResetDataset,
}: DatasetManagementPageProps) {
  const [previewSearch, setPreviewSearch] = useState('');
  const [previewPage, setPreviewPage] = useState(1);
  const [apiUrlInput, setApiUrlInput] = useState(() => getConfiguredApiBaseUrl());
  const pageSize = 25;

  const filteredPreview = (() => {
    const q = previewSearch.trim().toLowerCase();
    if (!q) return rawRows.slice(0, 500);
    const matches: RawTransactionRow[] = [];
    for (let i = 0; i < rawRows.length && matches.length < 500; i++) {
      const r = rawRows[i];
      if (
        r.InvoiceNo.toLowerCase().includes(q) ||
        r.StockCode.toLowerCase().includes(q) ||
        r.Description.toLowerCase().includes(q) ||
        r.CustomerID.toLowerCase().includes(q) ||
        r.Country.toLowerCase().includes(q)
      ) {
        matches.push(r);
      }
    }
    return matches;
  })();

  const totalPreviewPages = Math.max(1, Math.ceil(filteredPreview.length / pageSize));
  const currentPreviewSlice = filteredPreview.slice(
    (previewPage - 1) * pageSize,
    previewPage * pageSize
  );

  const prep = workspace?.preprocessing;

  const handleSaveApiUrl = () => {
    setConfiguredApiBaseUrl(apiUrlInput);
    onRefreshBackendHealth();
  };

  return (
    <div className="space-y-6">
      {/* FastAPI & Model Bundle Connection Panel */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3.5">
            <div className="h-9 w-9 rounded-xl bg-slate-100/90 text-[#0F172A] flex items-center justify-center shrink-0">
              <Server className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Koneksi Backend Python FastAPI &amp; Model <span className="font-mono text-sm">rfm_kmeans_model.joblib</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Status:{' '}
                <strong className="font-medium text-[#0F172A]">
                  {backendHealth?.pythonReachable
                    ? backendHealth.joblibLoaded
                      ? 'Terhubung ke FastAPI · Model joblib aktif'
                      : 'Terhubung ke FastAPI · Model joblib belum diunggah'
                    : 'Backend FastAPI belum terhubung (menggunakan endpoint lokal / TypeScript pipeline)'}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {backendHealth?.pythonReachable && (
              <>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload .joblib</span>
                  <input
                    type="file"
                    accept=".joblib"
                    disabled={isLoading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onUploadJoblib(f);
                      e.target.value = '';
                    }}
                    className="sr-only"
                  />
                </label>
                {backendHealth.joblibLoaded && (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={onLoadFromBackendBundle}
                    className="px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-medium hover:bg-[#0D5D56] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Muat Bundle dari FastAPI
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="url"
            value={apiUrlInput}
            onChange={(e) => setApiUrlInput(e.target.value)}
            placeholder="URL Backend FastAPI (contoh: http://localhost:8000 atau https://api-anda.onrender.com)"
            className="flex-1 px-3.5 py-2.5 text-xs font-mono border border-slate-200 rounded-xl bg-[#FAFAFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
          />
          <button
            type="button"
            onClick={handleSaveApiUrl}
            className="px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            Simpan &amp; Cek Koneksi
          </button>
        </div>
      </div>

      {/* Upload & Dataset Control Bar */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
        <div className="flex items-start gap-3.5">
          <div className="h-10 w-10 rounded-xl bg-emerald-50/80 text-[#0F766E] flex items-center justify-center shrink-0">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              {inspection ? inspection.fileName : 'Belum Ada Dataset Diunggah'}
            </h2>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {inspection
                ? `Sheet "${inspection.sheetName}" · ${formatFileSize(inspection.fileSizeBytes)} · ${formatNumber(inspection.totalRows)} baris × ${inspection.totalColumns} kolom`
                : 'Unggah file Online Retail (.xlsx / .csv) untuk memulai analisis.'}
            </p>
            {isLoading && loadingMessage && (
              <p className="mt-1.5 text-xs font-medium text-[#0F766E]">{loadingMessage}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap">
            <Upload className="h-4 w-4" />
            <span>Unggah Excel / CSV Transaksi</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              disabled={isLoading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFileSelected(file);
                e.target.value = '';
              }}
              className="sr-only"
            />
          </label>

          {rawRows.length > 0 && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onRerunPreprocessing}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F766E] text-white text-xs font-medium hover:bg-[#0D5D56] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="h-4 w-4" />
              <span>Mulai / Jalankan Ulang Analisis</span>
            </button>
          )}

          {inspection && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onResetDataset}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {inspection && (
        <>
          {/* Audit Missing Values & Quality Issues */}
          {inspection.columnStats.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
                <h3 className="font-display text-base font-semibold text-[#0F172A]">
                  Pemeriksaan Data Kosong (Missing Values)
                </h3>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Audit kelengkapan 8 kolom utama dataset mentah
                </p>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2.5 pr-3 font-semibold">Kolom</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Terisi</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Kosong</th>
                        <th className="py-2.5 pl-3 font-semibold text-right">% Kosong</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {inspection.columnStats.map((col) => (
                        <tr key={col.column} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 pr-3 font-mono font-medium text-[#0F172A]">
                            {col.column}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {formatNumber(col.nonNullCount)}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                              col.missingCount > 0 ? 'text-amber-700 font-semibold' : 'text-slate-500'
                            }`}
                          >
                            {formatNumber(col.missingCount)}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-600">
                            {formatPercentage(col.missingPercentage, 2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-2xl p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">
                    Pemeriksaan Duplikasi, Pembatalan &amp; Kode Non-Produk
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Deteksi baris yang wajib dibersihkan sesuai aturan notebook
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#FAFAFB]">
                    <div className="text-slate-500">Data Duplikat</div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span className="font-display text-lg font-semibold tabular-nums text-[#0F172A]">
                        {formatNumber(inspection.duplicateRowsCount)}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatPercentage((inspection.duplicateRowsCount / Math.max(1, inspection.totalRows)) * 100, 2)}
                      </span>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FAFAFB]">
                    <div className="text-slate-500">Pembatalan (C)</div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span className="font-display text-lg font-semibold tabular-nums text-[#0F172A]">
                        {formatNumber(inspection.cancelledInvoicesCount)}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatPercentage((inspection.cancelledInvoicesCount / Math.max(1, inspection.totalRows)) * 100, 2)}
                      </span>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FAFAFB]">
                    <div className="text-slate-500">Kode Non-Produk</div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span className="font-display text-lg font-semibold tabular-nums text-[#0F172A]">
                        {formatNumber(inspection.nonProductCodeCount)}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatPercentage((inspection.nonProductCodeCount / Math.max(1, inspection.totalRows)) * 100, 2)}
                      </span>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FAFAFB]">
                    <div className="text-slate-500">Quantity &le; 0</div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span className="font-display text-lg font-semibold tabular-nums text-[#0F172A]">
                        {formatNumber(inspection.nonPositiveQuantityCount)}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatPercentage((inspection.nonPositiveQuantityCount / Math.max(1, inspection.totalRows)) * 100, 2)}
                      </span>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FAFAFB]">
                    <div className="text-slate-500">UnitPrice &le; 0</div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span className="font-display text-lg font-semibold tabular-nums text-[#0F172A]">
                        {formatNumber(inspection.nonPositivePriceCount)}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatPercentage((inspection.nonPositivePriceCount / Math.max(1, inspection.totalRows)) * 100, 2)}
                      </span>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#FAFAFB]">
                    <div className="text-slate-500">Tanggal Tidak Valid</div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span className="font-display text-lg font-semibold tabular-nums text-[#0F172A]">
                        {formatNumber(inspection.invalidDateCount)}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatPercentage((inspection.invalidDateCount / Math.max(1, inspection.totalRows)) * 100, 2)}
                      </span>
                    </div>
                  </div>
                </div>

                <dl className="divide-y divide-slate-100 text-xs">
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500">Invoice Unik / Produk Unik / Negara</dt>
                    <dd className="font-mono tabular-nums text-[#0F172A]">
                      {formatNumber(inspection.numericSummary.uniqueInvoices)} ·{' '}
                      {formatNumber(inspection.numericSummary.uniqueProducts)} ·{' '}
                      {formatNumber(inspection.numericSummary.uniqueCountries)}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500">Rentang Tanggal Transaksi</dt>
                    <dd className="font-mono tabular-nums text-[#0F172A]">
                      {formatDateShort(inspection.numericSummary.minDate)} –{' '}
                      {formatDateShort(inspection.numericSummary.maxDate)}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          )}

          {/* Before & After Preprocessing Summary */}
          {prep && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">
                    Ringkasan Data Sebelum &amp; Sesudah Cleaning
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    Waktu pemrosesan: {prep.processingTimeMs} ms · Tanggal Snapshot RFM:{' '}
                    <span className="font-mono font-medium text-[#0F172A]">
                      {formatDateShort(prep.snapshotDateIso)}
                    </span>
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{formatNumber(prep.uniqueCustomers)} Pelanggan Unik Terbentuk</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-4 font-semibold">Tahap Pembersihan Data</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Baris Tersisa</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Baris Dihapus</th>
                      <th className="py-2.5 pl-4 font-semibold text-right">Retensi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-3 pr-4 font-medium text-[#0F172A]">
                        0. Dataset Mentah (Sebelum Cleaning)
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.rawRowCount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-400">
                        0
                      </td>
                      <td className="py-3 pl-4 text-right font-mono tabular-nums">100.0%</td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-slate-700">
                        1. Menghapus baris dengan CustomerID kosong
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.afterDropMissingCustomer)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                        -{formatNumber(prep.removedMissingCustomer)}
                      </td>
                      <td className="py-3 pl-4 text-right font-mono tabular-nums">
                        {formatPercentage((prep.afterDropMissingCustomer / prep.rawRowCount) * 100)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-slate-700">2. Menghapus data duplikat</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.afterDeduplication)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                        -{formatNumber(prep.removedDuplicates)}
                      </td>
                      <td className="py-3 pl-4 text-right font-mono tabular-nums">
                        {formatPercentage((prep.afterDeduplication / prep.rawRowCount) * 100)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-slate-700">
                        3. Menghapus transaksi pembatalan (InvoiceNo awalan &apos;C&apos;)
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.afterRemoveCancellations)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                        -{formatNumber(prep.removedCancellations)}
                      </td>
                      <td className="py-3 pl-4 text-right font-mono tabular-nums">
                        {formatPercentage((prep.afterRemoveCancellations / prep.rawRowCount) * 100)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-slate-700">
                        4. Menghapus transaksi dengan Quantity &le; 0
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.afterPositiveQuantity)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                        -{formatNumber(prep.removedNonPositiveQuantity)}
                      </td>
                      <td className="py-3 pl-4 text-right font-mono tabular-nums">
                        {formatPercentage((prep.afterPositiveQuantity / prep.rawRowCount) * 100)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-slate-700">
                        5. Menghapus transaksi dengan UnitPrice &le; 0
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.afterPositivePrice)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                        -{formatNumber(prep.removedNonPositivePrice)}
                      </td>
                      <td className="py-3 pl-4 text-right font-mono tabular-nums">
                        {formatPercentage((prep.afterPositivePrice / prep.rawRowCount) * 100)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 pr-4 text-slate-700">
                        6. Menghapus kode non-produk (POST, DOT, M, BANK CHARGES, C2, CRUK, S, AMAZONFEE, B, D, m)
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.afterRemoveNonProductCodes)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                        -{formatNumber(prep.removedNonProductCodes)}
                      </td>
                      <td className="py-3 pl-4 text-right font-mono tabular-nums">
                        {formatPercentage((prep.afterRemoveNonProductCodes / prep.rawRowCount) * 100)}
                      </td>
                    </tr>
                    <tr className="bg-emerald-50/40 font-semibold text-[#0F172A]">
                      <td className="py-3 pr-4">
                        7. Dataset Bersih Final (Sesudah Cleaning &amp; Validasi Tanggal)
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatNumber(prep.finalCleanTransactions)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        -{formatNumber(prep.removedInvalidDates)}
                      </td>
                      <td className="py-3 pl-4 text-right font-mono tabular-nums text-[#0F766E]">
                        {formatPercentage((prep.finalCleanTransactions / prep.rawRowCount) * 100)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Raw Dataset Preview Table */}
          {rawRows.length > 0 && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">
                    Preview Dataset Mentah
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    Menampilkan maksimal 500 baris hasil pencarian dari total{' '}
                    {formatNumber(rawRows.length)} baris
                  </p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={previewSearch}
                    onChange={(e) => {
                      setPreviewSearch(e.target.value);
                      setPreviewPage(1);
                    }}
                    placeholder="Cari Invoice, SKU, CustomerID..."
                    className="w-full pl-9 pr-3.5 py-2 text-xs border border-slate-200 rounded-xl bg-[#FAFAFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="overflow-x-auto border-y border-slate-200/80">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#FAFAFB] border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">#</th>
                      <th className="py-2.5 px-3 font-semibold">InvoiceNo</th>
                      <th className="py-2.5 px-3 font-semibold">StockCode</th>
                      <th className="py-2.5 px-3 font-semibold">Description</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Quantity</th>
                      <th className="py-2.5 px-3 font-semibold">InvoiceDate</th>
                      <th className="py-2.5 px-3 font-semibold text-right">UnitPrice</th>
                      <th className="py-2.5 px-3 font-semibold">CustomerID</th>
                      <th className="py-2.5 px-3 font-semibold">Country</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentPreviewSlice.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-slate-500">
                          <div className="inline-flex items-center gap-2">
                            <AlertCircle className="h-4 w-4" />
                            <span>Tidak ada baris yang cocok.</span>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      currentPreviewSlice.map((row) => (
                        <tr key={row.rowIndex} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-3 font-mono text-slate-400 tabular-nums">
                            {row.rowIndex}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[#0F172A]">
                            {row.InvoiceNo || <span className="text-amber-600">NULL</span>}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-700">{row.StockCode}</td>
                          <td className="py-2.5 px-3 text-slate-700 max-w-[220px] truncate">
                            {row.Description || <span className="text-amber-600">NULL</span>}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {row.Quantity ?? <span className="text-amber-600">NULL</span>}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                            {row.InvoiceDate ? row.InvoiceDate.slice(0, 16).replace('T', ' ') : '-'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {row.UnitPrice !== null ? row.UnitPrice.toFixed(2) : 'NULL'}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-700">
                            {row.CustomerID || <span className="text-amber-600">Kosong</span>}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{row.Country}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="tabular-nums">
                  Halaman {previewPage} dari {totalPreviewPages} ({formatNumber(filteredPreview.length)} baris)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={previewPage <= 1}
                    onClick={() => setPreviewPage((p) => Math.max(1, p - 1))}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                  >
                    Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={previewPage >= totalPreviewPages}
                    onClick={() => setPreviewPage((p) => Math.min(totalPreviewPages, p + 1))}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                  >
                    Berikutnya
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
