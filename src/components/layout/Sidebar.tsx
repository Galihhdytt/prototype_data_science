import {
  BarChart3,
  CheckSquare,
  Database,
  Layers,
  LayoutDashboard,
  Megaphone,
  PieChart,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { PageId } from '../../types/analytics.ts';
import { formatDateShort } from '../../utils/formatters.ts';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  hasData: boolean;
  fileName: string | null;
  snapshotDateIso: string | null;
  processingTimeMs: number | null;
  backendStatusLabel: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  icon: typeof LayoutDashboard;
  requiresData?: boolean;
}> = [
  { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'dataset', label: 'Dataset Management', icon: Database },
  { id: 'rfm', label: 'RFM Analysis', icon: BarChart3, requiresData: true },
  { id: 'segmentation', label: 'Customer Segmentation', icon: Users, requiresData: true },
  { id: 'customer-detail', label: 'Customer Detail', icon: UserCheck, requiresData: true },
  { id: 'segments', label: 'Segment Analysis', icon: PieChart, requiresData: true },
  { id: 'recommendations', label: 'Marketing Strategy', icon: Megaphone, requiresData: true },
  { id: 'evaluation', label: 'Model Evaluation', icon: CheckSquare, requiresData: true },
];

export function Sidebar({
  activePage,
  onNavigate,
  hasData,
  fileName,
  snapshotDateIso,
  processingTimeMs,
  backendStatusLabel,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (id: PageId) => {
    onNavigate(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#162B4D] text-slate-100 select-none">
      {/* Brand Block */}
      <div className="flex items-center justify-between px-6 py-6 border-b border-[#243E68]">
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-lg cursor-pointer group"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-white shadow-sm transition-transform duration-150 group-hover:scale-[1.03]">
            <Layers className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap leading-none">
              CustomerInsight
            </div>
            <div className="mt-1 text-[11px] font-medium text-sky-200/80 whitespace-nowrap">
              RFM &amp; K-Means Suite
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Navigasi Utama" className="flex-1 overflow-y-auto px-3.5 py-5 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          const isMuted = Boolean(item.requiresData && !hasData);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#0D9488] text-white font-semibold shadow-sm'
                  : isMuted
                  ? 'text-slate-400/80 font-medium hover:text-slate-200 hover:bg-white/5'
                  : 'text-slate-200/90 font-medium hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  isActive ? 'text-white' : isMuted ? 'text-slate-400/70' : 'text-sky-300/80'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Workspace Status Summary */}
      <div className="px-5 py-4 border-t border-[#243E68] bg-[#11223E] text-[11px] text-slate-300 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">Dataset</span>
          <span className="text-white font-medium truncate max-w-[140px]">
            {fileName ? fileName : 'Belum diunggah'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">Snapshot</span>
          <span className="text-sky-200 font-mono tabular-nums">
            {snapshotDateIso ? formatDateShort(snapshotDateIso) : '—'}
          </span>
        </div>
        {processingTimeMs !== null && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-400">Waktu Proses</span>
            <span className="text-sky-200 font-mono tabular-nums">{processingTimeMs} ms</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">Engine</span>
          <span className="text-teal-300 font-medium truncate max-w-[140px]">
            {backendStatusLabel}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 border-r border-[#243E68] bg-[#162B4D]">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
