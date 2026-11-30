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
              className="bg-white border border-slate-200/80 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)] transition-colors duration-150 hover:border-slate-300/90"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-mono tabular-nums">
                    Cluster {profile.clusterId} · {formatPercentage(profile.percentage)}
                  </span>
                  <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                    {formatNumber(profile.customerCount)} org
                  </span>
                </div>
                <h2 className={`mt-2 font-display text-base font-semibold tracking-tight ${style.text}`}>
                  {profile.segmentLabel}
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <div className="text-[11px] text-slate-500">Recency</div>
                  <div className="mt-0.5 font-mono font-semibold text-[#0F172A] tabular-nums">
                    {profile.meanRecency.toFixed(1)}h
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Frequency</div>
                  <div className="mt-0.5 font-mono font-semibold text-[#0F172A] tabular-nums">
                    {profile.meanFrequency.toFixed(1)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Monetary</div>
                  <div className="mt-0.5 font-mono font-semibold text-[#0F172A] tabular-nums">
                    £{profile.meanMonetary.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-slate-500 tabular-nums">
                  Revenue:{' '}
                  <strong className="font-mono font-semibold text-[#0F172A]">
                    {formatPercentage(profile.revenueShare)}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('segmentation', profile.segmentLabel)}
                  className="inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:text-[#0D5D56] transition-colors cursor-pointer"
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
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Proporsi Pelanggan pada Empat Segmen
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Distribusi persentase {formatNumber(preprocessing.uniqueCustomers)} pelanggan
            </p>
          </div>
          <SegmentDonutChart profiles={profiles} />
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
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
        <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Kontribusi Pendapatan per Segmen (GBP)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Total nilai transaksi masing-masing segmen pelanggan
            </p>
          </div>
          <SegmentRevenueBarChart profiles={profiles} />
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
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
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Ringkasan Karakteristik Pelanggan Aktual
          </h2>
          <div className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-600 leading-relaxed">
            {profiles.map((p) => (
              <p key={p.clusterId} className="py-2.5 first:pt-0 last:pb-0">
                <strong className="font-semibold text-[#0F172A]">{p.segmentLabel}:</strong> {p.rationale}{' '}
                Menyumbang{' '}
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {formatPercentage(p.revenueShare)}
                </span>{' '}
                pendapatan dari{' '}
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {formatPercentage(p.percentage)}
                </span>{' '}
                populasi.
              </p>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Informasi Eksekusi &amp; Evaluasi Ringkas
          </h2>
          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Sumber Pipeline</dt>
              <dd className="font-medium text-[#0F172A] text-right">{mlMetadata.engineDescription}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Tanggal Snapshot RFM</dt>
              <dd className="font-mono text-[#0F172A] tabular-nums">
                {formatDateShort(preprocessing.snapshotDateIso)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Silhouette / Davies-Bouldin</dt>
              <dd className="font-mono tabular-nums text-[#0F172A]">
                {mlMetadata.evaluation.silhouetteScore.toFixed(4)} /{' '}
                {mlMetadata.evaluation.daviesBouldinIndex.toFixed(4)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Stabilitas ARI / Cluster Terkecil</dt>
              <dd className="font-mono tabular-nums text-[#0F172A]">
                {mlMetadata.evaluation.stabilityAri.toFixed(4)} /{' '}
                {mlMetadata.evaluation.smallestClusterPct.toFixed(2)}%
              </dd>
            </div>
          </dl>
          <div className="pt-2 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('evaluation')}
              className="px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Buka Model Evaluation
            </button>
            <button
              type="button"
              onClick={() => onNavigate('recommendations')}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F172A] transition-colors cursor-pointer whitespace-nowrap"
            >
              Strategi Pemasaran
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
