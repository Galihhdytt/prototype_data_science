import {
  SegmentBoxplotChart,
  SegmentCustomerBarChart,
  SegmentRevenueBarChart,
} from '../components/charts/SegmentCharts.tsx';
import type { AnalyticsWorkspace, SegmentLabel } from '../types/analytics.ts';
import {
  formatCurrency,
  formatNumber,
  formatPercentage,
  getSegmentBadgeStyle,
} from '../utils/formatters.ts';

interface SegmentAnalysisPageProps {
  workspace: AnalyticsWorkspace;
  onViewSegmentCustomers: (label: SegmentLabel) => void;
}

export function SegmentAnalysisPage({
  workspace,
  onViewSegmentCustomers,
}: SegmentAnalysisPageProps) {
  const { mlMetadata } = workspace;
  const profiles = mlMetadata.clusterProfiles;

  return (
    <div className="space-y-6">
      {/* 4 Segment Profile Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {profiles.map((p) => {
          const style = getSegmentBadgeStyle(p.segmentLabel);
          return (
            <div
              key={p.clusterId}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-slate-500">Cluster {p.clusterId}</span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[11px] font-medium ${style.bg} ${style.text} ${style.border}`}
                  >
                    {formatPercentage(p.percentage)} pelanggan
                  </span>
                </div>
                <h2 className="mt-1.5 text-base font-bold text-[#111827]">{p.segmentLabel}</h2>
                <div className="mt-1 text-xs text-slate-500 tabular-nums">
                  {formatNumber(p.customerCount)} pelanggan · Revenue{' '}
                  <strong className="text-[#111827]">{formatCurrency(p.totalRevenue)}</strong> (
                  {formatPercentage(p.revenueShare)})
                </div>
              </div>

              <div className="border-t border-b border-slate-100 py-3">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-400">
                      <th className="py-1 text-left font-medium">Indikator</th>
                      <th className="py-1 text-right font-medium">Mean</th>
                      <th className="py-1 text-right font-medium">Median</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    <tr>
                      <td className="py-1.5 font-sans text-slate-700">Recency (hari)</td>
                      <td className="py-1.5 text-right font-semibold text-[#111827]">
                        {p.meanRecency.toFixed(1)}
                      </td>
                      <td className="py-1.5 text-right text-slate-600">
                        {p.medianRecency.toFixed(1)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 font-sans text-slate-700">Frequency</td>
                      <td className="py-1.5 text-right font-semibold text-[#111827]">
                        {p.meanFrequency.toFixed(2)}
                      </td>
                      <td className="py-1.5 text-right text-slate-600">
                        {p.medianFrequency.toFixed(1)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-1.5 font-sans text-slate-700">Monetary (GBP)</td>
                      <td className="py-1.5 text-right font-semibold text-[#111827]">
                        {formatCurrency(p.meanMonetary)}
                      </td>
                      <td className="py-1.5 text-right text-slate-600">
                        {formatCurrency(p.medianMonetary)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">{p.rationale}</p>
                <button
                  type="button"
                  onClick={() => onViewSegmentCustomers(p.segmentLabel)}
                  className="w-full py-2 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-[#111827] transition-colors cursor-pointer"
                >
                  Lihat {formatNumber(p.customerCount)} Pelanggan
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 1, 2, 3: Boxplot Recency, Frequency, dan Monetary per Segmen */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#111827]">1. Boxplot Recency per Segmen</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Sebaran kuartil (Min, Q1, Median, Q3, Max) jarak hari transaksi terakhir
            </p>
          </div>
          <SegmentBoxplotChart profiles={profiles} metric="recency" />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#111827]">2. Boxplot Frequency per Segmen</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Sebaran kuartil jumlah invoice unik antar segmen
            </p>
          </div>
          <SegmentBoxplotChart profiles={profiles} metric="frequency" />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#111827]">3. Boxplot Monetary per Segmen</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Sebaran kuartil total pengeluaran pelanggan dalam GBP
            </p>
          </div>
          <SegmentBoxplotChart profiles={profiles} metric="monetary" />
        </div>
      </div>

      {/* 4 & 5: Grafik Kontribusi Pendapatan + Grafik Distribusi Jumlah Pelanggan */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#111827]">
              4. Grafik Kontribusi Pendapatan per Segmen
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Total pendapatan (GBP) dan persentase kontribusi masing-masing segmen
            </p>
          </div>
          <SegmentRevenueBarChart profiles={profiles} />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#111827]">
              5. Grafik Distribusi Jumlah Pelanggan
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Sebaran jumlah pelanggan pada keempat segmen K-Means (k=4)
            </p>
          </div>
          <SegmentCustomerBarChart profiles={profiles} />
        </div>
      </div>
    </div>
  );
}
