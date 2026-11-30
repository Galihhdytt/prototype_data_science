import { useMemo, useState } from 'react';
import { ArrowLeft, Globe, Search, ShoppingBag } from 'lucide-react';
import type { AnalyticsWorkspace } from '../types/analytics.ts';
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

export function CustomerDetailPage({
  workspace,
  selectedCustomerId,
  onSelectCustomer,
  onBackToSegmentation,
}: CustomerDetailPageProps) {
  const { segmentedCustomers, customerTransactionsIndex } = workspace;
  const [searchId, setSearchId] = useState('');

  const customer = useMemo(() => {
    if (selectedCustomerId) {
      const found = segmentedCustomers.find((c) => c.customerId === selectedCustomerId);
      if (found) return found;
    }
    return segmentedCustomers[0] ?? null;
  }, [segmentedCustomers, selectedCustomerId]);

  const matchingCustomers = useMemo(() => {
    const q = searchId.trim().toLowerCase();
    if (!q) return [];
    return segmentedCustomers
      .filter((c) => c.customerId.toLowerCase().includes(q))
      .slice(0, 8);
  }, [segmentedCustomers, searchId]);

  if (!customer) return null;

  const txs = customerTransactionsIndex[customer.customerId] || [];
  const style = getSegmentBadgeStyle(customer.segmentLabel);

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className={`overflow-hidden border rounded-2xl shadow-[0_1px_3px_rgba(27,42,74,0.04)] ${style.cardGradient} ${style.border}`}>
        <div className={`h-1.5 w-full ${style.topBar}`} />
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackToSegmentation}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE5F2] bg-white text-xs font-medium text-[#1B2A4A] hover:bg-[#F3F7FD] hover:border-[#BFD0EA] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>Kembali</span>
            </button>
            <div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2 className="font-display text-xl font-bold text-[#1B2A4A]">
                  Customer <span className="font-mono">#{customer.customerId}</span>
                </h2>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className={`text-xs font-semibold ${style.text}`}>
                  {customer.segmentLabel}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1">
                  <Globe className="h-3.5 w-3.5 text-[#2563EB]" />
                  {customer.country}
                </span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="font-mono">Cluster {customer.cluster}</span>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="tabular-nums">
                  Periode: {formatDateShort(customer.firstPurchaseDate)} –{' '}
                  {formatDateShort(customer.lastPurchaseDate)}
                </span>
              </div>
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
              placeholder="Lompat ke CustomerID..."
              className="w-full pl-9 pr-3.5 py-2 text-xs border border-[#DCE5F2] rounded-xl bg-white/90 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
            />
            {matchingCustomers.length > 0 && (
              <div className="absolute right-0 left-0 mt-1.5 bg-white border border-[#DCE5F2] rounded-xl shadow-lg z-20 divide-y divide-[#EDF2FA] overflow-hidden">
                {matchingCustomers.map((m) => (
                  <button
                    key={m.customerId}
                    type="button"
                    onClick={() => {
                      onSelectCustomer(m.customerId);
                      setSearchId('');
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs hover:bg-[#F3F7FD] flex justify-between cursor-pointer"
                  >
                    <span className="font-mono font-semibold text-[#2563EB]">{m.customerId}</span>
                    <span className="text-slate-500">{m.segmentLabel}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-white via-white to-indigo-50/75 border border-indigo-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
          <div className="text-xs font-semibold text-indigo-800/80">Recency</div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1B2A4A]">
            {customer.recency} hari
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-1.5 tabular-nums">
            log1p={customer.logRecency.toFixed(3)} · z={customer.scaledRecency.toFixed(2)}
          </div>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-blue-50/75 border border-blue-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
          <div className="text-xs font-semibold text-blue-800/80">Frequency</div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1B2A4A]">
            {formatNumber(customer.frequency)} invoice
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-1.5 tabular-nums">
            log1p={customer.logFrequency.toFixed(3)} · z={customer.scaledFrequency.toFixed(2)}
          </div>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-teal-50/75 border border-teal-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
          <div className="text-xs font-semibold text-teal-800/80">Monetary</div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1B2A4A]">
            {formatCurrency(customer.monetary)}
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-1.5 tabular-nums">
            log1p={customer.logMonetary.toFixed(3)} · z={customer.scaledMonetary.toFixed(2)}
          </div>
        </div>
        <div className="bg-gradient-to-br from-white via-white to-amber-50/75 border border-amber-200/80 rounded-2xl p-5 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
          <div className="text-xs font-semibold text-amber-800/80">Rata-Rata Nilai Order</div>
          <div className="mt-2 font-display text-2xl font-bold tabular-nums text-[#1B2A4A]">
            {formatCurrency(customer.avgOrderValue)}
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-1.5 tabular-nums">
            PCA: ({customer.pca1.toFixed(3)}, {customer.pca2.toFixed(3)})
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <div className="bg-white/95 border border-[#D5E2F5] rounded-2xl p-6 space-y-4 shadow-[0_1px_3px_rgba(27,42,74,0.04)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[#0D9488]" />
            <h3 className="font-display text-base font-bold text-[#1B2A4A]">
              Riwayat Transaksi Bersih ({formatNumber(txs.length)} item)
            </h3>
          </div>
        </div>

        <div className="overflow-x-auto border-y border-[#DCE5F2]">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#EEF4FC] border-b border-[#DCE5F2] text-[#1E3A8A]/85">
              <tr>
                <th className="py-3 px-3 font-semibold">InvoiceNo</th>
                <th className="py-3 px-3 font-semibold">Tanggal</th>
                <th className="py-3 px-3 font-semibold">StockCode</th>
                <th className="py-3 px-3 font-semibold">Produk</th>
                <th className="py-3 px-3 font-semibold text-right">Qty</th>
                <th className="py-3 px-3 font-semibold text-right">Harga</th>
                <th className="py-3 px-3 font-semibold text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2FA]">
              {txs.slice(0, 100).map((tx, idx) => (
                <tr key={`${tx.InvoiceNo}-${tx.StockCode}-${idx}`} className="hover:bg-[#EEF4FF]/60 transition-colors">
                  <td className="py-2.5 px-3 font-mono text-[#1B2A4A]">{tx.InvoiceNo}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-500 tabular-nums">
                    {formatDateShort(tx.InvoiceDate)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">{tx.StockCode}</td>
                  <td className="py-2.5 px-3 text-slate-700 max-w-[260px] truncate">
                    {tx.Description}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{tx.Quantity}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {formatCurrency(tx.UnitPrice)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-[#1B2A4A]">
                    {formatCurrency(tx.TotalAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
