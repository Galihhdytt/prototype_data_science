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
    neutral: 'bg-slate-100 text-slate-700',
    blue: 'bg-blue-50 text-[#2563EB]',
    emerald: 'bg-emerald-50 text-[#10B981]',
    slate: 'bg-slate-100 text-[#111827]',
  }[tone];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <div className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${iconStyles}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div>
        <div className="text-2xl font-bold tracking-tight text-[#111827] font-mono tabular-nums">
          {value}
        </div>
        <div className="mt-1 text-xs text-slate-500 tabular-nums">{subtext}</div>
      </div>
    </div>
  );
}
