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
      <div className="bg-white/95 border border-[#D5E2F5] rounded-2xl p-6 space-y-4 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
        <div>
          <h2 className="font-display text-base font-bold text-[#1B2A4A]">
            Statistik Kuartil &amp; Boxplot Segmen (Recency, Frequency, Monetary)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Perbandingan nilai Min, Q1, Median, Q3, Max, dan Mean antar keempat cluster K-Means
          </p>
        </div>

        <div className="overflow-x-auto border-y border-[#DCE5F2]">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#EEF4FC] border-b border-[#DCE5F2] text-[#1E3A8A]/85">
              <tr>
                <th className="py-3 px-3 font-semibold">Segmen</th>
                <th className="py-3 px-3 font-semibold text-right">Anggota</th>
                <th className="py-3 px-3 font-semibold text-right">Recency (Q1 / Med / Q3)</th>
                <th className="py-3 px-3 font-semibold text-right">Frequency (Q1 / Med / Q3)</th>
                <th className="py-3 px-3 font-semibold text-right">Monetary (Q1 / Med / Q3)</th>
                <th className="py-3 px-3 font-semibold text-right">Total Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2FA]">
              {profiles.map((p) => {
                const st = getSegmentBadgeStyle(p.segmentLabel);
                return (
                  <tr key={p.clusterId} className="hover:bg-[#EEF4FF]/60 transition-colors">
                    <td className={`py-3.5 px-3 font-semibold whitespace-nowrap ${st.text}`}>
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: st.accentHex }}
                          aria-hidden="true"
                        />
                        <span>{p.segmentLabel}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                      {formatNumber(p.customerCount)} ({formatPercentage(p.percentage)})
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                      {p.recencyStats.q1.toFixed(0)} /{' '}
                      <strong className="text-[#1B2A4A]">{p.recencyStats.median.toFixed(0)}</strong> /{' '}
                      {p.recencyStats.q3.toFixed(0)}h
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                      {p.frequencyStats.q1.toFixed(0)} /{' '}
                      <strong className="text-[#1B2A4A]">{p.frequencyStats.median.toFixed(0)}</strong> /{' '}
                      {p.frequencyStats.q3.toFixed(0)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums">
                      £{Math.round(p.monetaryStats.q1)} /{' '}
                      <strong className="text-[#1B2A4A]">£{Math.round(p.monetaryStats.median)}</strong> / £
                      {Math.round(p.monetaryStats.q3)}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums font-semibold text-[#1B2A4A]">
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
              className={`overflow-hidden border rounded-2xl flex flex-col justify-between shadow-[0_1px_3px_rgba(27,42,74,0.04)] ${st.cardGradient} ${st.border}`}
            >
              <div className={`h-1.5 w-full ${st.topBar}`} />
              <div className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-slate-500">
                      Cluster {p.clusterId} · {formatNumber(p.customerCount)} pelanggan
                    </div>
                    <h3 className={`mt-1 font-display text-lg font-bold ${st.text}`}>
                      {p.segmentLabel}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onViewSegmentCustomers(p.segmentLabel)}
                    className={`inline-flex items-center gap-1 text-xs font-semibold transition-opacity hover:opacity-80 cursor-pointer shrink-0 ${st.text}`}
                  >
                    <span>Lihat Anggota</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{p.rationale}</p>

                <div className={`grid grid-cols-3 gap-3 py-3.5 px-4 rounded-xl border text-xs ${st.statBg}`}>
                  <div>
                    <div className="text-[11px] text-slate-500">Avg Recency</div>
                    <div className="mt-0.5 font-mono font-semibold text-[#1B2A4A] tabular-nums">
                      {p.meanRecency.toFixed(1)} hari
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Avg Frequency</div>
                    <div className="mt-0.5 font-mono font-semibold text-[#1B2A4A] tabular-nums">
                      {p.meanFrequency.toFixed(2)} inv
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Avg Monetary</div>
                    <div className="mt-0.5 font-mono font-semibold text-[#1B2A4A] tabular-nums">
                      {formatCurrency(p.meanMonetary)}
                    </div>
                  </div>
                </div>

                {topProds.length > 0 && (
                  <div className="pt-1">
                    <div className="text-xs font-semibold text-[#1B2A4A] mb-2">
                      Produk Terlaris Segmen Ini
                    </div>
                    <ul className="divide-y divide-[#E7EFFA] text-xs">
                      {topProds.map((prod) => (
                        <li
                          key={prod.stockCode}
                          className="py-2 flex items-center justify-between gap-3"
                        >
                          <span className="truncate text-slate-700">
                            <span className="font-mono text-slate-400 mr-2">{prod.stockCode}</span>
                            {prod.description}
                          </span>
                          <span className="font-mono text-[#1B2A4A] font-medium shrink-0 tabular-nums">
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
