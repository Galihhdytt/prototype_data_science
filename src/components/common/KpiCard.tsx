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
  const iconStyles = {
    neutral: 'bg-slate-100/80 text-slate-600',
    blue: 'bg-indigo-50/80 text-[#3730A3]',
    emerald: 'bg-emerald-50/80 text-[#0F766E]',
    slate: 'bg-slate-100 text-[#0F172A]',
  }[tone];

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)] transition-colors duration-150 hover:border-slate-300/90">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${iconStyles}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div>
        <div className="font-display text-2xl sm:text-[26px] font-semibold tracking-tight text-[#0F172A] tabular-nums leading-tight">
          {value}
        </div>
        <div className="mt-1.5 text-xs text-slate-500 tabular-nums">{subtext}</div>
      </div>
    </div>
  );
}
