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
  { id: 'recommendations', label: 'Marketing Recommendation', icon: Megaphone, requiresData: true },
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
    <div className="flex h-full flex-col bg-[#111827] text-slate-200 select-none">
      {/* Brand Block */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800">
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg cursor-pointer"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white">
            <Layers className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight text-white whitespace-nowrap">
              CustomerInsight
            </div>
            <div className="text-xs text-slate-400 whitespace-nowrap">
              RFM & K-Means (k=4)
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Navigasi Utama" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          const isMuted = Boolean(item.requiresData && !hasData);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                isActive
                  ? 'bg-[#2563EB] text-white'
                  : isMuted
                  ? 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/60'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Workspace Status Summary */}
      <div className="px-4 py-4 border-t border-slate-800 text-xs text-slate-400 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Dataset</span>
          <span className="text-slate-200 font-medium truncate max-w-[145px]">
            {fileName ? fileName : 'Belum diunggah'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Snapshot</span>
          <span className="text-slate-300 font-mono">
            {snapshotDateIso ? formatDateShort(snapshotDateIso) : '-'}
          </span>
        </div>
        {processingTimeMs !== null && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-500">Waktu Proses</span>
            <span className="text-slate-300 font-mono tabular-nums">{processingTimeMs} ms</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-500">Backend</span>
          <span className="text-slate-300 truncate max-w-[145px]">{backendStatusLabel}</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 border-r border-slate-800 bg-[#111827]">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-xl z-10">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
