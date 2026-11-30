import { Activity, CheckCircle2, Layers, ShieldCheck, XCircle } from 'lucide-react';
import { KpiCard } from '../components/common/KpiCard.tsx';
import type { AnalyticsWorkspace } from '../types/analytics.ts';
import { formatNumber, formatPercentage, getSegmentBadgeStyle } from '../utils/formatters.ts';

interface ModelEvaluationPageProps {
  workspace: AnalyticsWorkspace;
}

export function ModelEvaluationPage({ workspace }: ModelEvaluationPageProps) {
  const { mlMetadata } = workspace;
  const ev = mlMetadata.evaluation;

  const checks = [
    {
      name: 'Silhouette Score',
      actual: ev.silhouetteScore.toFixed(4),
      target: `>= ${ev.targets.silhouetteMin.toFixed(2)}`,
      passed: ev.silhouetteScore >= ev.targets.silhouetteMin,
      desc: 'Mengukur seberapa baik setiap pelanggan cocok dengan clusternya dibanding cluster lain.',
    },
    {
      name: 'Davies-Bouldin Index (DBI)',
      actual: ev.daviesBouldinIndex.toFixed(4),
      target: `<= ${ev.targets.daviesBouldinMax.toFixed(2)}`,
      passed: ev.daviesBouldinIndex <= ev.targets.daviesBouldinMax,
      desc: 'Mengukur rasio jarak intra-cluster terhadap pemisahan antar-cluster (semakin kecil semakin baik).',
    },
    {
      name: 'Stabilitas Adjusted Rand Index (ARI)',
      actual: ev.stabilityAri.toFixed(4),
      target: `>= ${ev.targets.ariMin.toFixed(2)}`,
      passed: ev.stabilityAri >= ev.targets.ariMin,
      desc: 'Konsistensi hasil clustering saat dijalankan ulang dengan random seed berbeda.',
    },
    {
      name: 'Proporsi Cluster Terkecil',
      actual: `${ev.smallestClusterPct.toFixed(2)}%`,
      target: `>= ${ev.targets.smallestClusterMinPct}%`,
      passed: ev.smallestClusterPct >= ev.targets.smallestClusterMinPct,
      desc: 'Memastikan tidak ada cluster minoritas ekstrem yang terbentuk.',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Silhouette Score"
          value={ev.silhouetteScore.toFixed(4)}
          subtext={`Target >= ${ev.targets.silhouetteMin}`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <KpiCard
          label="Davies-Bouldin Index"
          value={ev.daviesBouldinIndex.toFixed(4)}
          subtext={`Target <= ${ev.targets.daviesBouldinMax}`}
          icon={Activity}
          tone="blue"
        />
        <KpiCard
          label="Stabilitas ARI"
          value={ev.stabilityAri.toFixed(4)}
          subtext={`Target >= ${ev.targets.ariMin}`}
          icon={ShieldCheck}
          tone="slate"
        />
        <KpiCard
          label="Inertia (SSE)"
          value={mlMetadata.inertia.toFixed(1)}
          subtext={`${mlMetadata.iterations} iterasi · k=${mlMetadata.nClusters}`}
          icon={Layers}
          tone="neutral"
        />
      </div>

      {/* Quality Gates Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Validasi Kualitas Model K-Means
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Engine: {mlMetadata.engineDescription}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-3 pr-4 font-semibold">Metrik Evaluasi</th>
                <th className="py-3 px-4 font-semibold text-right">Nilai Aktual</th>
                <th className="py-3 px-4 font-semibold text-right">Ambang Batas</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 pl-4 font-semibold">Penjelasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {checks.map((chk) => (
                <tr key={chk.name} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3.5 pr-4 font-medium text-[#0F172A]">{chk.name}</td>
                  <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#0F172A] tabular-nums">
                    {chk.actual}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-slate-600 tabular-nums">
                    {chk.target}
                  </td>
                  <td className="py-3.5 px-4">
                    {chk.passed ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Memenuhi
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                        <XCircle className="h-3.5 w-3.5" /> Perhatian
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 pl-4 text-slate-600">{chk.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Scaler & Cluster Sizes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <h3 className="font-display text-base font-semibold text-[#0F172A]">
            Parameter StandardScaler (log1p)
          </h3>
          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">log1p(Recency) Mean / Std</dt>
              <dd className="font-mono text-[#0F172A] tabular-nums">
                {mlMetadata.scalerParams.logRecencyMean.toFixed(4)} /{' '}
                {mlMetadata.scalerParams.logRecencyStd.toFixed(4)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">log1p(Frequency) Mean / Std</dt>
              <dd className="font-mono text-[#0F172A] tabular-nums">
                {mlMetadata.scalerParams.logFreqMean.toFixed(4)} /{' '}
                {mlMetadata.scalerParams.logFreqStd.toFixed(4)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">log1p(Monetary) Mean / Std</dt>
              <dd className="font-mono text-[#0F172A] tabular-nums">
                {mlMetadata.scalerParams.logMonetaryMean.toFixed(4)} /{' '}
                {mlMetadata.scalerParams.logMonetaryStd.toFixed(4)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">PCA Explained Variance (PC1 / PC2)</dt>
              <dd className="font-mono text-[#0F172A] tabular-nums">
                {(mlMetadata.pcaExplainedVarianceRatio[0] * 100).toFixed(2)}% /{' '}
                {(mlMetadata.pcaExplainedVarianceRatio[1] * 100).toFixed(2)}%
              </dd>
            </div>
          </dl>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <h3 className="font-display text-base font-semibold text-[#0F172A]">
            Keseimbangan Ukuran Cluster
          </h3>
          <div className="space-y-3.5">
            {mlMetadata.clusterProfiles.map((p) => {
              const st = getSegmentBadgeStyle(p.segmentLabel);
              return (
                <div key={p.clusterId} className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium text-[#0F172A]">
                      Cluster {p.clusterId} · {p.segmentLabel}
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {formatNumber(p.customerCount)} ({formatPercentage(p.percentage)})
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, p.percentage)}%`,
                        backgroundColor: st.accentHex,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
