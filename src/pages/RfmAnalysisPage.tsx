import { useMemo, useState } from 'react';
import { ArrowUpDown, Calendar, Clock, CreditCard, Repeat, Search } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KpiCard } from '../components/common/KpiCard.tsx';
import type { AnalyticsWorkspace } from '../types/analytics.ts';
import {
  formatCurrency,
  formatDateShort,
  formatNumber,
  getSegmentBadgeStyle,
} from '../utils/formatters.ts';

interface RfmAnalysisPageProps {
  workspace: AnalyticsWorkspace;
  onSelectCustomer: (customerId: string) => void;
}

type SortKey = 'customerId' | 'recency' | 'frequency' | 'monetary';

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #DCE5F2',
  borderRadius: '12px',
  boxShadow: '0 8px 24px -4px rgba(27, 42, 74, 0.1)',
  fontSize: '12px',
  fontFamily: '"DM Sans", sans-serif',
  color: '#1B2A4A',
};

function buildHistogram(values: number[], buckets = 10, isCurrency = false) {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1e-6, max - min);
  const step = span / buckets;

  const counts = new Array<number>(buckets).fill(0);
  for (const v of values) {
    const idx = Math.min(buckets - 1, Math.floor((v - min) / step));
    counts[idx]++;
  }

  return counts.map((count, i) => {
    const lo = min + i * step;
    const hi = lo + step;
    const label = isCurrency
      ? `£${Math.round(lo)}-${Math.round(hi)}`
      : `${Math.round(lo)}-${Math.round(hi)}`;
    return { range: label, count };
  });
}

