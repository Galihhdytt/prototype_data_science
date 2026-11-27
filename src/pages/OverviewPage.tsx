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
              className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-slate-500">
                    Cluster {profile.clusterId} · {formatPercentage(profile.percentage)}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap ${style.bg} ${style.text} ${style.border}`}
                  >
                    {formatNumber(profile.customerCount)} org
                  </span>
                </div>
                <h2 className="mt-1.5 text-sm font-bold text-[#111827]">{profile.segmentLabel}</h2>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-slate-100 text-[11px]">
                <div>
                  <div className="text-slate-500">Recency</div>
                  <div className="font-mono font-semibold text-[#111827] tabular-nums">
                    {profile.meanRecency.toFixed(1)}h
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Frequency</div>
                  <div className="font-mono font-semibold text-[#111827] tabular-nums">
                    {profile.meanFrequency.toFixed(1)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Monetary</div>
                  <div className="font-mono font-semibold text-[#111827] tabular-nums">
                    £{Math.round(profile.meanMonetary).toLocaleString('en-GB')}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-slate-500 tabular-nums">
                  Revenue: <strong className="text-[#111827]">{formatPercentage(profile.revenueShare)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('segmentation', profile.segmentLabel)}
                  className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline cursor-pointer"
                >
                  <span>Detail</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row 1: Donut + Customer Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-3">
            <h2 className="text-sm font-bold text-[#111827]">
              Proporsi Pelanggan pada Empat Segmen
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribusi persentase {formatNumber(preprocessing.uniqueCustomers)} pelanggan
            </p>
          </div>
          <SegmentDonutChart profiles={profiles} />
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-3">
            <h2 className="text-sm font-bold text-[#111827]">
              Distribusi Jumlah Pelanggan per Segmen
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Perbandingan jumlah anggota aktual setiap cluster K-Means (k=4)
            </p>
          </div>
          <SegmentCustomerBarChart profiles={profiles} />
        </div>
      </div>

      {/* Charts Row 2: Revenue Bar + Comparative % */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-3">
            <h2 className="text-sm font-bold text-[#111827]">
              Kontribusi Pendapatan per Segmen (GBP)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Total nilai transaksi masing-masing segmen pelanggan
            </p>
          </div>
          <SegmentRevenueBarChart profiles={profiles} />
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-3">
            <h2 className="text-sm font-bold text-[#111827]">
              Perbandingan % Pelanggan vs % Kontribusi Pendapatan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mengidentifikasi kelompok pelanggan dengan kontribusi pendapatan terbesar
            </p>
          </div>
          <CustomerVsRevenueComparativeChart profiles={profiles} />
        </div>
      </div>

      {/* Ringkasan Karakteristik Pelanggan & Status Model */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#111827]">
            Ringkasan Karakteristik Pelanggan Aktual
          </h2>
          <div className="space-y-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
            {profiles.map((p) => (
              <p key={p.clusterId}>
                <strong className="text-[#111827]">{p.segmentLabel}:</strong> {p.rationale}{' '}
                Menyumbang <span className="font-mono font-semibold text-[#111827]">{formatPercentage(p.revenueShare)}</span> pendapatan dari{' '}
                <span className="font-mono font-semibold text-[#111827]">{formatPercentage(p.percentage)}</span> populasi.
              </p>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#111827]">
            Informasi Eksekusi & Evaluasi Ringkas
          </h2>
          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">Sumber Pipeline</dt>
              <dd className="font-medium text-[#111827] text-right">{mlMetadata.engineDescription}</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">Tanggal Snapshot RFM</dt>
              <dd className="font-mono text-[#111827]">{formatDateShort(preprocessing.snapshotDateIso)}</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">Silhouette / Davies-Bouldin</dt>
              <dd className="font-mono tabular-nums text-[#111827]">
                {mlMetadata.evaluation.silhouetteScore.toFixed(4)} /{' '}
                {mlMetadata.evaluation.daviesBouldinIndex.toFixed(4)}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">Stabilitas ARI / Cluster Terkecil</dt>
              <dd className="font-mono tabular-nums text-[#111827]">
                {mlMetadata.evaluation.stabilityAri.toFixed(4)} /{' '}
                {mlMetadata.evaluation.smallestClusterPct.toFixed(2)}%
              </dd>
            </div>
          </dl>
          <div className="pt-1 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('evaluation')}
              className="px-3.5 py-2 rounded-lg bg-[#111827] text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Buka Model Evaluation
            </button>
            <button
              type="button"
              onClick={() => onNavigate('recommendations')}
              className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Strategi Pemasaran
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
