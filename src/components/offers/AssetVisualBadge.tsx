import React from 'react';
import {
  getExternalAssetMeta,
  getPartnerById,
} from '../../data/partnersCatalog';
import { PartnerLogoFrame } from '../partners/PartnerLogoFrame';

interface AssetVisualBadgeProps {
  partnerId?: string;
  externalCode?: string;
  size?: 'thumb' | 'tile' | 'market-available' | 'market-wanted';
}

/**
 * Affiche le visuel identifiable d'un actif :
 * - Soit le logo officiel du partenaire issu du catalogue centralisé,
 * - Soit l'icône/badge distinctif de la cryptomonnaie ou devise fiat (USDT, USDC, XOF, XAF, EUR, USD, MAD).
 */
export const AssetVisualBadge: React.FC<AssetVisualBadgeProps> = ({
  partnerId,
  externalCode,
  size = 'thumb',
}) => {
  const partner = getPartnerById(partnerId);
  if (partner) {
    return <PartnerLogoFrame partner={partner} size={size} />;
  }

  const external = getExternalAssetMeta(externalCode);
  const boxSize =
    size === 'tile'
      ? 'w-full h-14 sm:h-16 rounded-lg'
      : size === 'market-available'
        ? 'w-[88px] h-[54px] sm:w-[116px] sm:h-[68px] rounded-xl'
        : size === 'market-wanted'
          ? 'w-full max-w-[70px] sm:max-w-[92px] h-11 sm:h-[56px] rounded-lg sm:rounded-xl'
          : 'w-12 h-9 rounded-lg';

  const isLargeMarket = size === 'market-available' || size === 'market-wanted';

  if (external) {
    return (
      <div
        className={`${boxSize} border ${external.accentBorderClass} ${external.accentBgClass} flex items-center justify-center shrink-0 shadow-inner`}
        aria-hidden="true"
      >
        <div className="flex flex-col items-center justify-center gap-0.5 px-1.5">
          <span
            className={`font-display font-bold tracking-tight leading-none ${external.accentTextClass} ${
              external.glyph.length > 2
                ? isLargeMarket
                  ? 'text-sm sm:text-base'
                  : size === 'tile'
                    ? 'text-sm'
                    : 'text-[10.5px]'
                : isLargeMarket
                  ? 'text-xl sm:text-2xl'
                  : size === 'tile'
                    ? 'text-xl'
                    : 'text-base'
            }`}
          >
            {external.glyph}
          </span>
          {isLargeMarket && (
            <span className="text-[9px] sm:text-[10px] font-bold tracking-wider text-white/90 uppercase leading-none">
              {external.code}
            </span>
          )}
        </div>
      </div>
    );
  }

  // Fallback for custom fiat code
  const fallbackLabel =
    externalCode === 'AUTRE'
      ? '+'
      : (externalCode || 'DEV').slice(0, 4).toUpperCase();
  return (
    <div
      className={`${boxSize} border border-white/20 bg-[#132952] flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      <span className="font-mono text-xs font-bold text-[#F2D785]">
        {fallbackLabel}
      </span>
    </div>
  );
};
