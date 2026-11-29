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
            cy="50%"
            innerRadius={56}
            outerRadius={88}
            paddingAngle={2}
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            formatter={(val: unknown, name: unknown) => [
              `${formatNumber(Number(val))} pelanggan`,
              String(name),
            ]}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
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
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
          <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
          <Tooltip
            formatter={(val: unknown) => [`${formatNumber(Number(val))} pelanggan`, 'Jumlah']}
          />
          <Bar dataKey="customers" radius={[6, 6, 0, 0]}>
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
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
          <YAxis
            tick={{ fontSize: 11, fill: '#475569' }}
            tickFormatter={(v) => `£${Math.round(Number(v) / 1000)}k`}
          />
          <Tooltip formatter={(val: unknown) => [formatCurrency(Number(val)), 'Pendapatan']} />
          <Bar dataKey="revenue" radius={[6, 6, 0, 0]}>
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
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
          <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit="%" />
          <Tooltip formatter={(val: unknown) => [`${Number(val).toFixed(2)}%`]} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="% Pelanggan" fill="#94A3B8" radius={[4, 4, 0, 0]} />
          <Bar dataKey="% Pendapatan" fill="#2563EB" radius={[4, 4, 0, 0]} />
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
          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
          <XAxis
            type="number"
            dataKey="pca1"
            name="PCA 1"
            tick={{ fontSize: 11, fill: '#475569' }}
          />
          <YAxis
            type="number"
            dataKey="pca2"
            name="PCA 2"
            tick={{ fontSize: 11, fill: '#475569' }}
          />
          <ZAxis range={[28, 28]} />
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            formatter={(val: unknown, name: unknown) => [Number(val).toFixed(3), String(name)]}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          {profiles.map((p) => {
            const pts = sampled.filter((c) => c.segmentLabel === p.segmentLabel);
            return (
              <Scatter
                key={p.segmentLabel}
                name={p.segmentLabel}
                data={pts}
                fill={getSegmentBadgeStyle(p.segmentLabel).accentHex}
                fillOpacity={0.72}
              />
            );
          })}
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
