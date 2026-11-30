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
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBackToSegmentation}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0F172A] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali</span>
          </button>
          <div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                Customer <span className="font-mono">#{customer.customerId}</span>
              </h2>
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className={`text-xs font-semibold ${style.text}`}>
                {customer.segmentLabel}
              </span>
            </div>
            <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1">
                <Globe className="h-3.5 w-3.5 text-slate-400" />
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
            className="w-full pl-9 pr-3.5 py-2 text-xs border border-slate-200 rounded-xl bg-[#FAFAFB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
          />
          {matchingCustomers.length > 0 && (
            <div className="absolute right-0 left-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg z-20 divide-y divide-slate-100 overflow-hidden">
              {matchingCustomers.map((m) => (
                <button
                  key={m.customerId}
                  type="button"
                  onClick={() => {
                    onSelectCustomer(m.customerId);
                    setSearchId('');
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-xs hover:bg-slate-50 flex justify-between cursor-pointer"
                >
                  <span className="font-mono font-semibold text-[#0F172A]">{m.customerId}</span>
                  <span className="text-slate-500">{m.segmentLabel}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <div className="text-xs font-medium text-slate-500">Recency</div>
          <div className="mt-2 font-display text-2xl font-semibold tabular-nums text-[#0F172A]">
            {customer.recency} hari
          </div>
          <div className="text-[11px] text-slate-400 font-mono mt-1.5 tabular-nums">
            log1p={customer.logRecency.toFixed(3)} · z={customer.scaledRecency.toFixed(2)}
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <div className="text-xs font-medium text-slate-500">Frequency</div>
          <div className="mt-2 font-display text-2xl font-semibold tabular-nums text-[#0F172A]">
            {formatNumber(customer.frequency)} invoice
          </div>
          <div className="text-[11px] text-slate-400 font-mono mt-1.5 tabular-nums">
            log1p={customer.logFrequency.toFixed(3)} · z={customer.scaledFrequency.toFixed(2)}
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <div className="text-xs font-medium text-slate-500">Monetary</div>
          <div className="mt-2 font-display text-2xl font-semibold tabular-nums text-[#0F172A]">
            {formatCurrency(customer.monetary)}
          </div>
          <div className="text-[11px] text-slate-400 font-mono mt-1.5 tabular-nums">
            log1p={customer.logMonetary.toFixed(3)} · z={customer.scaledMonetary.toFixed(2)}
          </div>
        </div>
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <div className="text-xs font-medium text-slate-500">Rata-Rata Nilai Order</div>
          <div className="mt-2 font-display text-2xl font-semibold tabular-nums text-[#0F172A]">
            {formatCurrency(customer.avgOrderValue)}
          </div>
          <div className="text-[11px] text-slate-400 font-mono mt-1.5 tabular-nums">
            PCA: ({customer.pca1.toFixed(3)}, {customer.pca2.toFixed(3)})
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[#0F766E]" />
            <h3 className="font-display text-base font-semibold text-[#0F172A]">
              Riwayat Transaksi Bersih ({formatNumber(txs.length)} item)
            </h3>
          </div>
        </div>

        <div className="overflow-x-auto border-y border-slate-200/80">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAFAFB] border-b border-slate-200 text-slate-600">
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
            <tbody className="divide-y divide-slate-100">
              {txs.slice(0, 100).map((tx, idx) => (
                <tr key={`${tx.InvoiceNo}-${tx.StockCode}-${idx}`} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-2.5 px-3 font-mono text-[#0F172A]">{tx.InvoiceNo}</td>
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
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-[#0F172A]">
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
