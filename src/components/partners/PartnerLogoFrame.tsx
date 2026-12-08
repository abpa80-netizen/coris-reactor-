import React, { useState } from 'react';
import type { PartnerCatalogEntry } from '../../types/coris';

interface PartnerLogoFrameProps {
  partner: PartnerCatalogEntry;
  size?:
    | 'thumb'
    | 'tile'
    | 'market-available'
    | 'market-wanted'
    | 'card'
    | 'detail'
    | 'compact';
  className?: string;
}

/**
 * Affiche un logo partenaire officiel dans un cadre adapté mobile/desktop :
 * - Préserve strictement les proportions d'origine (`object-contain`, jamais d'étirement).
 * - Adapte le fond du cadre à l'image source pour garantir une lisibilité nette.
 * - Fournit un repli typographique soigné si le chargement de l'image échoue.
 */
export const PartnerLogoFrame: React.FC<PartnerLogoFrameProps> = ({
  partner,
  size = 'card',
  className = '',
}) => {
  const [hasError, setHasError] = useState(false);

  const sizeClass =
    size === 'thumb'
      ? 'w-12 h-9 rounded-lg p-1'
      : size === 'market-available'
        ? 'w-[88px] h-[54px] sm:w-[116px] sm:h-[68px] rounded-xl p-1.5 sm:p-2'
        : size === 'market-wanted'
          ? 'w-full max-w-[70px] sm:max-w-[92px] h-11 sm:h-[56px] rounded-lg sm:rounded-xl p-1 sm:p-1.5'
          : size === 'tile'
            ? 'w-full h-14 sm:h-16 rounded-lg p-1.5'
            : size === 'detail'
              ? 'w-full h-44 sm:h-52 rounded-2xl'
              : size === 'compact'
                ? 'w-full h-14 rounded-xl'
                : 'w-full h-24 sm:h-28 rounded-xl';

  const useCatalogPadding = size === 'card' || size === 'detail' || size === 'compact';

  const borderClass =
    partner.presentation.surfaceTone === 'dark'
      ? 'border-white/15'
      : 'border-[#D4AF37]/30';

  return (
    <div
      className={`relative overflow-hidden border ${borderClass} ${partner.presentation.surfaceClass} ${
        useCatalogPadding ? partner.presentation.paddingClass : ''
      } ${sizeClass} flex items-center justify-center shrink-0 ${className}`}
    >
      {!hasError ? (
        <img
          src={partner.logoPath}
          alt={`Logo officiel ${partner.officialName}`}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className="max-w-full max-h-full w-auto h-auto object-contain select-none"
        />
      ) : (
        <div className="flex flex-col items-center justify-center text-center px-1">
          <span
            className={`font-display text-[10px] font-bold tracking-wide leading-tight ${
              partner.presentation.surfaceTone === 'light' ||
              partner.presentation.surfaceTone === 'ice'
                ? 'text-[#071124]'
                : 'text-white'
            }`}
          >
            {partner.officialName}
          </span>
        </div>
      )}
    </div>
  );
};
