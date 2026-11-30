import type { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  label: string;
  value: string;
  subtext: string;
  icon: LucideIcon;
  tone?: 'neutral' | 'blue' | 'emerald' | 'slate';
}

export function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'neutral',
}: KpiCardProps) {
  const toneStyles = {
    neutral: {
      card: 'bg-gradient-to-br from-white via-white to-amber-50/75 border-amber-200/80 hover:border-amber-300',
      icon: 'bg-gradient-to-br from-[#D97706] to-[#F59E0B] text-white shadow-xs',
      label: 'text-amber-800/80',
    },
    blue: {
      card: 'bg-gradient-to-br from-white via-white to-blue-50/80 border-blue-200/80 hover:border-blue-300',
      icon: 'bg-gradient-to-br from-[#2563EB] to-[#3B82F6] text-white shadow-xs',
      label: 'text-blue-800/80',
    },
    emerald: {
      card: 'bg-gradient-to-br from-white via-white to-teal-50/80 border-teal-200/80 hover:border-teal-300',
      icon: 'bg-gradient-to-br from-[#0D9488] to-[#14B8A6] text-white shadow-xs',
      label: 'text-teal-800/80',
    },
    slate: {
      card: 'bg-gradient-to-br from-white via-white to-indigo-50/80 border-indigo-200/80 hover:border-indigo-300',
      icon: 'bg-gradient-to-br from-[#4F46E5] to-[#6366F1] text-white shadow-xs',
      label: 'text-indigo-800/80',
    },
  }[tone];

  return (
    <div
      className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 shadow-[0_1px_3px_rgba(27,42,74,0.04)] transition-all duration-150 ${toneStyles.card}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={`text-xs font-semibold ${toneStyles.label}`}>{label}</span>
        <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${toneStyles.icon}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div>
        <div className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#1B2A4A] tabular-nums leading-tight">
          {value}
        </div>
        <div className="mt-1.5 text-xs text-slate-600 tabular-nums">{subtext}</div>
      </div>
    </div>
  );
}
