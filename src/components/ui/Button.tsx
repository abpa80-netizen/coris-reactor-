import React from 'react';

type ButtonVariant = 'primary' | 'gold' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-[#2DD4BF] to-[#22D3EE] text-[#061022] hover:brightness-110 border border-[#5EEAD4]/50 font-semibold shadow-sm shadow-[#2DD4BF]/20',
  gold:
    'bg-gradient-to-r from-[#E6C776] to-[#C89B3C] text-[#061022] hover:brightness-110 border border-[#F2D785]/60 font-semibold shadow-sm shadow-[#D4AF37]/20',
  secondary:
    'bg-[#102344] text-white hover:bg-[#17315E] border border-[#D4AF37]/35 hover:border-[#D4AF37]/60',
  ghost:
    'bg-transparent text-slate-300 hover:bg-white/8 hover:text-white border border-transparent',
  danger:
    'bg-red-600/90 text-white hover:bg-red-600 border border-red-400/50',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] sm:min-h-[36px] px-3.5 py-1.5 text-xs gap-1.5',
  md: 'min-h-[44px] sm:min-h-[40px] px-4 py-2 text-sm gap-2',
  lg: 'min-h-[48px] sm:min-h-[44px] px-5 py-2.5 text-sm gap-2',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon,
  className = '',
  children,
  type = 'button',
  ...rest
}) => {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-xl font-medium whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2DD4BF] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...rest}
    >
      {icon && <span className="shrink-0 inline-flex items-center">{icon}</span>}
      <span>{children}</span>
    </button>
  );
};
