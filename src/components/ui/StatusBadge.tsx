import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  ShieldCheck,
  Info,
} from 'lucide-react';

export type SemanticTone = 'success' | 'danger' | 'warning' | 'navy' | 'gold' | 'neutral';

interface StatusBadgeProps {
  tone: SemanticTone;
  label: string;
  showIcon?: boolean;
}

const toneStyles: Record<SemanticTone, string> = {
  success: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
  danger: 'bg-red-500/15 text-red-300 border-red-400/35',
  warning: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
  navy: 'bg-[#2DD4BF]/15 text-[#5EEAD4] border-[#2DD4BF]/35',
  gold: 'bg-[#D4AF37]/15 text-[#F2D785] border-[#D4AF37]/40',
  neutral: 'bg-slate-500/15 text-slate-300 border-slate-400/30',
};

const ToneIcon: React.FC<{ tone: SemanticTone }> = ({ tone }) => {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (tone) {
    case 'success':
      return <CheckCircle2 className={cls} aria-hidden="true" />;
    case 'danger':
      return <XCircle className={cls} aria-hidden="true" />;
    case 'warning':
      return <Clock className={cls} aria-hidden="true" />;
    case 'gold':
      return <ShieldCheck className={cls} aria-hidden="true" />;
    case 'navy':
      return <Info className={cls} aria-hidden="true" />;
    default:
      return <AlertTriangle className={cls} aria-hidden="true" />;
  }
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  tone,
  label,
  showIcon = true,
}) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11.5px] font-medium leading-none whitespace-nowrap shrink-0 ${toneStyles[tone]}`}
    >
      {showIcon && <ToneIcon tone={tone} />}
      <span>{label}</span>
    </span>
  );
};
