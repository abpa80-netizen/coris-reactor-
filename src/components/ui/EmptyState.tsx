import React from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  action,
}) => {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 border border-dashed border-white/20 rounded-2xl bg-[#0B1830]/60">
      <div className="w-11 h-11 rounded-xl bg-[#102344] border border-[#D4AF37]/30 flex items-center justify-center text-[#E6C776] mb-3">
        <Inbox className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 className="font-display text-sm font-semibold text-white">{title}</h3>
      <p className="text-xs text-slate-300 mt-1 max-w-md leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};
