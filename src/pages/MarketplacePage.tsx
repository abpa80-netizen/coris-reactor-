import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  MessageSquare,
  ShieldCheck,
  ArrowRight,
  MapPin,
  ArrowLeftRight,
  Heart,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { SUPPORTED_COUNTRIES, formatNumber } from '../data/demoData';
import { getOfferImage } from '../utils/assetVisuals';
import { getTransactionModeLabel } from '../utils/statusHelpers';
import type { AssetType, Offer, TransactionMode } from '../types/coris';

interface MarketplacePageProps {
  offers: Offer[];
  favoriteOfferIds: string[];
  favoritesOnly: boolean;
  onSetFavoritesOnly: (val: boolean) => void;
  onToggleFavorite: (offerId: string) => void;
  preselectedOfferId?: string | null;
  preselectedMode?: TransactionMode | null;
  onClearPreselectedOffer?: () => void;
  onClearPreselectedMode?: () => void;
  onContactAuthor: (offer: Offer) => void;
}

export const MarketplacePage: React.FC<MarketplacePageProps> = ({
  offers,
  favoriteOfferIds,
  favoritesOnly,
  onSetFavoritesOnly,
  onToggleFavorite,
  preselectedOfferId,
  preselectedMode,
  onClearPreselectedOffer,
  onClearPreselectedMode,
  onContactAuthor,
}) => {
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('Tous les pays');
  const [assetFilter, setAssetFilter] = useState<'all' | AssetType>('all');
  const [modeFilter, setModeFilter] = useState<'all' | TransactionMode>(preselectedMode || 'all');
  const [sideFilter, setSideFilter] = useState<'all' | 'buy' | 'sell'>('all');
  const [minAmountFilter, setMinAmountFilter] = useState('');
  const [detailOffer, setDetailOffer] = useState<Offer | null>(null);

  useEffect(() => {
    if (preselectedOfferId) {
      const found = offers.find((o) => o.id === preselectedOfferId);
      if (found) setDetailOffer(found);
    }
  }, [preselectedOfferId, offers]);

  useEffect(() => {
    if (preselectedMode) {
      setModeFilter(preselectedMode);
      onClearPreselectedMode?.();
    }
  }, [preselectedMode, onClearPreselectedMode]);

  const activeOffers = useMemo(
    () => offers.filter((o) => o.status === 'active'),
    [offers]
  );

  const filteredOffers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minAmt = Number(minAmountFilter);
    return activeOffers.filter((offer) => {
      if (favoritesOnly && !favoriteOfferIds.includes(offer.id)) return false;
      if (countryFilter !== 'Tous les pays' && offer.country !== countryFilter) return false;
      if (assetFilter !== 'all' && offer.assetType !== assetFilter) return false;
      if (modeFilter !== 'all' && offer.transactionMode !== modeFilter) return false;
      if (sideFilter !== 'all' && offer.side !== sideFilter) return false;
      if (minAmountFilter && !Number.isNaN(minAmt) && offer.maxAmount < minAmt) return false;
      if (q) {
        const haystack = [
          offer.authorName,
          offer.country,
          offer.assetLabel,
          offer.settlementCurrency,
          ...offer.paymentMethods,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    activeOffers,
    favoritesOnly,
    favoriteOfferIds,
    search,
    countryFilter,
    assetFilter,
    modeFilter,
    sideFilter,
    minAmountFilter,
  ]);

  const resetFilters = () => {
    setSearch('');
    setCountryFilter('Tous les pays');
    setAssetFilter('all');
    setModeFilter('all');
    setSideFilter('all');
    setMinAmountFilter('');
    onSetFavoritesOnly(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            {favoritesOnly ? 'Mes offres favorites' : 'Marché P2P'}
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            {favoritesOnly
              ? 'Retrouvez les annonces Reactor, MLC et devises externes enregistrées en favoris.'
              : 'Consultez les offres publiées par les membres pour les unités Reactor, MLC et devises externes.'}
          </p>
        </div>
        <div className="text-xs font-medium text-[#5EEAD4] tabular-nums">
          {filteredOffers.length} offre(s) active(s) affichée(s)
        </div>
      </div>

      {/* Filters bar */}
      <Card>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="inline-flex items-center gap-1 p-1 bg-[#060E1F] border border-white/10 rounded-xl flex-1 sm:flex-initial">
                {(['all', 'sell', 'buy'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setSideFilter(side)}
                    className={`flex-1 sm:flex-initial min-h-[36px] px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      sideFilter === side
                        ? 'bg-[#2DD4BF] text-[#061022] font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {side === 'all' ? 'Toutes' : side === 'sell' ? 'Ventes' : 'Achats'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onSetFavoritesOnly(!favoritesOnly)}
                className={`min-h-[42px] sm:min-h-[38px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  favoritesOnly
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F2D785]'
                    : 'bg-[#060E1F] border-white/15 text-slate-300 hover:text-white'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-current' : ''}`} />
                <span>Favoris ({favoriteOfferIds.length})</span>
              </button>
            </div>

            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Réinitialiser les filtres
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher membre, mode de paiement, devise..."
                className="w-full h-11 sm:h-10 pl-9 pr-3 text-sm bg-[#060E1F] text-white placeholder:text-slate-400 border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]"
              />
            </div>

            <select
              aria-label="Filtrer par pays"
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="h-11 sm:h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]"
            >
              {SUPPORTED_COUNTRIES.map((country) => (
                <option key={country} value={country}>
                  {country}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrer par type d'actif"
              value={assetFilter}
              onChange={(e) => setAssetFilter(e.target.value as 'all' | AssetType)}
              className="h-11 sm:h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]"
            >
              <option value="all">Tous les actifs</option>
              <option value="Reactor">Reactor</option>
              <option value="MLC">MLC</option>
              <option value="Devise externe">Devise externe</option>
            </select>

            <select
              aria-label="Filtrer par mode d'échange"
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as 'all' | TransactionMode)}
              className="h-11 sm:h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]"
            >
              <option value="all">Tous modes</option>
              <option value="p2p_direct">P2P direct</option>
              <option value="escrow_optional">Séquestre facultatif</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#2DD4BF]" aria-hidden="true" />
              <span>Montant minimal souhaité :</span>
            </div>
            <input
              type="number"
              min={0}
              value={minAmountFilter}
              onChange={(e) => setMinAmountFilter(e.target.value)}
              placeholder="Ex. 500"
              className="w-36 h-10 sm:h-9 px-3 text-sm bg-[#060E1F] text-white placeholder:text-slate-500 border border-white/15 rounded-xl tabular-nums focus:outline-none focus:border-[#2DD4BF]"
            />
          </div>
        </div>
      </Card>

      {/* Offer Cards */}
      {filteredOffers.length === 0 ? (
        <EmptyState
          title={
            favoritesOnly
              ? 'Aucune offre enregistrée en favoris'
              : 'Aucune offre ne correspond à vos critères'
          }
          description={
            favoritesOnly
              ? 'Cliquez sur l’icône cœur d’une annonce du marché P2P pour la retrouver rapidement ici.'
              : 'Modifiez les filtres de pays, d’actif ou de montant pour afficher d’autres propositions d’échange.'
          }
          action={
            <Button variant="primary" size="sm" onClick={resetFilters}>
              Afficher toutes les offres
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {filteredOffers.map((offer) => {
            const isFav = favoriteOfferIds.includes(offer.id);
            return (
              <article
                key={offer.id}
                className="bg-gradient-to-b from-[#0D1E3C] to-[#081327] border border-[#D4AF37]/30 hover:border-[#2DD4BF]/55 rounded-2xl overflow-hidden shadow-lg shadow-black/25 flex flex-col justify-between transition-all duration-200"
              >
                <div>
                  {/* Visual Banner Strip */}
                  <div className="relative h-36 w-full overflow-hidden bg-[#060E1F]">
                    <img
                      src={getOfferImage(offer.assetType)}
                      alt={`Corridor ${offer.assetLabel}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#081327] via-[#081327]/35 to-black/25"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <StatusBadge
                        tone={offer.side === 'sell' ? 'navy' : 'gold'}
                        label={offer.side === 'sell' ? 'Offre de vente' : 'Offre d’achat'}
                        showIcon={false}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(offer.id)}
                      aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                      className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                        isFav
                          ? 'bg-[#D4AF37] border-[#F2D785] text-[#061022]'
                          : 'bg-[#060E1F]/80 border-white/25 text-white hover:border-[#2DD4BF]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  <div className="p-5 space-y-4">
                    {/* Title & Metadata */}
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                        <span className="inline-flex items-center gap-1 font-medium text-white">
                          <MapPin className="w-3.5 h-3.5 text-[#2DD4BF]" aria-hidden="true" />
                          {offer.country}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{offer.assetType}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums text-slate-400">{offer.createdAt}</span>
                      </div>
                      <h2 className="font-display text-lg sm:text-xl font-bold text-white mt-1.5">
                        {offer.assetLabel}
                      </h2>
                    </div>

                    {/* Financial Block */}
                    <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#060E1F]/80 border border-white/10 tabular-nums">
                      <div>
                        <div className="text-[11px] font-medium text-slate-400">
                          Montant disponible
                        </div>
                        <div className="font-display text-base sm:text-lg font-bold text-white mt-0.5">
                          {formatNumber(offer.amount)}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Limites : {formatNumber(offer.minAmount)} – {formatNumber(offer.maxAmount)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] font-medium text-slate-400">
                          Prix proposé
                        </div>
                        <div className="font-display text-base sm:text-lg font-bold text-[#2DD4BF] mt-0.5">
                          {formatNumber(offer.unitPrice)} {offer.settlementCurrency}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Contrepartie : {offer.settlementCurrency}
                        </div>
                      </div>
                    </div>

                    {/* Mode & Payment Channels */}
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Mode de transaction</span>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#F2D785]">
                          {offer.transactionMode === 'escrow_optional' ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                          ) : (
                            <ArrowLeftRight className="w-3.5 h-3.5 text-[#2DD4BF]" aria-hidden="true" />
                          )}
                          {getTransactionModeLabel(offer.transactionMode)}
                        </span>
                      </div>

                      <div className="flex items-start justify-between gap-3">
                        <span className="text-slate-400 shrink-0">Règlement externe</span>
                        <span className="font-medium text-slate-200 text-right">
                          {offer.paymentMethods.join(' · ')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="px-5 pb-5 pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs text-slate-300 flex items-center gap-1.5">
                    <span className="font-semibold text-white">{offer.authorName}</span>
                    {offer.authorVerified && (
                      <ShieldCheck
                        className="w-3.5 h-3.5 text-emerald-400"
                        aria-label="Membre vérifié"
                      />
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums text-slate-400">{offer.authorCompletedCount} échanges</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setDetailOffer(offer)}
                      className="flex-1 sm:flex-initial"
                    >
                      Consulter
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      icon={<MessageSquare className="w-3.5 h-3.5" />}
                      onClick={() => onContactAuthor(offer)}
                      className="flex-1 sm:flex-initial"
                    >
                      Contacter
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailOffer)}
        onClose={() => {
          setDetailOffer(null);
          onClearPreselectedOffer?.();
        }}
        title={
          detailOffer
            ? `${detailOffer.side === 'sell' ? 'Offre de vente' : 'Offre d’achat'} · ${detailOffer.assetLabel}`
            : ''
        }
        subtitle={
          detailOffer
            ? `Publiée par ${detailOffer.authorName} (${detailOffer.country})`
            : undefined
        }
        footer={
          detailOffer && (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setDetailOffer(null);
                  onClearPreselectedOffer?.();
                }}
              >
                Fermer
              </Button>
              <Button
                variant="primary"
                icon={<ArrowRight className="w-4 h-4" />}
                onClick={() => {
                  const chosen = detailOffer;
                  setDetailOffer(null);
                  onClearPreselectedOffer?.();
                  onContactAuthor(chosen);
                }}
              >
                Contacter {detailOffer.authorName}
              </Button>
            </>
          )
        }
      >
        {detailOffer && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-[#060E1F] border border-white/10">
              <div>
                <div className="text-xs text-slate-400">Volume disponible</div>
                <div className="font-display font-bold text-white tabular-nums mt-0.5">
                  {formatNumber(detailOffer.amount)} {detailOffer.assetType}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Tarif unitaire</div>
                <div className="font-display font-bold text-[#2DD4BF] tabular-nums mt-0.5">
                  {formatNumber(detailOffer.unitPrice)} {detailOffer.settlementCurrency}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Mode d’échange</div>
                <div className="font-medium text-[#F2D785] mt-0.5">
                  {getTransactionModeLabel(detailOffer.transactionMode)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Limites</div>
                <div className="font-medium text-white tabular-nums mt-0.5">
                  {formatNumber(detailOffer.minAmount)} à {formatNumber(detailOffer.maxAmount)}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-400 mb-1">Modes de paiement externes</div>
              <div className="text-sm text-white font-medium">
                {detailOffer.paymentMethods.join(' · ')}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-400 mb-1">Conditions de l’auteur</div>
              <p className="text-sm text-slate-200 leading-relaxed">{detailOffer.terms}</p>
            </div>

            {detailOffer.transactionMode === 'escrow_optional' && (
              <div className="p-3.5 rounded-xl bg-[#D4AF37]/12 border border-[#D4AF37]/35 text-xs text-slate-200 leading-relaxed">
                <strong className="text-[#F2D785]">Séquestre facultatif :</strong>{' '}
                {detailOffer.escrowOptionalNote ||
                  'Requiert l’accord explicite du vendeur avant activation et l’intervention d’un intermédiaire légalement habilité dans le pays.'}
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-[#060E1F] border border-white/10 text-xs text-slate-300 leading-relaxed">
              Rappel : les transferts financiers s’effectuent en dehors de CORIS REACTOR. La plateforme coordonne uniquement les échanges et les preuves déclaratives entre membres.
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
