import { CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsWorkspace } from '../types/analytics.ts';
import { formatNumber, formatPercentage } from '../utils/formatters.ts';

interface ModelEvaluationPageProps {
  workspace: AnalyticsWorkspace;
}

export function ModelEvaluationPage({ workspace }: ModelEvaluationPageProps) {
  const { mlMetadata, preprocessing } = workspace;
  const ev = mlMetadata.evaluation;

  const cards = [
    {
      title: 'Silhouette Score',
      value: ev.silhouetteScore.toFixed(4),
      targetLabel: `Target >= ${ev.targets.silhouetteMin.toFixed(2)}`,
      passed: ev.silhouetteScore >= ev.targets.silhouetteMin,
      interpretation:
        'Semakin tinggi (mendekati +1) semakin baik, menandakan anggota cluster lebih rapat dan terpisah jelas dari cluster lain.',
    },
    {
      title: 'Davies-Bouldin Index',
      value: ev.daviesBouldinIndex.toFixed(4),
      targetLabel: `Target <= ${ev.targets.daviesBouldinMax.toFixed(2)}`,
      passed: ev.daviesBouldinIndex <= ev.targets.daviesBouldinMax,
      interpretation:
        'Semakin rendah (mendekati 0) semakin baik, menunjukkan kesamaan antarkluster rendah dan separasi antarcluster kuat.',
    },
    {
      title: 'Stabilitas ARI',
      value: ev.stabilityAri.toFixed(4),
      targetLabel: `Target >= ${ev.targets.ariMin.toFixed(2)}`,
      passed: ev.stabilityAri >= ev.targets.ariMin,
      interpretation:
        'Semakin mendekati 1 semakin stabil, membuktikan hasil clustering konsisten meskipun inisialisasi seed acak berbeda.',
    },
    {
      title: 'Cluster Terkecil (%)',
      value: `${ev.smallestClusterPct.toFixed(2)}%`,
      targetLabel: `Target >= ${ev.targets.smallestClusterMinPct}%`,
      passed: ev.smallestClusterPct >= ev.targets.smallestClusterMinPct,
      interpretation:
        'Setiap segmen minimal memiliki 5% dari total pelanggan agar segmen cukup bermakna secara bisnis dan tidak didominasi outlier.',
    },
  ];

  const clusterSizeChartData = mlMetadata.clusterProfiles.map((p) => ({
    name: p.segmentLabel,
    percentage: Number(p.percentage.toFixed(2)),
    count: p.customerCount,
    passed: p.percentage >= ev.targets.smallestClusterMinPct,
  }));

  return (
    <div className="space-y-6">
      {/* 4 Evaluation Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div
            key={c.title}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">{c.title}</span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium ${
                  c.passed
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {c.passed ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <AlertTriangle className="h-3 w-3" />
                )}
                <span>{c.passed ? 'Memenuhi Target' : 'Perlu Tinjauan'}</span>
              </span>
            </div>

            <div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#111827]">
                {c.value}
              </div>
              <div className="mt-1 text-xs font-mono text-[#2563EB]">{c.targetLabel}</div>
            </div>

            <p className="pt-2 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
              {c.interpretation}
            </p>
          </div>
        ))}
      </div>

      {/* Model Configuration & Cluster Balance Visualization */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-3">
            <h2 className="text-sm font-bold text-[#111827]">
              Validasi Proporsi Anggota Cluster (Minimal 5% Pelanggan)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Garis putus-putus menandakan batas minimum 5% populasi per segmen sesuai target notebook
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={clusterSizeChartData}
                margin={{ top: 12, right: 16, left: 0, bottom: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) => `${v}%`}
                />
                <ReferenceLine
                  y={ev.targets.smallestClusterMinPct}
                  stroke="#D97706"
                  strokeDasharray="4 4"
                  label={{
                    value: 'Target Min 5%',
                    position: 'insideTopRight',
                    fontSize: 11,
                    fill: '#B45309',
                  }}
                />
                <Tooltip
                  formatter={(
                    val: unknown,
                    _name: unknown,
                    item: { payload?: { count?: number } }
                  ) => [
                    `${Number(val || 0).toFixed(2)}% (${formatNumber(item?.payload?.count || 0)} pelanggan)`,
                    'Proporsi Segmen',
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="percentage" name="% Anggota Segmen" radius={[4, 4, 0, 0]}>
                  {clusterSizeChartData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={entry.passed ? '#2563EB' : '#D97706'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-[#111827]">
              Spesifikasi Pipeline & Parameter Model Final
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Seluruh nilai evaluasi dihitung langsung dari model/bundle aktual
            </p>
          </div>

          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">Sumber Model</dt>
              <dd className="font-medium text-[#111827] text-right">{mlMetadata.engineDescription}</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">Urutan Fitur</dt>
              <dd className="font-mono text-[#111827]">Recency, Frequency, Monetary</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">Transformasi & Skaler</dt>
              <dd className="font-mono text-[#111827]">np.log1p() → StandardScaler</dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">Konfigurasi K-Means</dt>
              <dd className="font-mono text-[#111827]">
                k={mlMetadata.nClusters}, init={mlMetadata.initMethod}, n_init={mlMetadata.nInit}, seed={mlMetadata.randomState}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">Inertia (WCSS)</dt>
              <dd className="font-mono tabular-nums text-[#111827]">
                {mlMetadata.inertia.toFixed(2)}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">PCA Explained Variance</dt>
              <dd className="font-mono tabular-nums text-[#111827]">
                PC1 {formatPercentage(mlMetadata.pcaExplainedVarianceRatio[0] * 100)} · PC2{' '}
                {formatPercentage(mlMetadata.pcaExplainedVarianceRatio[1] * 100)}
              </dd>
            </div>
            <div className="py-2 flex justify-between gap-4">
              <dt className="text-slate-500">Total Pelanggan Dievaluasi</dt>
              <dd className="font-mono tabular-nums text-[#111827]">
                {formatNumber(preprocessing.uniqueCustomers)} pelanggan
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
