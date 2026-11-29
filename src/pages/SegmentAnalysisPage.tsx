import { ArrowRight } from 'lucide-react';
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
  const { mlMetadata, segmentTopProducts } = workspace;
  const profiles = mlMetadata.clusterProfiles;

  return (
    <div className="space-y-6">
      {/* Segment Boxplot / Quartile Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-[#111827]">
            Statistik Kuartil & Boxplot Segmen (Recency, Frequency, Monetary)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Perbandingan nilai Min, Q1, Median, Q3, Max, dan Mean antar keempat cluster K-Means
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-3 font-semibold">Segmen</th>
                <th className="py-2.5 px-3 font-semibold text-right">Anggota</th>
                <th className="py-2.5 px-3 font-semibold text-right">Recency (Q1 / Med / Q3)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Frequency (Q1 / Med / Q3)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Monetary (Q1 / Med / Q3)</th>
                <th className="py-2.5 pl-3 font-semibold text-right">Total Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {profiles.map((p) => {
                const st = getSegmentBadgeStyle(p.segmentLabel);
                return (
                  <tr key={p.clusterId} className="hover:bg-slate-50">
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap ${st.bg} ${st.text} ${st.border}`}
                      >
                        {p.segmentLabel}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {formatNumber(p.customerCount)} ({formatPercentage(p.percentage)})
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {p.recencyStats.q1.toFixed(0)} / <strong>{p.recencyStats.median.toFixed(0)}</strong> /{' '}
                      {p.recencyStats.q3.toFixed(0)}h
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {p.frequencyStats.q1.toFixed(0)} / <strong>{p.frequencyStats.median.toFixed(0)}</strong> /{' '}
                      {p.frequencyStats.q3.toFixed(0)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      £{Math.round(p.monetaryStats.q1)} /{' '}
                      <strong>£{Math.round(p.monetaryStats.median)}</strong> / £
                      {Math.round(p.monetaryStats.q3)}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono tabular-nums font-semibold text-[#111827]">
                      {formatCurrency(p.totalRevenue)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Cards with Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {profiles.map((p) => {
          const st = getSegmentBadgeStyle(p.segmentLabel);
          const topProds = segmentTopProducts[p.segmentLabel] || [];
          return (
            <div
              key={p.clusterId}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded border text-xs font-medium ${st.bg} ${st.text} ${st.border}`}
                  >
                    {p.segmentLabel} (Cluster {p.clusterId})
                  </span>
                  <button
                    type="button"
                    onClick={() => onViewSegmentCustomers(p.segmentLabel)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                  >
                    <span>Lihat Anggota</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{p.rationale}</p>

                <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <div>
                    <div className="text-slate-500">Avg Recency</div>
                    <div className="font-mono font-bold text-[#111827]">
                      {p.meanRecency.toFixed(1)} hari
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Avg Frequency</div>
                    <div className="font-mono font-bold text-[#111827]">
                      {p.meanFrequency.toFixed(2)} inv
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Avg Monetary</div>
                    <div className="font-mono font-bold text-[#111827]">
                      {formatCurrency(p.meanMonetary)}
                    </div>
                  </div>
                </div>

                {topProds.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-slate-700 mb-2">
                      Produk Terlaris Segmen Ini
                    </div>
                    <ul className="divide-y divide-slate-100 text-xs">
                      {topProds.map((prod) => (
                        <li
                          key={prod.stockCode}
                          className="py-1.5 flex items-center justify-between gap-3"
                        >
                          <span className="truncate text-slate-700">
                            <span className="font-mono text-slate-500 mr-1.5">{prod.stockCode}</span>
                            {prod.description}
                          </span>
                          <span className="font-mono text-[#111827] shrink-0">
                            {formatCurrency(prod.totalRevenue)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
