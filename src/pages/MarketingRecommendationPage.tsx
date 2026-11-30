import { ArrowRight, CheckCircle2, Megaphone } from 'lucide-react';
import type { AnalyticsWorkspace, SegmentLabel } from '../types/analytics.ts';
import {
  formatCurrency,
  formatNumber,
  formatPercentage,
  getSegmentBadgeStyle,
} from '../utils/formatters.ts';

interface MarketingRecommendationPageProps {
  workspace: AnalyticsWorkspace;
  onViewSegmentCustomers: (label: SegmentLabel) => void;
}

const DEFAULT_STRATEGIES: Record<
  SegmentLabel,
  { goal: string; actions: string[]; channel: string }
> = {
  'Pelanggan Terbaik': {
    goal: 'Pertahankan loyalitas dan maksimalkan nilai seumur hidup (CLV)',
    actions: [
      'Berikan akses eksklusif produk baru (early access) dan program VIP/loyalty tier tertinggi.',
      'Tawarkan pengiriman gratis tanpa minimum transaksi atau hadiah apresiasi personal.',
      'Libatkan dalam program referral dengan insentif khusus bagi pelanggan dan rekannya.',
    ],
    channel: 'Email Personal VIP · WhatsApp Concierge · Direct Mail',
  },
  'Pelanggan Setia': {
    goal: 'Tingkatkan nilai transaksi rata-rata (upsell & cross-sell)',
    actions: [
      'Rekomendasikan paket bundling produk pelengkap berdasarkan histori pembelian.',
      'Berikan poin reward berjenjang untuk mendorong peningkatan frekuensi belanja bulanan.',
      'Kirimkan penawaran langganan atau diskon bervolume untuk produk yang sering dibeli ulang.',
    ],
    channel: 'Email Automation · Push Notification · Loyalty Portal',
  },
  'Pelanggan Baru / Potensial': {
    goal: 'Dorong pembelian berulang kedua dan bangun kebiasaan belanja',
    actions: [
      'Kirimkan rangkaian email onboarding beserta voucher khusus untuk transaksi berikutnya.',
      'Soroti produk terlaris dan kategori populer dengan masa berlaku promo terbatas.',
      'Berikan pengingat stok atau produk terkait dalam 14–30 hari setelah pembelian terakhir.',
    ],
    channel: 'Welcome Email Series · Retargeting Ads · SMS Promo',
  },
  'Pelanggan Tidak Aktif': {
    goal: 'Aktifkan kembali (win-back) sebelum churn permanen',
    actions: [
      'Jalankan kampanye win-back dengan diskon agresif atau voucher comeback berbatas waktu.',
      'Kirimkan survei singkat untuk mengidentifikasi kendala pengalaman belanja sebelumnya.',
      'Fokuskan anggaran retargeting pada pelanggan dengan histori Monetary tinggi.',
    ],
    channel: 'Win-back Email Campaign · Social Retargeting',
  },
};

export function MarketingRecommendationPage({
  workspace,
  onViewSegmentCustomers,
}: MarketingRecommendationPageProps) {
  const { mlMetadata } = workspace;
  const profiles = mlMetadata.clusterProfiles;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {profiles.map((p) => {
          const st = getSegmentBadgeStyle(p.segmentLabel);
          const strat = DEFAULT_STRATEGIES[p.segmentLabel];
          const customActions = mlMetadata.marketingStrategies?.[p.segmentLabel];
          const actions = customActions && customActions.length > 0 ? customActions : strat.actions;

          return (
            <div
              key={p.clusterId}
              className={`overflow-hidden border rounded-2xl flex flex-col justify-between shadow-[0_1px_3px_rgba(27,42,74,0.04)] ${st.cardGradient} ${st.border}`}
            >
              <div className={`h-1.5 w-full ${st.topBar}`} />
              <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className={`text-xs font-semibold ${st.text}`}>{p.segmentLabel}</div>
                      <h2 className="mt-1.5 font-display text-base font-bold text-[#1B2A4A] leading-snug">
                        {strat.goal}
                      </h2>
                    </div>
                    <div className="text-right text-xs shrink-0">
                      <div className="font-mono font-semibold text-[#1B2A4A] tabular-nums">
                        {formatNumber(p.customerCount)} pelanggan
                      </div>
                      <div className="text-slate-500 mt-0.5 tabular-nums">
                        {formatPercentage(p.revenueShare)} revenue ({formatCurrency(p.totalRevenue)})
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-3 border-t border-[#E7EFFA]">
                    {actions.map((act, idx) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 mt-0.5"
                          style={{ color: st.accentHex }}
                        />
                        <span>{act}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3.5 border-t border-[#E7EFFA] flex items-center justify-between gap-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <Megaphone className="h-3.5 w-3.5" style={{ color: st.accentHex }} />
                    <span>{strat.channel}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onViewSegmentCustomers(p.segmentLabel)}
                    className={`inline-flex items-center gap-1 font-semibold transition-opacity hover:opacity-80 shrink-0 cursor-pointer ${st.text}`}
                  >
                    <span>Target Pelanggan</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
