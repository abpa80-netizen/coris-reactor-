import React, { useId } from 'react';

export type CorisLogoVariant = 'horizontal' | 'compact' | 'icon';
export type CorisLogoTheme = 'light' | 'dark';

interface CorisLogoProps {
  variant?: CorisLogoVariant;
  theme?: CorisLogoTheme;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

const iconSizes = {
  sm: 36,
  md: 44,
  lg: 54,
};

export const CorisLogo: React.FC<CorisLogoProps> = ({
  variant = 'horizontal',
  className = '',
  size = 'md',
  showTagline = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const px = iconSizes[size];

  const bgGradId = `coris-bg-${uid}`;
  const goldGradId = `coris-gold-${uid}`;
  const turqGradId = `coris-turq-${uid}`;

  const emblem = (
    <svg
      width={px}
      height={px}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgGradId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#132B56" />
          <stop offset="100%" stopColor="#060E1F" />
        </linearGradient>
        <linearGradient id={goldGradId} x1="12" y1="14" x2="52" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F2D785" />
          <stop offset="50%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#9A731E" />
        </linearGradient>
        <linearGradient id={turqGradId} x1="18" y1="18" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5EEAD4" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>

      <rect width="64" height="64" rx="16" fill={`url(#${bgGradId})`} />
      <rect
        x="1.25"
        y="1.25"
        width="61.5"
        height="61.5"
        rx="14.75"
        stroke={`url(#${goldGradId})`}
        strokeOpacity="0.45"
        strokeWidth="1.4"
      />

      {/* Orbital connection rings representing energy and movement */}
      <ellipse
        cx="32"
        cy="32"
        rx="22.5"
        ry="10.5"
        transform="rotate(-28 32 32)"
        stroke={`url(#${goldGradId})`}
        strokeWidth="2"
        strokeOpacity="0.88"
      />
      <ellipse
        cx="32"
        cy="32"
        rx="22.5"
        ry="10.5"
        transform="rotate(28 32 32)"
        stroke={`url(#${turqGradId})`}
        strokeWidth="1.9"
        strokeOpacity="0.85"
      />

      {/* Geometric C arc */}
      <path
        d="M40.5 21.5C38.2 19.3 35.1 18 31.6 18C24.1 18 18 24.3 18 32C18 39.7 24.1 46 31.6 46C35.2 46 38.4 44.6 40.7 42.3"
        stroke="#FFFFFF"
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      {/* Reactor core and network nodes */}
      <circle cx="32" cy="32" r="5" fill={`url(#${goldGradId})`} />
      <circle cx="32" cy="32" r="2.2" fill="#5EEAD4" />
      <circle cx="48.5" cy="23" r="2.4" fill="#5EEAD4" />
      <circle cx="15.5" cy="41" r="2.4" fill="#F2D785" />
    </svg>
  );

  if (variant === 'icon') {
    return (
      <div
        className={`inline-flex items-center justify-center shrink-0 ${className}`}
        aria-label="CORIS REACTOR"
      >
        {emblem}
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
        {emblem}
        <div className="flex flex-col leading-none">
          <span className="font-display font-bold tracking-tight text-sm sm:text-base text-white whitespace-nowrap">
            CORIS
          </span>
          <span className="font-display font-semibold tracking-[0.22em] text-[9.5px] mt-0.5 text-[#E6C776] whitespace-nowrap">
            REACTOR
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-3 shrink-0 ${className}`}>
      {emblem}
      <div className="flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-tight ${
            size === 'lg' ? 'text-2xl sm:text-[26px]' : size === 'sm' ? 'text-base' : 'text-lg'
          } text-white whitespace-nowrap`}
        >
          CORIS
        </span>
        <span
          className={`font-display font-medium tracking-[0.22em] ${
            size === 'lg' ? 'text-xs mt-1' : 'text-[10.5px] mt-0.5'
          } text-[#E6C776] whitespace-nowrap`}
        >
          REACTOR
        </span>
        {(size === 'lg' || showTagline) && (
          <span className="text-[11px] mt-1 font-normal text-[#5EEAD4] whitespace-nowrap">
            Connecter. Échanger. Développer.
          </span>
        )}
      </div>
    </div>
  );
};
