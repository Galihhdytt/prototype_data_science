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
  recommendations: 'Marketing Strategy',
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
    <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
      <div className="px-4 sm:px-6 lg:px-8 py-3.5 max-w-[1440px] mx-auto flex items-center justify-between gap-6">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="lg:hidden p-2 -ml-2 rounded-xl text-slate-600 hover:text-[#0F172A] hover:bg-slate-100 transition-colors"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap overflow-hidden">
              <span className="font-medium text-slate-600">CustomerInsight</span>
              <span aria-hidden="true" className="text-slate-300">/</span>
              <span className="truncate">{title}</span>
              {activePage === 'customer-detail' && selectedCustomerId && (
                <>
                  <span aria-hidden="true" className="text-slate-300">/</span>
                  <span className="font-mono text-[#0F172A] font-medium">#{selectedCustomerId}</span>
                </>
              )}
              {hasData && (
                <>
                  <span className="hidden sm:inline text-slate-300" aria-hidden="true">·</span>
                  <span className="hidden sm:inline tabular-nums">
                    {customerCount.toLocaleString('id-ID')} pelanggan
                  </span>
                  <span className="hidden md:inline text-slate-300" aria-hidden="true">·</span>
                  <span className="hidden md:inline tabular-nums">
                    {transactionCount.toLocaleString('id-ID')} transaksi
                  </span>
                  {snapshotDateIso && (
                    <>
                      <span className="hidden xl:inline text-slate-300" aria-hidden="true">·</span>
                      <span className="hidden xl:inline tabular-nums">
                        Snapshot {formatDateShort(snapshotDateIso)}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A] truncate mt-0.5">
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200/90 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F172A] hover:border-slate-300 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                <span className="hidden sm:inline">Download CSV</span>
                <span className="sm:hidden">CSV</span>
              </button>
              <button
                type="button"
                onClick={onExportReport}
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200/90 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F172A] hover:border-slate-300 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              >
                <FileText className="h-3.5 w-3.5 text-slate-500" />
                <span>Laporan Ringkasan</span>
              </button>
              <button
                type="button"
                onClick={onResetDataset}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200/90 bg-white text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Reset</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onTriggerUpload}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs sm:text-sm font-medium hover:bg-slate-800 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{hasData ? 'Ganti Dataset' : 'Upload Dataset'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
