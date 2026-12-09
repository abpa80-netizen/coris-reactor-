import React from 'react';
import { ArrowLeftRight, CheckCircle2, Eye, Sparkles } from 'lucide-react';
import { formatNumber } from '../../data/demoData';
import { resolveLegVisual } from '../../data/partnersCatalog';
import {
  formatCompletedExchangesLabel,
  getCompletedExchangesCountFromMap,
} from '../../utils/marketplaceQuery';
import { getOfferOwnerId } from '../../utils/transactionRules';
import { getTransactionModeLabel } from '../../utils/statusHelpers';
import { AssetVisualBadge } from '../offers/AssetVisualBadge';
import type { CorisBotOfferMatch } from '../../services/corisBotEngine';
import type {
  CompletedExchangesCountIndex,
  OfferAssetLeg,
} from '../../types/coris';

interface CorisBotOfferCardProps {
  match: CorisBotOfferMatch;
  completedExchangesByMember?: CompletedExchangesCountIndex;
  onViewOffer: (offerId: string) => void;
}

function getShortAssetName(leg: OfferAssetLeg): string {
  if (leg.category === 'Reactor') return 'REACTOR';
  if (leg.category === 'MLC') return 'MLC';
  if (leg.category === 'USDT') return leg.network ? `USDT (${leg.network})` : 'USDT';
  if (leg.category === 'USDC') return leg.network ? `USDC (${leg.network})` : 'USDC';
  if (leg.category === 'Fiat') return leg.unit;
  return leg.displayLabel;
}

export const CorisBotOfferCard: React.FC<CorisBotOfferCardProps> = ({
  match,
  completedExchangesByMember,
  onViewOffer,
}) => {
  const { offer, matchKind, reason } = match;
  const availableVisual = resolveLegVisual(offer.available);
  const displayedWanted = offer.wantedOptions.slice(0, 2);
  const extraWantedCount = Math.max(0, offer.wantedOptions.length - 2);
  const completedCount = getCompletedExchangesCountFromMap(
    getOfferOwnerId(offer),
    completedExchangesByMember
  );
  const completedLabel = formatCompletedExchangesLabel(completedCount);
  const isExact = matchKind === 'exact';

  return (
    <article
      data-testid={`coris-bot-card-${offer.id}`}
      className={`rounded-xl border p-3 bg-[#060E1F]/95 space-y-2.5 ${
        isExact
          ? 'border-[#2DD4BF]/55'
          : 'border-[#D4AF37]/45'
      }`}
    >
      {/* Match Badge + Mode */}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold ${
            isExact
              ? 'bg-[#2DD4BF]/15 text-[#5EEAD4] border border-[#2DD4BF]/40'
              : 'bg-[#D4AF37]/15 text-[#F2D785] border border-[#D4AF37]/40'
          }`}
        >
          {isExact ? (
            <CheckCircle2 className="w-3 h-3 shrink-0" />
          ) : (
            <Sparkles className="w-3 h-3 shrink-0" />
          )}
          <span>{isExact ? 'Correspondance exacte' : 'Correspondance partielle'}</span>
        </span>

        <span
          className={`font-semibold shrink-0 ${
            offer.transactionMode === 'escrow_optional'
              ? 'text-[#F2D785]'
              : 'text-[#5EEAD4]'
          }`}
        >
          {getTransactionModeLabel(offer.transactionMode)}
        </span>
      </div>

      {/* Horizontal Exchange Row: Available | Arrow | Wanted */}
      <div className="grid grid-cols-[40%_12%_48%] items-center rounded-lg bg-[#0B1830] border border-white/10 p-2">
        <div className="flex flex-col items-center text-center min-w-0 pr-1">
          <AssetVisualBadge {...availableVisual} size="thumb" />
          <div className="mt-1 text-[10.5px] font-bold text-white truncate w-full">
            {getShortAssetName(offer.available)}
          </div>
          <div className="text-[10.5px] font-bold text-[#2DD4BF] tabular-nums truncate w-full">
            {formatNumber(offer.available.amount)} {offer.available.unit}
          </div>
        </div>

        <div className="flex items-center justify-center" aria-hidden="true">
          <div className="w-6 h-6 rounded-full bg-[#060E1F] border border-[#D4AF37]/45 flex items-center justify-center text-[#F2D785]">
            <ArrowLeftRight className="w-3 h-3" />
          </div>
        </div>

        <div className="flex flex-col items-center text-center min-w-0 pl-1">
          <div
            className={`w-full ${
              displayedWanted.length === 1
                ? 'flex justify-center'
                : 'grid grid-cols-2 gap-1 items-start'
            }`}
          >
            {displayedWanted.map((opt) => (
              <div
                key={opt.id}
                className="flex flex-col items-center gap-0.5 min-w-0"
              >
                <AssetVisualBadge {...resolveLegVisual(opt)} size="thumb" />
                <span className="text-[9.5px] font-semibold text-slate-200 truncate w-full text-center">
                  {getShortAssetName(opt)}
                </span>
              </div>
            ))}
          </div>
          {extraWantedCount > 0 && (
            <span className="mt-1 text-[10px] font-semibold text-[#F2D785]">
              +{extraWantedCount} autre{extraWantedCount > 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>

      {/* Reason */}
      <p className="text-[11px] text-slate-300 leading-snug">{reason}</p>

      {/* Member Info + CTA */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-white truncate">
            {offer.authorName} · {offer.country}
          </div>
          <div className="text-[11px] text-[#5EEAD4] tabular-nums">
            {completedLabel}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onViewOffer(offer.id)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2DD4BF] hover:bg-[#5EEAD4] text-[#061022] text-xs font-bold transition-colors cursor-pointer shrink-0"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Voir l’annonce</span>
        </button>
      </div>
    </article>
  );
};