export function RfmAnalysisPage({ workspace, onSelectCustomer }: RfmAnalysisPageProps) {
  const { preprocessing, rfmStats, segmentedCustomers } = workspace;
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('monetary');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const recHist = useMemo(
    () => buildHistogram(segmentedCustomers.map((c) => c.recency), 10),
    [segmentedCustomers]
  );
  const freqHist = useMemo(
    () => buildHistogram(segmentedCustomers.map((c) => Math.min(c.frequency, 50)), 10),
    [segmentedCustomers]
  );
  const monHist = useMemo(
    () => buildHistogram(segmentedCustomers.map((c) => Math.min(c.monetary, 10000)), 10, true),
    [segmentedCustomers]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? segmentedCustomers.filter(
          (c) =>
            c.customerId.toLowerCase().includes(q) ||
            c.country.toLowerCase().includes(q) ||
            c.segmentLabel.toLowerCase().includes(q)
        )
      : segmentedCustomers;

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'customerId') {
        cmp = a.customerId.localeCompare(b.customerId, undefined, { numeric: true });
      } else {
        cmp = a[sortKey] - b[sortKey];
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [segmentedCustomers, search, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const slice = filtered.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === 'customerId' || key === 'recency');
    }
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Tanggal Snapshot RFM"
          value={formatDateShort(preprocessing.snapshotDateIso)}
          subtext="max(InvoiceDate) + 1 hari"
          icon={Calendar}
          tone="blue"
        />
        <KpiCard
          label="Rata-Rata Recency"
          value={`${rfmStats.recency.mean.toFixed(1)} hari`}
          subtext={`Median ${rfmStats.recency.median.toFixed(0)} · Min ${rfmStats.recency.min} / Max ${rfmStats.recency.max}`}
          icon={Clock}
          tone="slate"
        />
        <KpiCard
          label="Rata-Rata Frequency"
          value={rfmStats.frequency.mean.toFixed(2)}
          subtext={`Median ${rfmStats.frequency.median.toFixed(1)} · Max ${rfmStats.frequency.max} invoice`}
          icon={Repeat}
          tone="neutral"
        />
        <KpiCard
          label="Rata-Rata Monetary"
          value={formatCurrency(rfmStats.monetary.mean)}
          subtext={`Median ${formatCurrency(rfmStats.monetary.median)} · Max ${formatCurrency(rfmStats.monetary.max)}`}
          icon={CreditCard}
          tone="emerald"
        />
      </div>

      {/* Distributions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="overflow-hidden bg-gradient-to-br from-white via-white to-indigo-50/55 border border-indigo-200/80 rounded-2xl shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#4F46E5] to-[#6366F1]" />
          <div className="p-6">
            <h2 className="font-display text-base font-bold text-[#1B2A4A]">
              Distribusi Recency (Hari)
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Jarak hari sejak transaksi terakhir hingga tanggal snapshot
            </p>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={recHist}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
                  <XAxis
                    dataKey="range"
                    tick={{ fontSize: 10, fill: '#64748B', fontFamily: '"JetBrains Mono", monospace' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#64748B', fontFamily: '"JetBrains Mono", monospace' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: '#F3F7FD' }} />
                  <Bar dataKey="count" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="overflow-hidden bg-gradient-to-br from-white via-white to-blue-50/55 border border-blue-200/80 rounded-2xl shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#2563EB] to-[#3B82F6]" />
          <div className="p-6">
            <h2 className="font-display text-base font-bold text-[#1B2A4A]">
              Distribusi Frequency (Invoice)
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Jumlah invoice unik per pelanggan (tampilan &le; 50)
            </p>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={freqHist}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
                  <XAxis
                    dataKey="range"
                    tick={{ fontSize: 10, fill: '#64748B', fontFamily: '"JetBrains Mono", monospace' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#64748B', fontFamily: '"JetBrains Mono", monospace' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: '#F3F7FD' }} />
                  <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="overflow-hidden bg-gradient-to-br from-white via-white to-teal-50/55 border border-teal-200/80 rounded-2xl shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0D9488] to-[#14B8A6]" />
          <div className="p-6">
            <h2 className="font-display text-base font-bold text-[#1B2A4A]">
              Distribusi Monetary (GBP)
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Total nilai belanja per pelanggan (tampilan &le; £10.000)
            </p>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monHist}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
                  <XAxis
                    dataKey="range"
                    tick={{ fontSize: 10, fill: '#64748B', fontFamily: '"JetBrains Mono", monospace' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#64748B', fontFamily: '"JetBrains Mono", monospace' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: '#F3F7FD' }} />
                  <Bar dataKey="count" fill="#0D9488" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* RFM Customer Table */}
      <div className="bg-white/95 border border-[#D5E2F5] rounded-2xl p-6 space-y-4 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[#1B2A4A]">
              Tabel Nilai RFM Pelanggan
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Klik salah satu pelanggan untuk melihat detail histori transaksi
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari CustomerID, Negara, Segmen..."
              className="w-full pl-9 pr-3.5 py-2 text-xs border border-[#DCE5F2] rounded-xl bg-[#F6F9FD] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
            />
          </div>
        </div>

        <div className="overflow-x-auto border-y border-[#DCE5F2]">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#EEF4FC] border-b border-[#DCE5F2] text-[#1E3A8A]/85">
              <tr>
                <th className="py-3 px-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('customerId')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1B2A4A]"
                  >
                    <span>CustomerID</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold">Negara</th>
                <th className="py-3 px-3 font-semibold text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('recency')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1B2A4A]"
                  >
                    <span>Recency (Hari)</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('frequency')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1B2A4A]"
                  >
                    <span>Frequency</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('monetary')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1B2A4A]"
                  >
                    <span>Monetary</span>
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-3 px-3 font-semibold">Segmen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2FA]">
              {slice.map((c) => {
                const st = getSegmentBadgeStyle(c.segmentLabel);
                return (
                  <tr
                    key={c.customerId}
                    onClick={() => onSelectCustomer(c.customerId)}
                    className="hover:bg-[#F3F7FD] cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-3 font-mono font-semibold text-[#2563EB]">
                      {c.customerId}
                    </td>
                    <td className="py-3 px-3 text-slate-600">{c.country}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{c.recency}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{c.frequency}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#1B2A4A]">
                      {formatCurrency(c.monetary)}
                    </td>
                    <td className={`py-3 px-3 font-medium whitespace-nowrap ${st.text}`}>
                      {c.segmentLabel}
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
