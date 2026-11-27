import { Download, FileText, Menu, RotateCcw, Upload } from 'lucide-react';
import type { PageId } from '../../types/analytics.ts';
import { formatDateShort } from '../../utils/formatters.ts';

interface HeaderProps {
  activePage: PageId;
  hasData: boolean;
  customerCount: number;
  transactionCount: number;
  snapshotDateIso: string | null;
  selectedCustomerId: string | null;
  onOpenMobileMenu: () => void;
  onTriggerUpload: () => void;
  onExportCsv: () => void;
  onExportReport: () => void;
  onResetDataset: () => void;
}

const PAGE_TITLES: Record<PageId, string> = {
  overview: 'Dashboard Overview',
  dataset: 'Dataset Management',
  rfm: 'RFM Analysis',
  segmentation: 'Customer Segmentation',
  'customer-detail': 'Customer Detail',
  segments: 'Segment Analysis',
  recommendations: 'Marketing Recommendation',
  evaluation: 'Model Evaluation',
};

export function Header({
  activePage,
  hasData,
  customerCount,
  transactionCount,
  snapshotDateIso,
  selectedCustomerId,
  onOpenMobileMenu,
  onTriggerUpload,
  onExportCsv,
  onExportReport,
  onResetDataset,
}: HeaderProps) {
  const title = PAGE_TITLES[activePage];

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
      <div className="px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap overflow-hidden">
              <span>CustomerInsight</span>
              <span aria-hidden="true">/</span>
              <span className="truncate">{title}</span>
              {activePage === 'customer-detail' && selectedCustomerId && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="font-mono text-slate-700">ID {selectedCustomerId}</span>
                </>
              )}
              {hasData && (
                <>
                  <span className="hidden sm:inline" aria-hidden="true">·</span>
                  <span className="hidden sm:inline tabular-nums">
                    {customerCount.toLocaleString('id-ID')} pelanggan
                  </span>
                  <span className="hidden md:inline" aria-hidden="true">·</span>
                  <span className="hidden md:inline tabular-nums">
                    {transactionCount.toLocaleString('id-ID')} transaksi
                  </span>
                  {snapshotDateIso && (
                    <>
                      <span className="hidden xl:inline" aria-hidden="true">·</span>
                      <span className="hidden xl:inline">
                        Snapshot {formatDateShort(snapshotDateIso)}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#111827] truncate">
              {title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasData && (
            <>
              <button
                type="button"
                onClick={onExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#111827] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                <span className="hidden sm:inline">Download CSV</span>
                <span className="sm:hidden">CSV</span>
              </button>
              <button
                type="button"
                onClick={onExportReport}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#111827] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5 text-slate-500" />
                <span>Laporan Ringkasan</span>
              </button>
              <button
                type="button"
                onClick={onResetDataset}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Reset</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onTriggerUpload}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] text-white text-xs sm:text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            <span>{hasData ? 'Ganti Dataset' : 'Upload Dataset'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
