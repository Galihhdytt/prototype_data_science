import { useState, type DragEvent } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, FileSpreadsheet, Server, Upload } from 'lucide-react';
import type { BackendHealthStatus } from '../../services/mlApiService.ts';

interface EmptyDatasetPromptProps {
  pageName?: string;
  backendHealth: BackendHealthStatus | null;
  onFileSelected: (file: File) => void;
  onCsvResultSelected: (file: File) => void;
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
  onCsvResultSelected,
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
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Model Joblib Status Notice */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
            <Server className="h-4 w-4" />
          </div>
          <div className="text-xs space-y-1">
            <div className="font-semibold text-[#111827]">
              Status Model Bundle Notebook (`model/rfm_kmeans_model.joblib`)
            </div>
            {joblibReady ? (
              <p className="text-emerald-700">
                Backend Python FastAPI terhubung dan model <span className="font-mono">rfm_kmeans_model.joblib</span> siap digunakan.
              </p>
            ) : (
              <p className="text-slate-600 leading-relaxed">
                Model <span className="font-mono text-slate-800">rfm_kmeans_model.joblib</span> belum tersedia atau backend Python FastAPI belum terhubung. Aplikasi tidak menggunakan hasil simulasi/dummy—silakan muat bundle dari backend, unggah <span className="font-mono text-slate-800">hasil_segmentasi.csv</span>, atau unggah dataset <span className="font-mono text-slate-800">Online Retail.xlsx</span> secara langsung.
              </p>
            )}
          </div>
        </div>
        {joblibReady && (
          <button
            type="button"
            disabled={isLoading}
            onClick={onLoadFromBackendBundle}
            className="px-4 py-2 rounded-lg bg-[#10B981] text-white text-xs font-medium hover:bg-emerald-600 transition-colors shrink-0 cursor-pointer"
          >
            Muat Hasil Model Bundle
          </button>
        )}
      </div>

      {/* Main Upload Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="max-w-2xl">
          <div className="text-xs font-medium text-[#2563EB]">
            Data Belum Dimuat{pageName ? ` · ${pageName}` : ''}
          </div>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#111827] [text-wrap:balance]">
            Unggah Dataset Online Retail atau Hasil Segmentasi Notebook
          </h2>
          <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
            Seluruh metrik, grafik PCA, boxplot segmen, evaluasi model, dan strategi pemasaran di
            CustomerInsight dihitung 100% dari data aktual sesuai metodologi{' '}
            <span className="font-mono text-slate-800">SegmentasiPelanggan_RFM_Clustering.ipynb</span>.
          </p>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`mt-6 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
            isDragging
              ? 'border-[#2563EB] bg-blue-50/60'
              : 'border-slate-300 bg-slate-50/70 hover:border-slate-400'
          }`}
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white border border-slate-200 text-[#2563EB]">
            <FileSpreadsheet className="h-6 w-6" />
          </div>
          <div className="mt-4 text-sm font-semibold text-[#111827]">
            Tarik dan lepaskan file Online Retail (.xlsx / .csv) di sini
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Mendukung file mentah transaksi Excel/CSV atau file hasil segmentasi notebook (`hasil_segmentasi.csv`)
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700 transition-colors cursor-pointer">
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

            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer">
              <Upload className="h-4 w-4 text-slate-500" />
              <span>Muat hasil_segmentasi.csv</span>
              <input
                type="file"
                accept=".csv"
                disabled={isLoading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onCsvResultSelected(file);
                  e.target.value = '';
                }}
                className="sr-only"
              />
            </label>

            {onGoToDatasetPage && (
              <button
                type="button"
                onClick={onGoToDatasetPage}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span>Pengaturan & Koneksi Backend</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Methodology Specs */}
        <div className="mt-6 pt-6 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-xs font-semibold text-slate-700">
              Atribut Wajib Dataset Online Retail
            </h3>
            <div className="mt-2.5 grid grid-cols-2 gap-y-1.5 gap-x-4 text-xs text-slate-600 font-mono">
              {REQUIRED_COLS.map((col) => (
                <div key={col} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
                  <span>{col}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="text-xs font-semibold text-slate-700">
              Pipeline Resmi Notebook Terbaru
            </h3>
            <ol className="mt-2.5 space-y-1 text-xs text-slate-600">
              <li>1. Cleaning: hapus CustomerID kosong, duplikat, pembatalan C, Qty/Price &le; 0, dan 11 kode non-produk.</li>
              <li>2. Hitung RFM dengan snapshot <span className="font-mono">max_date + 1 hari</span>.</li>
              <li>3. <span className="font-mono">np.log1p(R, F, M) → StandardScaler → K-Means (k=4, k-means++, n_init=10, seed=42)</span>.</li>
              <li>4. Proyeksi PCA 2 komponen, boxplot segmen, dan evaluasi Silhouette, DBI, serta ARI.</li>
            </ol>
          </div>
        </div>

        {!joblibReady && (
          <div className="mt-5 pt-4 border-t border-slate-100 flex items-start gap-2 text-[11px] text-slate-500">
            <AlertCircle className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
            <span>
              Untuk menjalankan file <span className="font-mono">model/rfm_kmeans_model.joblib</span> secara langsung, jalankan backend Python di folder <span className="font-mono">python_backend/</span> lalu hubungkan URL-nya di menu Dataset Management.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
