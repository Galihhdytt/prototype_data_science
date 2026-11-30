import { useState, type DragEvent } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, FileSpreadsheet, Server, Upload } from 'lucide-react';
import type { BackendHealthStatus } from '../../services/mlApiService.ts';

interface EmptyDatasetPromptProps {
  pageName?: string;
  backendHealth: BackendHealthStatus | null;
  onFileSelected: (file: File) => void;
  onLoadFromBackendBundle: () => void;
  onGoToDatasetPage?: () => void;
  isLoading: boolean;
}

const REQUIRED_COLS = [
  'InvoiceNo',
  'StockCode',
  'Description',
  'Quantity',
  'InvoiceDate',
  'UnitPrice',
  'CustomerID',
  'Country',
];

export function EmptyDatasetPrompt({
  pageName,
  backendHealth,
  onFileSelected,
  onLoadFromBackendBundle,
  onGoToDatasetPage,
  isLoading,
}: EmptyDatasetPromptProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  const joblibReady = Boolean(backendHealth?.pythonReachable && backendHealth?.joblibLoaded);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Model Joblib Status Notice */}
      <div className="bg-gradient-to-r from-white via-white to-blue-50/75 border border-[#D5E2F5] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
        <div className="flex items-start gap-3.5">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#2563EB] to-[#3B82F6] text-white shadow-xs flex items-center justify-center shrink-0">
            <Server className="h-4 w-4" />
          </div>
          <div className="text-xs space-y-1">
            <div className="font-semibold text-[#1B2A4A]">
              Status Model Bundle Notebook (<span className="font-mono">model/rfm_kmeans_model.joblib</span>)
            </div>
            {joblibReady ? (
              <p className="text-[#0D9488] font-medium">
                Backend Python FastAPI terhubung dan model <span className="font-mono">rfm_kmeans_model.joblib</span> siap digunakan.
              </p>
            ) : (
              <p className="text-slate-600 leading-relaxed">
                Model <span className="font-mono text-[#1B2A4A]">rfm_kmeans_model.joblib</span> belum tersedia atau backend Python FastAPI belum terhubung. Muat bundle dari backend atau unggah dataset <span className="font-mono text-[#1B2A4A]">Online Retail.xlsx</span> secara langsung.
              </p>
            )}
          </div>
        </div>
        {joblibReady && (
          <button
            type="button"
            disabled={isLoading}
            onClick={onLoadFromBackendBundle}
            className="px-4 py-2 rounded-xl bg-[#0D9488] text-white text-xs font-medium hover:bg-[#0F766E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Muat Hasil Model Bundle
          </button>
        )}
      </div>

      {/* Main Upload Surface */}
      <div className="overflow-hidden bg-white/95 border border-[#D5E2F5] rounded-2xl shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#0D9488]" />
        <div className="p-6 sm:p-9">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold text-[#0D9488]">
              Workspace Siap{pageName ? ` · ${pageName}` : ''}
            </div>
            <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1B2A4A] [text-wrap:balance]">
              Unggah Dataset Online Retail
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Jalankan pembersihan transaksi, perhitungan skor Recency–Frequency–Monetary, dan segmentasi pelanggan K-Means (k=4) secara menyeluruh.
            </p>
          </div>

          {/* Dropzone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`mt-7 rounded-2xl border border-dashed p-8 sm:p-10 text-center transition-all duration-150 ${
              isDragging
                ? 'border-[#2563EB] bg-blue-50/80'
                : 'border-blue-300/70 bg-gradient-to-br from-[#F4F8FF] via-[#F5FAFC] to-[#EFFAF7] hover:border-[#2563EB]'
            }`}
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-white shadow-sm">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div className="mt-4 text-sm font-semibold text-[#1B2A4A]">
              Tarik dan lepaskan file Online Retail (.xlsx / .csv) di sini
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Mendukung file mentah transaksi Excel maupun CSV standar
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0D9488] text-white text-sm font-medium hover:from-[#1D4ED8] hover:to-[#0F766E] transition-all cursor-pointer shadow-xs">
                <Upload className="h-4 w-4" />
                <span>{isLoading ? 'Memproses...' : 'Unggah Online Retail (.xlsx/.csv)'}</span>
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

              {onGoToDatasetPage && (
                <button
                  type="button"
                  onClick={onGoToDatasetPage}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-blue-200/90 bg-white text-sm font-medium text-[#1B2A4A] hover:bg-blue-50/60 hover:border-blue-300 transition-colors cursor-pointer"
                >
                  <span>Pengaturan &amp; Koneksi Backend</span>
                  <ArrowRight className="h-4 w-4 text-[#2563EB]" />
                </button>
              )}
            </div>
          </div>

          {/* Methodology Specs */}
          <div className="mt-8 pt-6 border-t border-[#E6EEF8] grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h3 className="text-xs font-semibold text-[#1B2A4A]">
              Atribut Wajib Dataset Online Retail
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-y-2 gap-x-4 text-xs text-slate-600 font-mono">
              {REQUIRED_COLS.map((col) => (
                <div key={col} className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#0D9488] shrink-0" />
                  <span>{col}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-[#1B2A4A]">
              Pipeline Resmi Notebook
            </h3>
            <ol className="mt-3 space-y-1.5 text-xs text-slate-600 leading-relaxed">
              <li>1. Cleaning: hapus CustomerID kosong, duplikat, pembatalan C, Qty/Price &le; 0, dan 11 kode non-produk.</li>
              <li>2. Hitung RFM dengan snapshot <span className="font-mono text-[#1B2A4A]">max_date + 1 hari</span>.</li>
              <li>3. <span className="font-mono text-[#1B2A4A]">np.log1p(R, F, M) → StandardScaler → K-Means (k=4, k-means++, n_init=10, seed=42)</span>.</li>
              <li>4. Proyeksi PCA 2 komponen, statistik kuartil segmen, dan evaluasi Silhouette, DBI, serta ARI.</li>
            </ol>
          </div>
        </div>

        {!joblibReady && (
          <div className="mt-6 pt-4 border-t border-[#E6EEF8] flex items-start gap-2.5 text-xs text-slate-500">
            <AlertCircle className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
            <span>
              Untuk menjalankan file <span className="font-mono text-[#1B2A4A]">model/rfm_kmeans_model.joblib</span> secara langsung, jalankan backend Python di folder <span className="font-mono text-[#1B2A4A]">python_backend/</span> lalu hubungkan URL-nya di menu Dataset Management.
            </span>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
