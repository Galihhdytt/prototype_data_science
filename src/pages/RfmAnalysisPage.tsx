import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import { RfmHistogramChart } from '../components/charts/SegmentCharts.tsx';
import type { AnalyticsWorkspace, SegmentedCustomer } from '../types/analytics.ts';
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

type RfmSortField = 'customerId' | 'recency' | 'frequency' | 'monetary';

export function RfmAnalysisPage({ workspace, onSelectCustomer }: RfmAnalysisPageProps) {
  const { segmentedCustomers, rfmStats, preprocessing } = workspace;
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<RfmSortField>('monetary');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? segmentedCustomers.filter(
          (r) =>
            r.customerId.toLowerCase().includes(q) ||
            r.segmentLabel.toLowerCase().includes(q)
        )
      : [...segmentedCustomers];

    list.sort((a: SegmentedCustomer, b: SegmentedCustomer) => {
      if (sortField === 'customerId') {
        const cmp = a.customerId.localeCompare(b.customerId, undefined, { numeric: true });
        return sortDir === 'asc' ? cmp : -cmp;
      }
      const diff = a[sortField] - b[sortField];
      return sortDir === 'asc' ? diff : -diff;
    });

    return list;
  }, [segmentedCustomers, search, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const currentRows = filteredAndSorted.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (field: RfmSortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'customerId' ? 'asc' : 'desc');
    }
    setPage(1);
  };

  const renderSortIcon = (field: RfmSortField) => {
    if (sortField !== field) return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-[#2563EB]" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-[#2563EB]" />
    );
  };

  const statRows = [
    { label: 'Recency (hari)', stats: rfmStats.recency, isCurrency: false, decimals: 1 },
    { label: 'Frequency (invoice unik)', stats: rfmStats.frequency, isCurrency: false, decimals: 2 },
    { label: 'Monetary (total GBP)', stats: rfmStats.monetary, isCurrency: true, decimals: 2 },
  ];

  return (
    <div className="space-y-6">
      {/* Penjelasan Variabel RFM */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div>
          <div className="font-semibold text-[#111827]">Recency (R)</div>
          <p className="mt-1 text-slate-600 leading-relaxed">
            Jumlah hari antara tanggal transaksi terakhir pelanggan dan tanggal acuan snapshot (
            <span className="font-mono font-medium text-[#111827]">
              {formatDateShort(preprocessing.snapshotDateIso)}
            </span>
            , yakni 1 hari setelah transaksi valid terakhir). Semakin kecil Recency, semakin baru pelanggan berbelanja.
          </p>
        </div>
        <div>
          <div className="font-semibold text-[#111827]">Frequency (F)</div>
          <p className="mt-1 text-slate-600 leading-relaxed">
            Jumlah nomor invoice unik (<span className="font-mono">COUNT DISTINCT InvoiceNo</span>) yang dilakukan setiap pelanggan selama periode pengamatan. Semakin tinggi Frequency, semakin sering pelanggan kembali membeli.
          </p>
        </div>
        <div>
          <div className="font-semibold text-[#111827]">Monetary (M)</div>
          <p className="mt-1 text-slate-600 leading-relaxed">
            Total keseluruhan nilai transaksi pelanggan dalam mata uang GBP (<span className="font-mono">SUM(Quantity × UnitPrice)</span>). Mengukur kontribusi pendapatan langsung dari masing-masing pelanggan.
          </p>
        </div>
      </div>

      {/* Descriptive Statistics Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-sm font-bold text-[#111827] mb-3">
          Statistik Deskriptif Indikator RFM ({formatNumber(segmentedCustomers.length)} Pelanggan)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-semibold">Variabel RFM</th>
                <th className="py-2 px-3 font-semibold text-right">Min</th>
                <th className="py-2 px-3 font-semibold text-right">Q1 (25%)</th>
                <th className="py-2 px-3 font-semibold text-right">Median</th>
                <th className="py-2 px-3 font-semibold text-right">Mean</th>
                <th className="py-2 px-3 font-semibold text-right">Q3 (75%)</th>
                <th className="py-2 px-3 font-semibold text-right">Max</th>
                <th className="py-2 pl-3 font-semibold text-right">Std Dev</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {statRows.map((row) => {
                const fmt = (n: number) =>
                  row.isCurrency ? formatCurrency(n) : formatNumber(n, row.decimals);
                return (
                  <tr key={row.label} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-4 font-sans font-medium text-[#111827]">
                      {row.label}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700">{fmt(row.stats.min)}</td>
                    <td className="py-2.5 px-3 text-right text-slate-700">{fmt(row.stats.q1)}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-[#111827]">
                      {fmt(row.stats.median)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#2563EB] font-semibold">
                      {fmt(row.stats.mean)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700">{fmt(row.stats.q3)}</td>
                    <td className="py-2.5 px-3 text-right text-slate-700">{fmt(row.stats.max)}</td>
                    <td className="py-2.5 pl-3 text-right text-slate-500">{fmt(row.stats.stdDev)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Histogram Nilai RFM */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#111827]">Histogram Distribusi Recency</h3>
          <p className="text-xs text-slate-500 mb-3">Sebaran jarak hari transaksi terakhir</p>
          <RfmHistogramChart records={segmentedCustomers} metric="recency" barColor="#64748B" />
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#111827]">Histogram Distribusi Frequency</h3>
          <p className="text-xs text-slate-500 mb-3">Rentang hingga persentil ke-98</p>
          <RfmHistogramChart records={segmentedCustomers} metric="frequency" barColor="#2563EB" />
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#111827]">Histogram Distribusi Monetary</h3>
          <p className="text-xs text-slate-500 mb-3">Rentang hingga persentil ke-98 (GBP)</p>
          <RfmHistogramChart records={segmentedCustomers} metric="monetary" barColor="#10B981" />
        </div>
      </div>

      {/* Tabel Pelanggan: CustomerID, Recency, Frequency, Monetary, Segmen */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#111827]">
              Tabel Nilai RFM & Segmen Pelanggan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik baris pelanggan untuk membuka halaman Customer Detail
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari CustomerID atau Segmen..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2.5 px-4">
                  <button
                    type="button"
                    onClick={() => toggleSort('customerId')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[#111827] cursor-pointer"
                  >
                    <span>CustomerID</span>
                    {renderSortIcon('customerId')}
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('recency')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[#111827] cursor-pointer"
                  >
                    <span>Recency (Hari)</span>
                    {renderSortIcon('recency')}
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('frequency')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[#111827] cursor-pointer"
                  >
                    <span>Frequency</span>
                    {renderSortIcon('frequency')}
                  </button>
                </th>
                <th className="py-2.5 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('monetary')}
                    className="inline-flex items-center gap-1 font-semibold hover:text-[#111827] cursor-pointer"
                  >
                    <span>Monetary (GBP)</span>
                    {renderSortIcon('monetary')}
                  </button>
                </th>
                <th className="py-2.5 px-4 font-semibold">Segmen Pelanggan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {currentRows.map((row) => {
                const style = getSegmentBadgeStyle(row.segmentLabel);
                return (
                  <tr
                    key={row.customerId}
                    onClick={() => onSelectCustomer(row.customerId)}
                    className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono font-semibold text-[#2563EB]">
                      {row.customerId}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#111827]">
                      {formatNumber(row.recency)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#111827]">
                      {formatNumber(row.frequency)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#111827]">
                      {formatCurrency(row.monetary)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap ${style.bg} ${style.text} ${style.border}`}
                      >
                        {row.segmentLabel}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            Halaman {page} dari {totalPages} · {formatNumber(filteredAndSorted.length)} pelanggan
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
