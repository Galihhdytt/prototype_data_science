import { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, Globe, Package, Search, ShoppingCart } from 'lucide-react';
import { CustomerComparisonChart } from '../components/charts/SegmentCharts.tsx';
import type { AnalyticsWorkspace, SegmentedCustomer, SegmentLabel } from '../types/analytics.ts';
import {
  formatCurrency,
  formatDateShort,
  formatNumber,
  getSegmentBadgeStyle,
} from '../utils/formatters.ts';

interface CustomerDetailPageProps {
  workspace: AnalyticsWorkspace;
  selectedCustomerId: string | null;
  onSelectCustomer: (customerId: string) => void;
  onBackToSegmentation: () => void;
}

const SEGMENT_STRATEGIES: Record<SegmentLabel, string[]> = {
  'Pelanggan Terbaik': [
    'Masukkan pelanggan ke dalam Program VIP dengan layanan prioritas.',
    'Berikan akses awal produk baru (early access) sebelum rilis umum.',
    'Berikan hadiah eksklusif atau apresiasi khusus pelanggan utama.',
    'Ajak berpartisipasi dalam program referral dan ulasan produk terkurasi.',
  ],
  'Pelanggan Setia': [
    'Lakukan cross-selling produk pelengkap yang relevan dengan pembelian rutinnya.',
    'Tawarkan paket bundling hemat untuk meningkatkan nilai rata-rata keranjang.',
    'Berikan diskon bertingkat berdasarkan total belanja atau jumlah item.',
    'Libatkan pelanggan dalam program poin loyalitas agar tetap konsisten bertransaksi.',
  ],
  'Pelanggan Baru / Potensial': [
    'Kirimkan email sambutan personal untuk memperkenalkan kategori produk unggulan.',
    'Berikan voucher pembelian kedua dengan batas waktu agar segera melakukan repeat order.',
    'Tampilkan rekomendasi produk populer yang paling diminati pelanggan lain.',
  ],
  'Pelanggan Tidak Aktif': [
    'Jalankan kampanye win-back terarah untuk menarik kembali perhatian pelanggan.',
    'Tawarkan diskon terbatas waktu (flash voucher) dengan urgensi yang jelas.',
    'Kirimkan survei singkat mengenai alasan berhenti bertransaksi sebagai bahan evaluasi.',
    'Terapkan pengeluaran pemasaran yang efisien (prioritaskan kanal berbiaya rendah seperti email otomatis).',
  ],
};

