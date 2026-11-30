import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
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
import type { ClusterMappingInfo, SegmentedCustomer } from '../../types/analytics.ts';
import { formatCurrency, formatNumber, getSegmentBadgeStyle } from '../../utils/formatters.ts';

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid rgba(15, 23, 42, 0.08)',
  borderRadius: '12px',
  boxShadow: '0 8px 24px -4px rgba(15, 23, 42, 0.08)',
  fontSize: '12px',
  fontFamily: '"Manrope", sans-serif',
  color: '#0F172A',
};

const AXIS_TICK_STYLE = {
  fontSize: 11,
  fill: '#64748B',
  fontFamily: '"IBM Plex Mono", monospace',
};

export function SegmentDonutChart({ profiles }: { profiles: ClusterMappingInfo[] }) {
  const data = profiles.map((p) => ({
    name: p.segmentLabel,
    value: p.customerCount,
    pct: p.percentage,
    color: getSegmentBadgeStyle(p.segmentLabel).accentHex,
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="48%"
            innerRadius={58}
            outerRadius={90}
            paddingAngle={2.5}
            stroke="#FFFFFF"
            strokeWidth={2}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={CHART_TOOLTIP_STYLE}
            formatter={(val: unknown, name: unknown) => [
              `${formatNumber(Number(val))} pelanggan`,
              String(name),
            ]}
          />
          <Legend
            wrapperStyle={{ fontSize: '12px', fontFamily: '"Manrope", sans-serif' }}
            iconType="circle"
            iconSize={8}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SegmentCustomerBarChart({ profiles }: { profiles: ClusterMappingInfo[] }) {
  const data = profiles.map((p) => ({
    name: getSegmentBadgeStyle(p.segmentLabel).shortLabel,
    fullName: p.segmentLabel,
    customers: p.customerCount,
    color: getSegmentBadgeStyle(p.segmentLabel).accentHex,
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: '#475569', fontFamily: '"Manrope", sans-serif' }}
            axisLine={{ stroke: '#E2E8F0' }}
            tickLine={false}
          />
          <YAxis tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={CHART_TOOLTIP_STYLE}
            cursor={{ fill: '#F8FAFC' }}
            formatter={(val: unknown) => [`${formatNumber(Number(val))} pelanggan`, 'Jumlah']}
          />
          <Bar dataKey="customers" radius={[8, 8, 0, 0]} maxBarSize={56}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SegmentRevenueBarChart({ profiles }: { profiles: ClusterMappingInfo[] }) {
  const data = profiles.map((p) => ({
    name: getSegmentBadgeStyle(p.segmentLabel).shortLabel,
    revenue: Math.round(p.totalRevenue),
    color: getSegmentBadgeStyle(p.segmentLabel).accentHex,
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 10, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: '#475569', fontFamily: '"Manrope", sans-serif' }}
            axisLine={{ stroke: '#E2E8F0' }}
            tickLine={false}
          />
          <YAxis
            tick={AXIS_TICK_STYLE}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `£${Math.round(Number(v) / 1000)}k`}
          />
          <Tooltip
            contentStyle={CHART_TOOLTIP_STYLE}
            cursor={{ fill: '#F8FAFC' }}
            formatter={(val: unknown) => [formatCurrency(Number(val)), 'Pendapatan']}
          />
          <Bar dataKey="revenue" radius={[8, 8, 0, 0]} maxBarSize={56}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CustomerVsRevenueComparativeChart({
  profiles,
}: {
  profiles: ClusterMappingInfo[];
}) {
  const data = profiles.map((p) => ({
    name: getSegmentBadgeStyle(p.segmentLabel).shortLabel,
    '% Pelanggan': Number(p.percentage.toFixed(2)),
    '% Pendapatan': Number(p.revenueShare.toFixed(2)),
  }));

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" vertical={false} />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: '#475569', fontFamily: '"Manrope", sans-serif' }}
            axisLine={{ stroke: '#E2E8F0' }}
            tickLine={false}
          />
          <YAxis tick={AXIS_TICK_STYLE} axisLine={false} tickLine={false} unit="%" />
          <Tooltip
            contentStyle={CHART_TOOLTIP_STYLE}
            cursor={{ fill: '#F8FAFC' }}
            formatter={(val: unknown) => [`${Number(val).toFixed(2)}%`]}
          />
          <Legend
            wrapperStyle={{ fontSize: '12px', fontFamily: '"Manrope", sans-serif' }}
            iconType="circle"
            iconSize={8}
          />
          <Bar dataKey="% Pelanggan" fill="#CBD5E1" radius={[6, 6, 0, 0]} maxBarSize={32} />
          <Bar dataKey="% Pendapatan" fill="#0F766E" radius={[6, 6, 0, 0]} maxBarSize={32} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PcaScatterChart({
  customers,
  profiles,
}: {
  customers: SegmentedCustomer[];
  profiles: ClusterMappingInfo[];
}) {
  // Sample deterministically up to 1200 points for smooth rendering
  const step = customers.length > 1200 ? Math.ceil(customers.length / 1200) : 1;
  const sampled = customers.filter((_, idx) => idx % step === 0);

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 12, right: 16, bottom: 12, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F6" />
          <XAxis
            type="number"
            dataKey="pca1"
            name="PCA 1"
            tick={AXIS_TICK_STYLE}
            axisLine={{ stroke: '#E2E8F0' }}
            tickLine={false}
          />
          <YAxis
            type="number"
            dataKey="pca2"
            name="PCA 2"
            tick={AXIS_TICK_STYLE}
            axisLine={{ stroke: '#E2E8F0' }}
            tickLine={false}
          />
          <ZAxis range={[28, 28]} />
          <Tooltip
            contentStyle={CHART_TOOLTIP_STYLE}
            cursor={{ strokeDasharray: '3 3', stroke: '#94A3B8' }}
            formatter={(val: unknown, name: unknown) => [Number(val).toFixed(3), String(name)]}
          />
          <Legend
            wrapperStyle={{ fontSize: '12px', fontFamily: '"Manrope", sans-serif' }}
            iconType="circle"
            iconSize={8}
          />
          {profiles.map((p) => {
            const pts = sampled.filter((c) => c.segmentLabel === p.segmentLabel);
            return (
              <Scatter
                key={p.segmentLabel}
                name={p.segmentLabel}
                data={pts}
                fill={getSegmentBadgeStyle(p.segmentLabel).accentHex}
                fillOpacity={0.76}
              />
            );
          })}
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
