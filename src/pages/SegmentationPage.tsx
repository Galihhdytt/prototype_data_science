import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { PcaScatterChart } from '../components/charts/SegmentCharts.tsx';
import type { AnalyticsWorkspace, SegmentLabel } from '../types/analytics.ts';
import {
  exportSegmentedCustomersToCsv,
  formatCurrency,
  formatNumber,
  getSegmentBadgeStyle,
  SEGMENT_ORDER,
} from '../utils/formatters.ts';

interface SegmentationPageProps {
  workspace: AnalyticsWorkspace;
  segmentFilter: SegmentLabel | 'ALL';
  onChangeSegmentFilter: (filter: SegmentLabel | 'ALL') => void;
  onSelectCustomer: (customerId: string) => void;
}

export function SegmentationPage({
  workspace,
  segmentFilter,
  onChangeSegmentFilter,
  onSelectCustomer,
}: SegmentationPageProps) {
  const { segmentedCustomers, mlMetadata } = workspace;
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return segmentedCustomers.filter((c) => {
      if (segmentFilter !== 'ALL' && c.segmentLabel !== segmentFilter) return false;
      if (!q) return true;
      return (
        c.customerId.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.segmentLabel.toLowerCase().includes(q)
      );
    });
  }, [segmentedCustomers, segmentFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const slice = filtered.slice((page - 1) * pageSize, page * pageSize);

  const var1 = (mlMetadata.pcaExplainedVarianceRatio[0] * 100).toFixed(1);
  const var2 = (mlMetadata.pcaExplainedVarianceRatio[1] * 100).toFixed(1);

  return (
    <div className="space-y-6">
      {/* PCA Scatter Visualization */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Proyeksi PCA 2 Komponen Cluster K-Means (k=4)
            </h2>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              Explained Variance: PC1 ({var1}%) · PC2 ({var2}%) · Inertia {mlMetadata.inertia.toFixed(2)}
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {mlMetadata.initMethod} · n_init={mlMetadata.nInit} · seed={mlMetadata.randomState}
          </span>
        </div>
        <PcaScatterChart customers={segmentedCustomers} profiles={mlMetadata.clusterProfiles} />
      </div>

      {/* Filter & Customer Segmentation Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100/80 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => {
                onChangeSegmentFilter('ALL');
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 whitespace-nowrap cursor-pointer ${
                segmentFilter === 'ALL'
                  ? 'bg-white text-[#0F172A] shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              Semua ({formatNumber(segmentedCustomers.length)})
            </button>
            {SEGMENT_ORDER.map((label) => {
              const prof = mlMetadata.clusterProfiles.find((p) => p.segmentLabel === label);
              const count = prof?.customerCount ?? 0;
              const active = segmentFilter === label;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    onChangeSegmentFilter(label);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-[#0F172A] shadow-xs font-semibold'
                      : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {label} ({formatNumber(count)})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari CustomerID / Negara..."
                className="w-full pl-9 pr-3.5 py-2 text-xs border border-slate-200 rounded-xl bg-[#FAFAFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                exportSegmentedCustomersToCsv(
                  filtered,
                  segmentFilter === 'ALL'
                    ? 'hasil_segmentasi.csv'
                    : `hasil_segmentasi_${segmentFilter.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.csv`
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border-y border-slate-200/80">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAFAFB] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-3 px-3 font-semibold">CustomerID</th>
                <th className="py-3 px-3 font-semibold">Negara</th>
                <th className="py-3 px-3 font-semibold text-right">Recency</th>
                <th className="py-3 px-3 font-semibold text-right">Frequency</th>
                <th className="py-3 px-3 font-semibold text-right">Monetary</th>
                <th className="py-3 px-3 font-semibold text-center">Cluster</th>
                <th className="py-3 px-3 font-semibold">Segmen</th>
                <th className="py-3 px-3 font-semibold text-right">PCA (1, 2)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {slice.map((c) => {
                const st = getSegmentBadgeStyle(c.segmentLabel);
                return (
                  <tr
                    key={c.customerId}
                    onClick={() => onSelectCustomer(c.customerId)}
                    className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-3 font-mono font-semibold text-[#0F766E]">
                      {c.customerId}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{c.country}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{c.recency}h</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{c.frequency}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#0F172A]">
                      {formatCurrency(c.monetary)}
                    </td>
                    <td className="py-3 px-3 text-center font-mono tabular-nums">{c.cluster}</td>
                    <td className={`py-3 px-3 font-medium whitespace-nowrap ${st.text}`}>
                      {c.segmentLabel}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-500 tabular-nums">
                      ({c.pca1.toFixed(2)}, {c.pca2.toFixed(2)})
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            Halaman {page} dari {totalPages} ({formatNumber(filtered.length)} pelanggan)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
