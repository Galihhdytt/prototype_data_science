import { ArrowRight, CreditCard, Receipt, ShoppingBag, Users } from 'lucide-react';
import {
  CustomerVsRevenueComparativeChart,
  SegmentCustomerBarChart,
  SegmentDonutChart,
  SegmentRevenueBarChart,
} from '../components/charts/SegmentCharts.tsx';
import { KpiCard } from '../components/common/KpiCard.tsx';
import type { AnalyticsWorkspace, PageId, SegmentLabel } from '../types/analytics.ts';
import {
  formatCurrency,
  formatDateShort,
  formatNumber,
  formatPercentage,
  getSegmentBadgeStyle,
} from '../utils/formatters.ts';

interface OverviewPageProps {
  workspace: AnalyticsWorkspace;
  onNavigate: (page: PageId, segmentFilter?: SegmentLabel | 'ALL') => void;
}

export function OverviewPage({ workspace, onNavigate }: OverviewPageProps) {
  const { preprocessing, rfmStats, mlMetadata, inspection } = workspace;
  const profiles = mlMetadata.clusterProfiles;

  const avgTxPerCustomer =
    preprocessing.uniqueCustomers > 0
      ? preprocessing.finalCleanTransactions / preprocessing.uniqueCustomers
      : 0;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Total Pelanggan"
          value={formatNumber(preprocessing.uniqueCustomers)}
          subtext={`Dari ${formatNumber(inspection.totalRows)} baris sumber`}
          icon={Users}
          tone="blue"
        />
        <KpiCard
          label="Total Transaksi"
          value={formatNumber(preprocessing.finalCleanTransactions)}
          subtext={`Rata-rata ${avgTxPerCustomer.toFixed(1)} item/pelanggan`}
          icon={Receipt}
          tone="slate"
        />
        <KpiCard
          label="Total Pendapatan"
          value={formatCurrency(preprocessing.totalRevenue)}
          subtext={`Snapshot RFM ${formatDateShort(preprocessing.snapshotDateIso)}`}
          icon={ShoppingBag}
          tone="emerald"
        />
        <KpiCard
          label="Rata-Rata Monetary"
          value={formatCurrency(rfmStats.monetary.mean)}
          subtext={`Median ${formatCurrency(rfmStats.monetary.median)} · Avg Freq ${rfmStats.frequency.mean.toFixed(2)}`}
          icon={CreditCard}
          tone="neutral"
        />
      </div>

      {/* 4 Segment Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {profiles.map((profile) => {
          const style = getSegmentBadgeStyle(profile.segmentLabel);
          return (
            <div
              key={profile.clusterId}
              className={`overflow-hidden border rounded-2xl flex flex-col justify-between shadow-[0_1px_3px_rgba(27,42,74,0.04)] transition-all duration-150 ${style.cardGradient} ${style.border}`}
            >
              <div className={`h-1.5 w-full ${style.topBar}`} />
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">
                      Cluster {profile.clusterId} · {formatPercentage(profile.percentage)}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#1B2A4A]">
                      {formatNumber(profile.customerCount)} org
                    </span>
                  </div>
                  <h2 className={`mt-2 font-display text-base font-bold tracking-tight ${style.text}`}>
                    {profile.segmentLabel}
                  </h2>
                </div>

                <div className={`grid grid-cols-3 gap-2 p-3 rounded-xl border text-xs ${style.statBg}`}>
                  <div>
                    <div className="text-[11px] text-slate-500">Recency</div>
                    <div className="mt-0.5 font-mono font-semibold text-[#1B2A4A] tabular-nums">
                      {profile.meanRecency.toFixed(1)}h
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Frequency</div>
                    <div className="mt-0.5 font-mono font-semibold text-[#1B2A4A] tabular-nums">
                      {profile.meanFrequency.toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Monetary</div>
                    <div className="mt-0.5 font-mono font-semibold text-[#1B2A4A] tabular-nums">
                      £{profile.meanMonetary.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="text-slate-600 tabular-nums">
                    Revenue:{' '}
                    <strong className="font-mono font-semibold text-[#1B2A4A]">
                      {formatPercentage(profile.revenueShare)}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('segmentation', profile.segmentLabel)}
                    className={`inline-flex items-center gap-1 font-semibold transition-opacity hover:opacity-80 cursor-pointer ${style.text}`}
                  >
                    <span>Detail</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row 1: Donut + Customer Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white/95 border border-[#D5E2F5] rounded-2xl p-6 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
          <div className="mb-4 pb-3 border-b border-[#EDF3FC]">
            <h2 className="font-display text-base font-bold text-[#1B2A4A]">
              Proporsi Pelanggan pada Empat Segmen
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Distribusi persentase {formatNumber(preprocessing.uniqueCustomers)} pelanggan
            </p>
          </div>
          <SegmentDonutChart profiles={profiles} />
        </div>

        <div className="lg:col-span-7 bg-white/95 border border-[#D5E2F5] rounded-2xl p-6 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
          <div className="mb-4 pb-3 border-b border-[#EDF3FC]">
            <h2 className="font-display text-base font-bold text-[#1B2A4A]">
              Distribusi Jumlah Pelanggan per Segmen
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Perbandingan jumlah anggota aktual setiap cluster K-Means (k=4)
            </p>
          </div>
          <SegmentCustomerBarChart profiles={profiles} />
        </div>
      </div>

      {/* Charts Row 2: Revenue Bar + Comparative % */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white/95 border border-[#D5E2F5] rounded-2xl p-6 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
          <div className="mb-4 pb-3 border-b border-[#EDF3FC]">
            <h2 className="font-display text-base font-bold text-[#1B2A4A]">
              Kontribusi Pendapatan per Segmen (GBP)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Total nilai transaksi masing-masing segmen pelanggan
            </p>
          </div>
          <SegmentRevenueBarChart profiles={profiles} />
        </div>

        <div className="lg:col-span-6 bg-white/95 border border-[#D5E2F5] rounded-2xl p-6 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
          <div className="mb-4 pb-3 border-b border-[#EDF3FC]">
            <h2 className="font-display text-base font-bold text-[#1B2A4A]">
              Perbandingan % Pelanggan vs % Kontribusi Pendapatan
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Mengidentifikasi kelompok pelanggan dengan kontribusi pendapatan terbesar
            </p>
          </div>
          <CustomerVsRevenueComparativeChart profiles={profiles} />
        </div>
      </div>

      {/* Ringkasan Karakteristik Pelanggan & Status Model */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-gradient-to-br from-white via-white to-blue-50/45 border border-[#D5E2F5] rounded-2xl p-6 space-y-4 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
          <h2 className="font-display text-base font-bold text-[#1B2A4A]">
            Ringkasan Karakteristik Pelanggan Aktual
          </h2>
          <div className="divide-y divide-[#E7EFFA] text-xs sm:text-sm text-slate-600 leading-relaxed">
            {profiles.map((p) => {
              const st = getSegmentBadgeStyle(p.segmentLabel);
              return (
                <p key={p.clusterId} className="py-2.5 first:pt-0 last:pb-0 flex items-start gap-2.5">
                  <span
                    className="mt-2 h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: st.accentHex }}
                    aria-hidden="true"
                  />
                  <span>
                    <strong className={`font-semibold ${st.text}`}>{p.segmentLabel}:</strong>{' '}
                    {p.rationale} Menyumbang{' '}
                    <span className="font-mono font-semibold text-[#1B2A4A] tabular-nums">
                      {formatPercentage(p.revenueShare)}
                    </span>{' '}
                    pendapatan dari{' '}
                    <span className="font-mono font-semibold text-[#1B2A4A] tabular-nums">
                      {formatPercentage(p.percentage)}
                    </span>{' '}
                    populasi.
                  </span>
                </p>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-gradient-to-br from-white via-white to-teal-50/45 border border-[#D5E2F5] rounded-2xl p-6 space-y-4 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
          <h2 className="font-display text-base font-bold text-[#1B2A4A]">
            Informasi Eksekusi &amp; Evaluasi Ringkas
          </h2>
          <dl className="divide-y divide-[#E7EFFA] text-xs">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Sumber Pipeline</dt>
              <dd className="font-medium text-[#1B2A4A] text-right">{mlMetadata.engineDescription}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Tanggal Snapshot RFM</dt>
              <dd className="font-mono text-[#2563EB] font-medium tabular-nums">
                {formatDateShort(preprocessing.snapshotDateIso)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Silhouette / Davies-Bouldin</dt>
              <dd className="font-mono tabular-nums text-[#0D9488] font-semibold">
                {mlMetadata.evaluation.silhouetteScore.toFixed(4)} /{' '}
                {mlMetadata.evaluation.daviesBouldinIndex.toFixed(4)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Stabilitas ARI / Cluster Terkecil</dt>
              <dd className="font-mono tabular-nums text-[#1B2A4A] font-medium">
                {mlMetadata.evaluation.stabilityAri.toFixed(4)} /{' '}
                {mlMetadata.evaluation.smallestClusterPct.toFixed(2)}%
              </dd>
            </div>
          </dl>
          <div className="pt-2 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('evaluation')}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0D9488] text-white text-xs font-medium hover:from-[#1D4ED8] hover:to-[#0F766E] transition-all cursor-pointer whitespace-nowrap shadow-xs"
            >
              Buka Model Evaluation
            </button>
            <button
              type="button"
              onClick={() => onNavigate('recommendations')}
              className="px-4 py-2 rounded-xl border border-teal-200 bg-teal-50/60 text-xs font-medium text-[#0F766E] hover:bg-teal-100/70 transition-colors cursor-pointer whitespace-nowrap"
            >
              Strategi Pemasaran
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
