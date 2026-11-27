import { ArrowRight, Award, RefreshCw, Sparkles, TrendingUp } from 'lucide-react';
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

interface PlaybookConfig {
  icon: typeof Award;
  objective: string;
  channelPriority: string;
  tactics: Array<{ title: string; detail: string }>;
}

const SEGMENT_PLAYBOOKS: Record<SegmentLabel, PlaybookConfig> = {
  'Pelanggan Terbaik': {
    icon: Award,
    objective:
      'Menjaga retensi maksimal pelanggan bernilai tertinggi, mencegah churn, dan mendorong advokasi merek.',
    channelPriority: 'Program VIP Khusus / Email Personal / Undangan Eksklusif',
    tactics: [
      {
        title: 'Program VIP',
        detail:
          'Berikan status keanggotaan VIP dengan layanan pelanggan prioritas dan fasilitas bebas ongkos kirim khusus.',
      },
      {
        title: 'Akses Awal Produk Baru',
        detail:
          'Berikan kesempatan pre-order atau early access koleksi terbaru sebelum dirilis ke pelanggan umum.',
      },
      {
        title: 'Hadiah Eksklusif',
        detail:
          'Kirimkan hadiah apresiasi atau merchandise eksklusif pada momen ulang tahun maupun pencapaian belanja tertentu.',
      },
      {
        title: 'Program Referral dan Ulasan',
        detail:
          'Libatkan pelanggan terbaik dalam program referral berhadiah dan permintaan ulasan produk untuk menarik pelanggan baru berkualitas.',
      },
    ],
  },
  'Pelanggan Setia': {
    icon: TrendingUp,
    objective:
      'Meningkatkan nilai transaksi per keranjang (basket size) dan mengonversi pelanggan setia menuju segmen Pelanggan Terbaik.',
    channelPriority: 'Email Otomatis / Rekomendasi Checkout / Loyalty App',
    tactics: [
      {
        title: 'Cross-Selling',
        detail:
          'Tawarkan produk pelengkap yang sesuai dengan riwayat pembelian sebelumnya pada halaman keranjang dan email pasca-order.',
      },
      {
        title: 'Bundling Produk',
        detail:
          'Buat paket bundling beberapa produk populer dengan harga lebih hemat dibandingkan pembelian satuan.',
      },
      {
        title: 'Diskon Bertingkat',
        detail:
          'Terapkan skema potongan harga progresif (tiered discount) untuk mendorong peningkatan kuantitas setiap transaksi.',
      },
      {
        title: 'Program Poin',
        detail:
          'Berikan akumulasi poin di setiap invoice yang dapat ditukarkan pada pembelian berikutnya guna menjaga frekuensi belanja.',
      },
    ],
  },
  'Pelanggan Baru / Potensial': {
    icon: Sparkles,
    objective:
      'Membangun kebiasaan pembelian berulang (repeat purchase) secepat mungkin setelah transaksi pertama.',
    channelPriority: 'Onboarding Email / Voucher Pembelian Kedua / Katalog Populer',
    tactics: [
      {
        title: 'Email Sambutan',
        detail:
          'Kirimkan rangkaian email sambutan yang ramah dengan panduan produk unggulan dan jaminan layanan.',
      },
      {
        title: 'Voucher Pembelian Kedua',
        detail:
          'Berikan kupon diskon khusus untuk transaksi kedua dengan masa berlaku terbatas (misalnya 14 hari) untuk mempercepat repeat order.',
      },
      {
        title: 'Rekomendasi Produk Populer',
        detail:
          'Tampilkan daftar produk terlaris dengan ulasan tertinggi guna membantu pelanggan baru menemukan produk lain yang relevan.',
      },
    ],
  },
  'Pelanggan Tidak Aktif': {
    icon: RefreshCw,
    objective:
      'Memulihkan pelanggan yang lama tidak bertransaksi secara selektif dengan biaya pemasaran yang efisien.',
    channelPriority: 'Kampanye Win-Back Otomatis / Survei Singkat / Biaya Terkendali',
    tactics: [
      {
        title: 'Kampanye Win-Back',
        detail:
          'Jalankan pengiriman email reaktivasi otomatis bertahap kepada pelanggan dengan nilai Recency tertinggi.',
      },
      {
        title: 'Diskon Terbatas Waktu',
        detail:
          'Berikan penawaran diskon singkat dengan tenggat waktu jelas untuk memicu urgensi transaksi kembali.',
      },
      {
        title: 'Survei Alasan Berhenti Bertransaksi',
        detail:
          'Sertakan survei singkat 1–2 pertanyaan mengenai pengalaman atau kendala terdahulu sebagai masukan perbaikan layanan.',
      },
      {
        title: 'Pengeluaran Pemasaran yang Efisien',
        detail:
          'Batasi biaya akuisisi ulang dengan memfokuskan anggaran pada kanal otomatis berbiaya rendah dibandingkan promosi manual berbiaya tinggi.',
      },
    ],
  },
};

