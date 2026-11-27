import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import type {
  ClusterMappingInfo,
  RFMRecord,
  SegmentedCustomer,
  SegmentLabel,
} from '../../types/analytics.ts';
import { formatCurrency, formatNumber, getSegmentBadgeStyle } from '../../utils/formatters.ts';

export const SEGMENT_COLORS: Record<SegmentLabel, string> = {
  'Pelanggan Terbaik': '#10B981',
  'Pelanggan Setia': '#2563EB',
  'Pelanggan Baru / Potensial': '#D97706',
  'Pelanggan Tidak Aktif': '#64748B',
};

// 1. Donut Chart: Proporsi pelanggan pada 4 segmen
export function SegmentDonutChart({ profiles }: { profiles: ClusterMappingInfo[] }) {
  const data = profiles.map((p) => ({
    name: getSegmentBadgeStyle(p.segmentLabel).shortLabel,
    fullName: p.segmentLabel,
    customers: p.customerCount,
    percentage: Number(p.percentage.toFixed(1)),
    color: SEGMENT_COLORS[p.segmentLabel],
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="customers"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={56}
            outerRadius={92}
            paddingAngle={3}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(
              value: unknown,
              _name: unknown,
              item: { payload?: { fullName?: string; percentage?: number } }
            ) => [
              `${formatNumber(Number(value || 0))} pelanggan (${item?.payload?.percentage ?? 0}%)`,
              item?.payload?.fullName || 'Segmen',
            ]}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '11px' }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

// 2. Bar Chart: Jumlah pelanggan per segmen
export function SegmentCustomerBarChart({ profiles }: { profiles: ClusterMappingInfo[] }) {
  const data = profiles.map((p) => ({
    name: getSegmentBadgeStyle(p.segmentLabel).shortLabel,
    fullName: p.segmentLabel,
    customers: p.customerCount,
    percentage: Number(p.percentage.toFixed(1)),
    color: SEGMENT_COLORS[p.segmentLabel],
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
          <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
          <Tooltip
            formatter={(
              value: unknown,
              _name: unknown,
              item: { payload?: { fullName?: string; percentage?: number } }
            ) => [
              `${formatNumber(Number(value || 0))} pelanggan (${item?.payload?.percentage ?? 0}%)`,
              item?.payload?.fullName || 'Jumlah Pelanggan',
            ]}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
          <Bar dataKey="customers" name="Jumlah Pelanggan" radius={[4, 4, 0, 0]}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// 3. Bar Chart: Kontribusi pendapatan (GBP) per segmen
export function SegmentRevenueBarChart({ profiles }: { profiles: ClusterMappingInfo[] }) {
  const data = profiles.map((p) => ({
    name: getSegmentBadgeStyle(p.segmentLabel).shortLabel,
    fullName: p.segmentLabel,
    revenue: Number(p.totalRevenue.toFixed(2)),
    revenueShare: Number(p.revenueShare.toFixed(1)),
    color: SEGMENT_COLORS[p.segmentLabel],
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 8, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
          <YAxis
            tick={{ fontSize: 11, fill: '#64748B' }}
            tickFormatter={(v) => `£${Math.round(Number(v) / 1000)}k`}
          />
          <Tooltip
            formatter={(
              value: unknown,
              _name: unknown,
              item: { payload?: { fullName?: string; revenueShare?: number } }
            ) => [
              `${formatCurrency(Number(value || 0))} (${item?.payload?.revenueShare ?? 0}%)`,
              item?.payload?.fullName || 'Pendapatan',
            ]}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
          <Bar dataKey="revenue" name="Total Pendapatan (£)" radius={[4, 4, 0, 0]}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// 4. Comparative Chart: % Pelanggan vs % Kontribusi Pendapatan
export function CustomerVsRevenueComparativeChart({
  profiles,
}: {
  profiles: ClusterMappingInfo[];
}) {
  const data = profiles.map((p) => ({
    name: getSegmentBadgeStyle(p.segmentLabel).shortLabel,
    fullName: p.segmentLabel,
    customerPct: Number(p.percentage.toFixed(1)),
    revenuePct: Number(p.revenueShare.toFixed(1)),
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
          <YAxis
            tick={{ fontSize: 11, fill: '#64748B' }}
            tickFormatter={(v) => `${v}%`}
            domain={[0, 100]}
          />
          <Tooltip
            formatter={(value: unknown, name: unknown) => [
              `${Number(value || 0).toFixed(1)}%`,
              String(name),
            ]}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="customerPct" name="% Jumlah Pelanggan" fill="#2563EB" radius={[4, 4, 0, 0]} />
          <Bar
            dataKey="revenuePct"
            name="% Kontribusi Pendapatan"
            fill="#10B981"
            radius={[4, 4, 0, 0]}
          />
          <Line
            type="monotone"
            dataKey="revenuePct"
            name="Tren Kontribusi Revenue"
            stroke="#111827"
            strokeWidth={1.5}
            dot={{ r: 3 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

// 5. Scatter Plot PCA (PC1 vs PC2 dari StandardScaler(log1p(RFM)))
export function PcaScatterChart({
  customers,
  explainedVarianceRatio,
}: {
  customers: SegmentedCustomer[];
  explainedVarianceRatio: [number, number];
}) {
  const sampleLimit = 800;
  const stride = Math.max(1, Math.floor(customers.length / sampleLimit));

  const bySegment: Record<
    SegmentLabel,
    Array<{
      customerId: string;
      pca1: number;
      pca2: number;
      r: number;
      f: number;
      m: number;
    }>
  > = {
    'Pelanggan Terbaik': [],
    'Pelanggan Setia': [],
    'Pelanggan Baru / Potensial': [],
    'Pelanggan Tidak Aktif': [],
  };

  for (let i = 0; i < customers.length; i += stride) {
    const c = customers[i];
    if (!bySegment[c.segmentLabel]) continue;
    bySegment[c.segmentLabel].push({
      customerId: c.customerId,
      pca1: Number(c.pca1.toFixed(4)),
      pca2: Number(c.pca2.toFixed(4)),
      r: c.recency,
      f: c.frequency,
      m: c.monetary,
    });
  }

  const pc1Pct = (explainedVarianceRatio[0] * 100).toFixed(1);
  const pc2Pct = (explainedVarianceRatio[1] * 100).toFixed(1);

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 12, right: 16, bottom: 20, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis
            type="number"
            dataKey="pca1"
            name={`PC1 (${pc1Pct}%)`}
            tick={{ fontSize: 11, fill: '#64748B' }}
            label={{
              value: `Principal Component 1 (${pc1Pct}% variance)`,
              position: 'insideBottom',
              offset: -10,
              fontSize: 11,
              fill: '#475569',
            }}
          />
          <YAxis
            type="number"
            dataKey="pca2"
            name={`PC2 (${pc2Pct}%)`}
            tick={{ fontSize: 11, fill: '#64748B' }}
            label={{
              value: `PC2 (${pc2Pct}%)`,
              angle: -90,
              position: 'insideLeft',
              fontSize: 11,
              fill: '#475569',
            }}
          />
          <ZAxis range={[30, 30]} />
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const point = payload[0]?.payload as {
                customerId: string;
                pca1: number;
                pca2: number;
                r: number;
                f: number;
                m: number;
              };
              const segName = payload[0]?.name;
              return (
                <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-sm text-xs space-y-1">
                  <div className="font-mono font-semibold text-[#111827]">
                    CustomerID: {point.customerId}
                  </div>
                  <div className="text-slate-600 font-medium">{segName}</div>
                  <div className="font-mono text-[11px] text-slate-500">
                    PC1: {point.pca1.toFixed(2)} · PC2: {point.pca2.toFixed(2)}
                  </div>
                  <div className="pt-1 border-t border-slate-100 font-mono tabular-nums text-slate-700">
                    R: {point.r} hari · F: {point.f} · M: {formatCurrency(point.m)}
                  </div>
                </div>
              );
            }}
          />
          <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
          <Scatter
            name="Pelanggan Terbaik"
            data={bySegment['Pelanggan Terbaik']}
            fill={SEGMENT_COLORS['Pelanggan Terbaik']}
          />
          <Scatter
            name="Pelanggan Setia"
            data={bySegment['Pelanggan Setia']}
            fill={SEGMENT_COLORS['Pelanggan Setia']}
          />
          <Scatter
            name="Pelanggan Baru / Potensial"
            data={bySegment['Pelanggan Baru / Potensial']}
            fill={SEGMENT_COLORS['Pelanggan Baru / Potensial']}
          />
          <Scatter
            name="Pelanggan Tidak Aktif"
            data={bySegment['Pelanggan Tidak Aktif']}
            fill={SEGMENT_COLORS['Pelanggan Tidak Aktif']}
          />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}

// 6. Interactive Boxplot (Min, Q1, Median, Q3, Max, Mean) per segmen untuk R, F, atau M
export function SegmentBoxplotChart({
  profiles,
  metric,
}: {
  profiles: ClusterMappingInfo[];
  metric: 'recency' | 'frequency' | 'monetary';
}) {
  const statsList = profiles.map((p) => {
    const s =
      metric === 'recency'
        ? p.recencyStats
        : metric === 'frequency'
        ? p.frequencyStats
        : p.monetaryStats;
    return {
      label: getSegmentBadgeStyle(p.segmentLabel).shortLabel,
      fullLabel: p.segmentLabel,
      color: SEGMENT_COLORS[p.segmentLabel],
      ...s,
    };
  });

  // Use Q1..Q3 box + 1.5*IQR whisker cap for clean legibility when max has extreme B2B wholesale outliers,
  // while still reporting true Min & Max in the tooltip and summary!
  const whiskerTops = statsList.map((s) => {
    const iqr = s.q3 - s.q1;
    const upperFence = s.q3 + 1.5 * Math.max(iqr, 1);
    return Math.min(s.max, upperFence);
  });
  const globalMin = Math.min(...statsList.map((s) => s.min));
  const globalMax = Math.max(...whiskerTops, ...statsList.map((s) => s.q3), 1);
  const range = Math.max(1e-6, globalMax - globalMin);

  const svgWidth = 560;
  const svgHeight = 250;
  const padTop = 20;
  const padBottom = 42;
  const padLeft = 58;
  const padRight = 20;
  const plotH = svgHeight - padTop - padBottom;
  const plotW = svgWidth - padLeft - padRight;

  const yOf = (val: number) => {
    const clamped = Math.min(globalMax, Math.max(globalMin, val));
    return padTop + plotH - ((clamped - globalMin) / range) * plotH;
  };

  const formatTick = (v: number) =>
    metric === 'monetary' ? `£${Math.round(v)}` : `${Math.round(v)}`;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => globalMin + t * range);

  return (
    <div className="w-full space-y-2">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="w-full h-60 overflow-visible"
        role="img"
        aria-label={`Boxplot ${metric} per segmen`}
      >
        {/* Grid & Y Axis Ticks */}
        {ticks.map((tickVal, idx) => {
          const y = yOf(tickVal);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                x2={svgWidth - padRight}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="#64748B"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatTick(tickVal)}
              </text>
            </g>
          );
        })}

        {/* Boxes per segment */}
        {statsList.map((s, idx) => {
          const slotW = plotW / statsList.length;
          const cx = padLeft + slotW * idx + slotW / 2;
          const boxW = Math.min(44, slotW * 0.48);

          const iqr = s.q3 - s.q1;
          const upperWhiskerVal = Math.min(s.max, s.q3 + 1.5 * Math.max(iqr, 1));
          const lowerWhiskerVal = Math.max(s.min, s.q1 - 1.5 * Math.max(iqr, 1));

          const yTopWhisker = yOf(upperWhiskerVal);
          const yQ3 = yOf(s.q3);
          const yMed = yOf(s.median);
          const yQ1 = yOf(s.q1);
          const yBotWhisker = yOf(lowerWhiskerVal);
          const boxHeight = Math.max(2, yQ1 - yQ3);

          return (
            <g key={s.fullLabel}>
              <title>
                {`${s.fullLabel}\nMin: ${formatTick(s.min)} | Q1: ${formatTick(s.q1)} | Median: ${formatTick(s.median)} | Mean: ${formatTick(s.mean)} | Q3: ${formatTick(s.q3)} | Max: ${formatTick(s.max)}`}
              </title>
              {/* Whisker vertical line */}
              <line
                x1={cx}
                x2={cx}
                y1={yTopWhisker}
                y2={yBotWhisker}
                stroke={s.color}
                strokeWidth="1.5"
              />
              {/* Top cap */}
              <line
                x1={cx - 10}
                x2={cx + 10}
                y1={yTopWhisker}
                y2={yTopWhisker}
                stroke={s.color}
                strokeWidth="1.5"
              />
              {/* Bottom cap */}
              <line
                x1={cx - 10}
                x2={cx + 10}
                y1={yBotWhisker}
                y2={yBotWhisker}
                stroke={s.color}
                strokeWidth="1.5"
              />
              {/* IQR Box */}
              <rect
                x={cx - boxW / 2}
                y={yQ3}
                width={boxW}
                height={boxHeight}
                fill={s.color}
                fillOpacity="0.2"
                stroke={s.color}
                strokeWidth="2"
                rx="3"
              />
              {/* Median Line */}
              <line
                x1={cx - boxW / 2}
                x2={cx + boxW / 2}
                y1={yMed}
                y2={yMed}
                stroke="#111827"
                strokeWidth="2.2"
              />
              {/* X label */}
              <text
                x={cx}
                y={svgHeight - 16}
                textAnchor="middle"
                fontSize="10"
                fill="#334155"
                fontWeight="600"
              >
                {s.label}
              </text>
              <text
                x={cx}
                y={svgHeight - 4}
                textAnchor="middle"
                fontSize="9"
                fill="#64748B"
                fontFamily="JetBrains Mono, monospace"
              >
                Med: {metric === 'monetary' ? `£${s.median.toFixed(0)}` : s.median.toFixed(1)}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Compact Exact Quantile Table */}
      <div className="overflow-x-auto border-t border-slate-100 pt-2">
        <table className="w-full text-[11px] font-mono tabular-nums">
          <thead>
            <tr className="text-slate-400">
              <th className="py-1 text-left font-sans font-medium">Segmen</th>
              <th className="py-1 text-right font-medium">Min</th>
              <th className="py-1 text-right font-medium">Q1</th>
              <th className="py-1 text-right font-medium">Med</th>
              <th className="py-1 text-right font-medium">Q3</th>
              <th className="py-1 text-right font-medium">Max</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {statsList.map((s) => {
              const fmt = (n: number) =>
                metric === 'monetary' ? formatCurrency(n) : formatNumber(n, 1);
              return (
                <tr key={s.fullLabel}>
                  <td className="py-1 font-sans font-medium text-[#111827]">{s.label}</td>
                  <td className="py-1 text-right">{fmt(s.min)}</td>
                  <td className="py-1 text-right">{fmt(s.q1)}</td>
                  <td className="py-1 text-right font-semibold text-[#111827]">{fmt(s.median)}</td>
                  <td className="py-1 text-right">{fmt(s.q3)}</td>
                  <td className="py-1 text-right">{fmt(s.max)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 7. Histogram RFM
export function RfmHistogramChart({
  records,
  metric,
  barColor,
}: {
  records: RFMRecord[];
  metric: 'recency' | 'frequency' | 'monetary';
  barColor: string;
}) {
  const values = records.map((r) => r[metric]).filter((v) => Number.isFinite(v));
  if (values.length === 0) return null;

  const sorted = [...values].sort((a, b) => a - b);
  const p98 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98))];
  const minVal = sorted[0];
  const upperBound = metric === 'recency' ? sorted[sorted.length - 1] : Math.max(minVal + 1, p98);

  const binCount = 10;
  const step = Math.max(1e-6, (upperBound - minVal) / binCount);
  const bins = Array.from({ length: binCount }, (_, i) => {
    const start = minVal + i * step;
    const end = start + step;
    const label =
      metric === 'monetary' ? `£${Math.round(start)}` : `${Math.round(start)}–${Math.round(end)}`;
    return { range: label, count: 0 };
  });

  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    const idx = Math.min(binCount - 1, Math.max(0, Math.floor((v - minVal) / step)));
    bins[idx].count += 1;
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={bins} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="range" tick={{ fontSize: 10, fill: '#64748B' }} interval={1} />
          <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
          <Tooltip
            formatter={(val: unknown) => [`${formatNumber(Number(val || 0))} pelanggan`, 'Jumlah']}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
          <Bar dataKey="count" name="Frekuensi Pelanggan" fill={barColor} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// 8. Customer Detail Comparison Chart
export function CustomerComparisonChart({
  customer,
  segmentMean,
  globalMean,
}: {
  customer: SegmentedCustomer;
  segmentMean: { recency: number; frequency: number; monetary: number };
  globalMean: { recency: number; frequency: number; monetary: number };
}) {
  const toIndex = (val: number, base: number) =>
    base > 0 ? Number(((val / base) * 100).toFixed(1)) : 0;

  const data = [
    {
      metric: 'Recency (hari)',
      Pelanggan: toIndex(customer.recency, globalMean.recency),
      RataRataSegmen: toIndex(segmentMean.recency, globalMean.recency),
      RataRataGlobal: 100,
    },
    {
      metric: 'Frequency',
      Pelanggan: toIndex(customer.frequency, globalMean.frequency),
      RataRataSegmen: toIndex(segmentMean.frequency, globalMean.frequency),
      RataRataGlobal: 100,
    },
    {
      metric: 'Monetary (£)',
      Pelanggan: toIndex(customer.monetary, globalMean.monetary),
      RataRataSegmen: toIndex(segmentMean.monetary, globalMean.monetary),
      RataRataGlobal: 100,
    },
  ];

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="metric" tick={{ fontSize: 12, fill: '#475569' }} />
          <YAxis tick={{ fontSize: 11, fill: '#64748B' }} tickFormatter={(v) => `${v}%`} />
          <Tooltip
            formatter={(value: unknown, name: unknown) => [
              `${Number(value || 0).toFixed(1)}% dari rata-rata global`,
              String(name),
            ]}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E2E8F0',
              borderRadius: '8px',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar
            dataKey="Pelanggan"
            name={`Customer ${customer.customerId}`}
            fill="#2563EB"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="RataRataSegmen"
            name="Rata-rata Segmen"
            fill="#10B981"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="RataRataGlobal"
            name="Baseline Global (100%)"
            fill="#CBD5E1"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
