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
    <header className="sticky top-0 z-30 bg-white/88 backdrop-blur-md border-b border-[#D5E2F5]">
      <div className="h-[3px] w-full bg-gradient-to-r from-[#2563EB] via-[#0EA5E9] to-[#0D9488]" />
      <div className="px-4 sm:px-6 lg:px-8 py-3.5 max-w-[1440px] mx-auto flex items-center justify-between gap-6">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="lg:hidden p-2 -ml-2 rounded-xl text-slate-600 hover:text-[#1B2A4A] hover:bg-blue-50 transition-colors"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap overflow-hidden">
              <span className="font-semibold text-[#2563EB]">CustomerInsight</span>
              <span aria-hidden="true" className="text-slate-300">/</span>
              <span className="truncate text-slate-600">{title}</span>
              {activePage === 'customer-detail' && selectedCustomerId && (
                <>
                  <span aria-hidden="true" className="text-slate-300">/</span>
                  <span className="font-mono text-[#1B2A4A] font-medium">#{selectedCustomerId}</span>
                </>
              )}
              {hasData && (
                <>
                  <span className="hidden sm:inline text-slate-300" aria-hidden="true">·</span>
                  <span className="hidden sm:inline tabular-nums text-blue-700 font-medium">
                    {customerCount.toLocaleString('id-ID')} pelanggan
                  </span>
                  <span className="hidden md:inline text-slate-300" aria-hidden="true">·</span>
                  <span className="hidden md:inline tabular-nums text-teal-700 font-medium">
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
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#1B2A4A] truncate mt-0.5">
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-blue-200/80 bg-blue-50/50 text-xs font-medium text-[#1E40AF] hover:bg-blue-100/70 hover:border-blue-300 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <Download className="h-3.5 w-3.5 text-[#2563EB]" />
                <span className="hidden sm:inline">Download CSV</span>
                <span className="sm:hidden">CSV</span>
              </button>
              <button
                type="button"
                onClick={onExportReport}
                className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-teal-200/80 bg-teal-50/50 text-xs font-medium text-[#0F766E] hover:bg-teal-100/70 hover:border-teal-300 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
              >
                <FileText className="h-3.5 w-3.5 text-[#0D9488]" />
                <span>Laporan Ringkasan</span>
              </button>
              <button
                type="button"
                onClick={onResetDataset}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCE5F2] bg-white text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Reset</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onTriggerUpload}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0D9488] text-white text-xs sm:text-sm font-medium hover:from-[#1D4ED8] hover:to-[#0F766E] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{hasData ? 'Ganti Dataset' : 'Upload Dataset'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