export function MarketingRecommendationPage({
  workspace,
  onViewSegmentCustomers,
}: MarketingRecommendationPageProps) {
  const { mlMetadata, segmentTopProducts } = workspace;

  return (
    <div className="space-y-6">
      {mlMetadata.clusterProfiles.map((profile) => {
        const playbook = SEGMENT_PLAYBOOKS[profile.segmentLabel];
        const Icon = playbook.icon;
        const style = getSegmentBadgeStyle(profile.segmentLabel);
        const topProducts = segmentTopProducts[profile.segmentLabel] || [];

        return (
          <section
            key={profile.clusterId}
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="flex items-start gap-3.5">
                <div
                  className={`h-10 w-10 rounded-lg border flex items-center justify-center shrink-0 ${style.bg} ${style.text} ${style.border}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-500 font-mono">
                    Cluster {profile.clusterId} · {formatNumber(profile.customerCount)} pelanggan (
                    {formatPercentage(profile.percentage)}) · Kontribusi Revenue{' '}
                    {formatPercentage(profile.revenueShare)}
                  </div>
                  <h2 className="mt-0.5 text-lg font-bold text-[#111827]">
                    {profile.segmentLabel}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-slate-600">{playbook.objective}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onViewSegmentCustomers(profile.segmentLabel)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111827] text-white text-xs font-medium hover:bg-slate-800 transition-colors self-start lg:self-center shrink-0 cursor-pointer"
              >
                <span>Target {formatNumber(profile.customerCount)} Pelanggan</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Rata-rata Recency</div>
                <div className="mt-0.5 font-mono font-bold text-[#111827] tabular-nums">
                  {profile.meanRecency.toFixed(1)} hari
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Rata-rata Frequency</div>
                <div className="mt-0.5 font-mono font-bold text-[#111827] tabular-nums">
                  {profile.meanFrequency.toFixed(2)} invoice
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Rata-rata Monetary</div>
                <div className="mt-0.5 font-mono font-bold text-[#111827] tabular-nums">
                  {formatCurrency(profile.meanMonetary)}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Kanal Prioritas</div>
                <div className="mt-0.5 font-medium text-[#111827] truncate">
                  {playbook.channelPriority}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div
                className={`${
                  topProducts.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'
                } grid grid-cols-1 sm:grid-cols-2 gap-3.5`}
              >
                {playbook.tactics.map((tactic) => (
                  <div
                    key={tactic.title}
                    className="p-4 rounded-lg border border-slate-200 bg-white space-y-1.5"
                  >
                    <h3 className="text-xs font-bold text-[#111827]">{tactic.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{tactic.detail}</p>
                  </div>
                ))}
              </div>

              {topProducts.length > 0 && (
                <div className="lg:col-span-5 p-4 rounded-lg border border-slate-200 bg-slate-50/70">
                  <h3 className="text-xs font-bold text-[#111827]">
                    Produk Terlaris di Segmen Ini (Data Aktual)
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5 mb-3">
                    Referensi SKU aktual dari transaksi pelanggan pada segmen {profile.segmentLabel}
                  </p>
                  <div className="divide-y divide-slate-200 text-xs">
                    {topProducts.map((prod) => (
                      <div
                        key={prod.stockCode + prod.description}
                        className="py-2 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-[#111827] truncate">
                            {prod.description}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            SKU {prod.stockCode} · {formatNumber(prod.totalQuantity)} unit
                          </div>
                        </div>
                        <div className="font-mono font-semibold text-[#111827] tabular-nums shrink-0">
                          {formatCurrency(prod.totalRevenue)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
