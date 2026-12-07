import React from 'react';

interface CardProps {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}

export const Card: React.FC<CardProps> = ({
  title,
  subtitle,
  action,
  children,
  className = '',
  noPadding = false,
}) => {
  return (
    <section
      className={`bg-gradient-to-b from-[#0D1D3A]/95 to-[#09152B]/95 border border-[#D4AF37]/25 rounded-2xl shadow-lg shadow-black/25 ${className}`}
    >
      {(title || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 border-b border-white/10">
          <div className="min-w-0">
            {title && (
              <h2 className="font-display text-base font-semibold text-white leading-snug">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={noPadding ? '' : 'p-5'}>{children}</div>
    </section>
  );
};