export function CustomerDetailPage({
  workspace,
  selectedCustomerId,
  onSelectCustomer,
  onBackToSegmentation,
}: CustomerDetailPageProps) {
  const {
    segmentedCustomers,
    mlMetadata,
    rfmStats,
    customerTransactionsIndex,
    preprocessing,
  } = workspace;
  const [lookupInput, setLookupInput] = useState('');
  const [txPage, setTxPage] = useState(1);
  const txPageSize = 15;

  const customer: SegmentedCustomer | undefined = useMemo(() => {
    if (selectedCustomerId) {
      const found = segmentedCustomers.find((c) => c.customerId === selectedCustomerId);
      if (found) return found;
    }
    return [...segmentedCustomers].sort((a, b) => b.monetary - a.monetary)[0];
  }, [segmentedCustomers, selectedCustomerId]);

  const matchingIds = useMemo(() => {
    const q = lookupInput.trim().toLowerCase();
    if (!q) return [];
    return segmentedCustomers
      .filter((c) => c.customerId.toLowerCase().includes(q))
      .slice(0, 8);
  }, [segmentedCustomers, lookupInput]);

  if (!customer) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        Data pelanggan tidak ditemukan.
      </div>
    );
  }

  const profile = mlMetadata.clusterProfiles.find((p) => p.clusterId === customer.cluster);
  const transactions = customerTransactionsIndex[customer.customerId] || [];
  const totalTxPages = Math.max(1, Math.ceil(transactions.length / txPageSize));
  const safeTxPage = Math.min(txPage, totalTxPages);
  const txSlice = transactions.slice((safeTxPage - 1) * txPageSize, safeTxPage * txPageSize);
  const badgeStyle = getSegmentBadgeStyle(customer.segmentLabel);

  const topCustomerProducts = useMemo(() => {
    const map = new Map<string, { desc: string; qty: number; rev: number }>();
    for (const t of transactions) {
      const key = t.StockCode || t.Description;
      const cur = map.get(key);
      if (cur) {
        cur.qty += t.Quantity;
        cur.rev += t.TotalAmount;
      } else {
        map.set(key, { desc: t.Description, qty: t.Quantity, rev: t.TotalAmount });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.rev - a.rev)
      .slice(0, 3);
  }, [transactions]);

  const recencyComparison =
    customer.recency <= rfmStats.recency.median
      ? `lebih baru dibandingkan median populasi (${rfmStats.recency.median.toFixed(0)} hari)`
      : `lebih lama dibandingkan median populasi (${rfmStats.recency.median.toFixed(0)} hari)`;

  const monetaryComparison =
    customer.monetary >= rfmStats.monetary.mean
      ? `di atas rata-rata belanja populasi (${formatCurrency(rfmStats.monetary.mean)})`
      : `di bawah rata-rata belanja populasi (${formatCurrency(rfmStats.monetary.mean)})`;

  const recommendations =
    mlMetadata.marketingStrategies?.[customer.segmentLabel] ||
    SEGMENT_STRATEGIES[customer.segmentLabel] ||
    [];

  return (
    <div className="space-y-6">
      {/* Top Lookup & Navigation Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToSegmentation}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 hover:text-[#111827] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Customer Segmentation</span>
        </button>

        <div className="relative w-full sm:w-80">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
            placeholder="Cari CustomerID lain..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
          {matchingIds.length > 0 && (
            <div className="absolute right-0 left-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg z-20 max-h-56 overflow-y-auto divide-y divide-slate-100">
              {matchingIds.map((m) => (
                <button
                  key={m.customerId}
                  type="button"
                  onClick={() => {
                    onSelectCustomer(m.customerId);
                    setLookupInput('');
                    setTxPage(1);
                  }}
                  className="w-full px-3 py-2 text-left text-xs hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                >
                  <span className="font-mono font-semibold text-[#2563EB]">{m.customerId}</span>
                  <span className="text-slate-500">
                    {formatCurrency(m.monetary)} · {m.segmentLabel}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Customer Identity & RFM Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold font-mono text-[#111827]">
                CustomerID: {customer.customerId}
              </h2>
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded border text-xs font-medium ${badgeStyle.bg} ${badgeStyle.text} ${badgeStyle.border}`}
              >
                {customer.segmentLabel}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5" />
                <span>{customer.country}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                <span>Snapshot {formatDateShort(preprocessing.snapshotDateIso)}</span>
              </span>
              <span className="font-mono">Cluster {customer.cluster}</span>
            </div>
          </div>

          <div className="text-left md:text-right">
            <div className="text-xs text-slate-500">Rata-Rata Nilai per Invoice</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#111827]">
              {formatCurrency(customer.avgOrderValue)}
            </div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Recency</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#111827]">
              {formatNumber(customer.recency)} hari
            </div>
            <div className="mt-1 text-[11px] text-slate-500">Dari transaksi terakhir</div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Frequency</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#2563EB]">
              {formatNumber(customer.frequency)} invoice
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              {formatNumber(customer.transactionCount)} transaksi tercatat
            </div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Monetary</div>
            <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#10B981]">
              {formatCurrency(customer.monetary)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">Total belanja (GBP)</div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Koordinat PCA</div>
            <div className="mt-1 text-xs font-mono tabular-nums text-[#111827] leading-relaxed">
              PC1: {customer.pca1.toFixed(3)}
              <br />
              PC2: {customer.pca2.toFixed(3)}
            </div>
          </div>
        </div>
      </div>

      {/* Chart + Characteristics & Marketing Strategy */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-bold text-[#111827]">
            Perbandingan Karakteristik Pelanggan vs Segmen
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Indeks relatif (%) terhadap rata-rata global (100% = rata-rata seluruh pelanggan)
          </p>
          <CustomerComparisonChart
            customer={customer}
            segmentMean={{
              recency: profile?.meanRecency ?? customer.recency,
              frequency: profile?.meanFrequency ?? customer.frequency,
              monetary: profile?.meanMonetary ?? customer.monetary,
            }}
            globalMean={{
              recency: rfmStats.recency.mean,
              frequency: rfmStats.frequency.mean,
              monetary: rfmStats.monetary.mean,
            }}
          />
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <h3 className="text-sm font-bold text-[#111827]">Karakteristik Pelanggan</h3>
            <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
              Pelanggan <span className="font-mono font-semibold text-[#111827]">{customer.customerId}</span>{' '}
              termasuk dalam segmen <strong>{customer.segmentLabel}</strong> (Cluster {customer.cluster}).
              Transaksi terakhir tercatat <strong>{customer.recency} hari</strong> sebelum tanggal snapshot ({recencyComparison}), dengan{' '}
              <strong>{customer.frequency} invoice unik</strong> dan total belanja{' '}
              <strong>{formatCurrency(customer.monetary)}</strong> ({monetaryComparison}).
            </p>
          </div>

          {topCustomerProducts.length > 0 && (
            <div className="pt-4 border-t border-slate-100">
              <h4 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Package className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Produk Teratas yang Dibeli</span>
              </h4>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                {topCustomerProducts.map((item) => (
                  <li key={item.desc} className="flex items-center justify-between gap-2">
                    <span className="truncate">{item.desc}</span>
                    <span className="font-mono tabular-nums text-[#111827] shrink-0">
                      {item.qty} pcs · {formatCurrency(item.rev)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100">
            <h4 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <ShoppingCart className="h-3.5 w-3.5 text-[#10B981]" />
              <span>Rekomendasi Pemasaran ({customer.segmentLabel})</span>
            </h4>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-600 list-disc pl-4">
              {recommendations.map((rec, i) => (
                <li key={i} className="leading-relaxed">
                  {rec}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Purchase History if available */}
      {transactions.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#111827]">
              Riwayat Transaksi Bersih ({formatNumber(transactions.length)} item)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Seluruh transaksi valid milik CustomerID {customer.customerId} setelah pembersihan data
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">InvoiceNo</th>
                  <th className="py-2.5 px-3 font-semibold">Tanggal</th>
                  <th className="py-2.5 px-3 font-semibold">StockCode</th>
                  <th className="py-2.5 px-3 font-semibold">Description</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Qty</th>
                  <th className="py-2.5 px-3 font-semibold text-right">UnitPrice</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {txSlice.map((tx, idx) => (
                  <tr key={`${tx.InvoiceNo}-${tx.StockCode}-${idx}`} className="hover:bg-slate-50">
                    <td className="py-2 px-3 font-mono text-[#111827]">{tx.InvoiceNo}</td>
                    <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">
                      {formatDateShort(tx.InvoiceDate)}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-700">{tx.StockCode}</td>
                    <td className="py-2 px-3 text-slate-700 max-w-xs truncate">{tx.Description}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{tx.Quantity}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">
                      {formatCurrency(tx.UnitPrice)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-[#111827]">
                      {formatCurrency(tx.TotalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalTxPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="tabular-nums">
                Halaman {safeTxPage} dari {totalTxPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeTxPage <= 1}
                  onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={safeTxPage >= totalTxPages}
                  onClick={() => setTxPage((p) => Math.min(totalTxPages, p + 1))}
                  className="px-3 py-1.5 rounded border border-slate-200 bg-white text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
