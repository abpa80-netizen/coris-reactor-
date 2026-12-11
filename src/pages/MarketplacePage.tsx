import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  ShieldCheck,
  ArrowRight,
  ArrowLeftRight,
  Heart,
  Lock,
  CheckCircle2,
  RotateCcw,
  Send,
  MessageCircle,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { AssetVisualBadge } from '../components/offers/AssetVisualBadge';
import { SUPPORTED_COUNTRIES, formatNumber } from '../data/demoData';
import { getPartnerById, resolveLegVisual } from '../data/partnersCatalog';
import { getTransactionModeLabel } from '../utils/statusHelpers';
import {
  MARKETPLACE_PAGE_SIZE,
  formatCompletedExchangesLabel,
  getAssetFilterOptions,
  getCompletedExchangesCountFromMap,
  queryMarketplaceOffers,
  resolveAccessibleContactDisplay,
  type DateRangeFilter,
  type DateSortOrder,
} from '../utils/marketplaceQuery';
import { getOfferOwnerId, isOfferExpired } from '../utils/transactionRules';
import type {
  CompletedExchangesCountIndex,
  CryptoNetwork,
  ExchangeRequest,
  Offer,
  OfferAssetLeg,
  PublicMemberSummary,
  TransactionMode,
  WantedOption,
} from '../types/coris';

interface MarketplacePageProps {
  offers: Offer[];
  completedExchangesByMember?: CompletedExchangesCountIndex;
  members?: PublicMemberSummary[];
  currentUser?: Pick<PublicMemberSummary, 'id' | 'handle'>;
  exchangeRequests?: ExchangeRequest[];
  favoriteOfferIds: string[];
  favoritesOnly: boolean;
  onSetFavoritesOnly: (val: boolean) => void;
  onToggleFavorite: (offerId: string) => void;
  preselectedOfferId?: string | null;
  preselectedMode?: TransactionMode | null;
  onClearPreselectedOffer?: () => void;
  onClearPreselectedMode?: () => void;
  onContactAuthor: (offer: Offer, selectedOption?: WantedOption) => void;
  onContactWhatsApp?: (offerId: string) => Promise<{ ok: boolean; url?: string; message?: string }>;
  onCreateExchangeRequest?: (params: {
    offer: Offer;
    selectedOption: WantedOption;
    proposedPaymentMethod: string;
    message?: string;
  }) => Promise<{ ok: boolean; reason?: string; request?: ExchangeRequest }>;
  onGoToTransactions?: () => void;
  onActivateDemoSession?: () => void;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatAvailableZoneInfo(leg: OfferAssetLeg): {
  assetName: string;
  quantityLine: string;
} {
  const qty = formatNumber(leg.amount);
  const availWord = leg.amount > 1 ? 'disponibles' : 'disponible';
  const partner = getPartnerById(leg.partnerId);

  if (leg.partnerId) {
    const officialName = partner?.officialName || leg.displayLabel;
    if (leg.confirmedSymbol) {
      return {
        assetName: officialName,
        quantityLine: `${qty} ${leg.confirmedSymbol} ${availWord}`,
      };
    }
    const unitWord = leg.amount > 1 ? 'unités' : 'unité';
    return {
      assetName: officialName,
      quantityLine: `${qty} ${unitWord} ${availWord}`,
    };
  }

  return {
    assetName: leg.displayLabel,
    quantityLine: `${qty} ${leg.displayLabel} ${availWord}`,
  };
}

function getWantedCardAssetName(leg: OfferAssetLeg): string {
  if (leg.partnerId) {
    const partner = getPartnerById(leg.partnerId);
    return partner?.officialName || leg.displayLabel;
  }
  return leg.displayLabel;
}

function formatLegDetailLabel(leg: OfferAssetLeg): {
  quantityLine: string;
  officialLine: string;
} {
  const qty = formatNumber(leg.amount);
  const partner = getPartnerById(leg.partnerId);

  if (leg.partnerId) {
    const officialName = partner?.officialName || leg.displayLabel;
    if (leg.confirmedSymbol) {
      return {
        quantityLine: `${qty} ${leg.confirmedSymbol}`,
        officialLine:
          officialName !== leg.confirmedSymbol
            ? `${officialName} (${leg.confirmedSymbol})`
            : officialName,
      };
    }
    const unitWord = leg.amount > 1 ? 'unités' : 'unité';
    return {
      quantityLine: `${qty} ${unitWord}`,
      officialLine: officialName,
    };
  }

  return {
    quantityLine: `${qty} ${leg.displayLabel}`,
    officialLine: leg.network ? `${leg.unit} · Réseau ${leg.network}` : leg.displayLabel,
  };
}

export const MarketplacePage: React.FC<MarketplacePageProps> = ({
  offers,
  completedExchangesByMember,
  members = [],
  currentUser,
  exchangeRequests = [],
  favoriteOfferIds,
  favoritesOnly,
  onSetFavoritesOnly,
  onToggleFavorite,
  preselectedOfferId,
  preselectedMode,
  onClearPreselectedOffer,
  onClearPreselectedMode,
  onContactAuthor,
  onContactWhatsApp,
  onCreateExchangeRequest,
  onGoToTransactions,
  onActivateDemoSession,
}) => {
  const [search, setSearch] = useState('');
  const [availableAssetKey, setAvailableAssetKey] = useState('all');
  const [wantedAssetKey, setWantedAssetKey] = useState('all');
  const [countryFilter, setCountryFilter] = useState('Tous les pays');
  const [modeFilter, setModeFilter] = useState<'all' | TransactionMode>(
    preselectedMode || 'all'
  );
  const [networkFilter, setNetworkFilter] = useState<'all' | CryptoNetwork>('all');
  const [dateRangeFilter, setDateRangeFilter] = useState<DateRangeFilter>('all');
  const [sortOrder, setSortOrder] = useState<DateSortOrder>('newest');
  const [visibleLimit, setVisibleLimit] = useState(MARKETPLACE_PAGE_SIZE);

  const [detailOffer, setDetailOffer] = useState<Offer | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string>('');
  const [requestPaymentMethod, setRequestPaymentMethod] = useState<string>('');
  const [requestMessage, setRequestMessage] = useState<string>('');
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const [requestFeedback, setRequestFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [whatsappLoadingOfferId, setWhatsappLoadingOfferId] = useState<string | null>(null);
  const [whatsappFeedback, setWhatsappFeedback] = useState('');

  const handleWhatsAppContact = async (
    offer: Offer,
    event?: React.MouseEvent<HTMLButtonElement>
  ) => {
    event?.stopPropagation();
    if (!onContactWhatsApp) return;
    setWhatsappFeedback('');
    setWhatsappLoadingOfferId(offer.id);
    const result = await onContactWhatsApp(offer.id);
    setWhatsappLoadingOfferId(null);
    if (result.ok && result.url) {
      window.location.assign(result.url);
      return;
    }
    setWhatsappFeedback(result.message || 'Le contact WhatsApp est momentanément indisponible.');
  };

  const assetFilterOptions = useMemo(() => getAssetFilterOptions(), []);

  useEffect(() => {
    if (preselectedOfferId) {
      const found = offers.find((o) => o.id === preselectedOfferId);
      if (found) {
        setDetailOffer(found);
        setSelectedOptionId(found.wantedOptions[0]?.id || '');
        setRequestPaymentMethod(found.paymentMethods[0] || '');
        setRequestMessage('');
        setRequestFeedback(null);
      }
    }
  }, [preselectedOfferId, offers]);

  useEffect(() => {
    if (preselectedMode) {
      setModeFilter(preselectedMode);
      setVisibleLimit(MARKETPLACE_PAGE_SIZE);
      onClearPreselectedMode?.();
    }
  }, [preselectedMode, onClearPreselectedMode]);

  useEffect(() => {
    setVisibleLimit(MARKETPLACE_PAGE_SIZE);
  }, [
    search,
    availableAssetKey,
    wantedAssetKey,
    countryFilter,
    modeFilter,
    networkFilter,
    dateRangeFilter,
    sortOrder,
    favoritesOnly,
  ]);

  const openOfferDetails = (offer: Offer) => {
    setDetailOffer(offer);
    setSelectedOptionId(offer.wantedOptions[0]?.id || '');
    setRequestPaymentMethod(offer.paymentMethods[0] || '');
    setRequestMessage('');
    setRequestFeedback(null);
  };

  const closeOfferDetails = () => {
    setDetailOffer(null);
    setRequestFeedback(null);
    onClearPreselectedOffer?.();
  };

  const { items: visibleOffers, totalCount, hasMore } = useMemo(
    () =>
      queryMarketplaceOffers(
        offers,
        {
          search,
          availableAssetKey,
          wantedAssetKey,
          country: countryFilter,
          mode: modeFilter,
          network: networkFilter,
          dateRange: dateRangeFilter,
          sortOrder,
          favoritesOnly,
          favoriteOfferIds,
        },
        visibleLimit
      ),
    [
      offers,
      search,
      availableAssetKey,
      wantedAssetKey,
      countryFilter,
      modeFilter,
      networkFilter,
      dateRangeFilter,
      sortOrder,
      favoritesOnly,
      favoriteOfferIds,
      visibleLimit,
    ]
  );

  const hasActiveFilters =
    Boolean(search.trim()) ||
    availableAssetKey !== 'all' ||
    wantedAssetKey !== 'all' ||
    countryFilter !== 'Tous les pays' ||
    modeFilter !== 'all' ||
    networkFilter !== 'all' ||
    dateRangeFilter !== 'all' ||
    sortOrder !== 'newest' ||
    favoritesOnly;

  const resetFilters = () => {
    setSearch('');
    setAvailableAssetKey('all');
    setWantedAssetKey('all');
    setCountryFilter('Tous les pays');
    setModeFilter('all');
    setNetworkFilter('all');
    setDateRangeFilter('all');
    setSortOrder('newest');
    setVisibleLimit(MARKETPLACE_PAGE_SIZE);
    onSetFavoritesOnly(false);
  };

  const selectedOption =
    detailOffer?.wantedOptions.find((o) => o.id === selectedOptionId) ||
    detailOffer?.wantedOptions[0];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header + Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-display text-2xl font-bold text-white">
              {favoritesOnly ? 'Mes offres favorites' : 'Offres d’échange'}
            </h1>
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#0B1830] border border-[#2DD4BF]/35 text-xs font-semibold text-[#5EEAD4] tabular-nums">
              {totalCount} annonce{totalCount > 1 ? 's' : ''} disponible{totalCount > 1 ? 's' : ''}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            {favoritesOnly
              ? 'Offres d’échange enregistrées dans vos favoris.'
              : 'Repérez l’actif disponible et les actifs recherchés, puis ouvrez une annonce pour voir toutes les options.'}
          </p>
        </div>

        <div className="w-full lg:w-[380px] relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Rechercher une offre"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Partenaire, actif, symbole, membre ou pays..."
            className="w-full h-11 pl-10 pr-3.5 text-sm bg-[#060E1F] text-white placeholder:text-slate-400 border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]"
          />
        </div>
      </div>

      {/* Compact Horizontal Filters Bar */}
      <Card noPadding className="border-white/15 p-3.5 sm:p-4">
        <div className="space-y-3">
          {/* Row 1: Mode quick tabs, Favorites toggle, Reset */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <div className="inline-flex items-center gap-1 p-1 bg-[#060E1F] border border-white/10 rounded-xl">
                {(['all', 'p2p_direct', 'escrow_optional'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setModeFilter(mode)}
                    className={`min-h-[34px] px-2.5 sm:px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      modeFilter === mode
                        ? 'bg-[#2DD4BF] text-[#061022] font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {mode === 'all'
                      ? 'Tous les modes'
                      : mode === 'p2p_direct'
                        ? 'P2P direct'
                        : 'Séquestre facultatif'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onSetFavoritesOnly(!favoritesOnly)}
                className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  favoritesOnly
                    ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F2D785]'
                    : 'bg-[#060E1F] border-white/15 text-slate-300 hover:text-white'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-current' : ''}`} />
                <span>Favoris ({favoriteOfferIds.length})</span>
              </button>
            </div>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={resetFilters}
              >
                Réinitialiser
              </Button>
            )}
          </div>

          {modeFilter !== 'all' && (
            <div
              data-testid="active-mode-banner"
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#060E1F] border border-[#D4AF37]/35 text-xs"
            >
              <span className="text-slate-200">
                Filtre actif :{' '}
                <strong className="text-[#F2D785]">
                  {modeFilter === 'escrow_optional'
                    ? 'Séquestre facultatif'
                    : 'P2P direct'}
                </strong>{' '}
                <span className="text-slate-400">
                  {modeFilter === 'escrow_optional'
                    ? '(accord des parties et intermédiaire habilité requis)'
                    : '(mise en relation directe entre membres)'}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setModeFilter('all')}
                className="font-semibold text-[#2DD4BF] hover:text-white cursor-pointer whitespace-nowrap"
              >
                Revenir à « Tous les modes »
              </button>
            </div>
          )}

          {/* Row 2: Horizontal compact selects */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            <div className="min-w-0">
              <label htmlFor="filter-available-asset" className="sr-only">
                Actif disponible
              </label>
              <select
                id="filter-available-asset"
                aria-label="Actif disponible"
                value={availableAssetKey}
                onChange={(e) => setAvailableAssetKey(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-[#060E1F] text-white border border-white/15 rounded-lg focus:outline-none focus:border-[#2DD4BF] truncate"
              >
                <option value="all">Disponible : Tous</option>
                {assetFilterOptions.map((opt) => (
                  <option key={`avail-${opt.value}`} value={opt.value}>
                    Disp. : {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="filter-wanted-asset" className="sr-only">
                Actif recherché
              </label>
              <select
                id="filter-wanted-asset"
                aria-label="Actif recherché"
                value={wantedAssetKey}
                onChange={(e) => setWantedAssetKey(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-[#060E1F] text-white border border-white/15 rounded-lg focus:outline-none focus:border-[#2DD4BF] truncate"
              >
                <option value="all">Recherché : Tous</option>
                {assetFilterOptions.map((opt) => (
                  <option key={`want-${opt.value}`} value={opt.value}>
                    Rech. : {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="filter-country" className="sr-only">
                Pays
              </label>
              <select
                id="filter-country"
                aria-label="Filtrer par pays"
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="w-full h-9 px-2.5 text-xs bg-[#060E1F] text-white border border-white/15 rounded-lg focus:outline-none focus:border-[#2DD4BF] truncate"
              >
                {SUPPORTED_COUNTRIES.map((country) => (
                  <option key={country} value={country}>
                    {country}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="filter-network" className="sr-only">
                Réseau blockchain
              </label>
              <select
                id="filter-network"
                aria-label="Réseau blockchain"
                value={networkFilter}
                onChange={(e) =>
                  setNetworkFilter(e.target.value as 'all' | CryptoNetwork)
                }
                className="w-full h-9 px-2.5 text-xs bg-[#060E1F] text-white border border-white/15 rounded-lg focus:outline-none focus:border-[#2DD4BF] truncate"
              >
                <option value="all">Réseau : Tous</option>
                <option value="TRC20">TRC20</option>
                <option value="BEP20">BEP20</option>
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="filter-date" className="sr-only">
                Date de publication
              </label>
              <select
                id="filter-date"
                aria-label="Date de publication"
                value={dateRangeFilter}
                onChange={(e) =>
                  setDateRangeFilter(e.target.value as DateRangeFilter)
                }
                className="w-full h-9 px-2.5 text-xs bg-[#060E1F] text-white border border-white/15 rounded-lg focus:outline-none focus:border-[#2DD4BF] truncate"
              >
                <option value="all">Date : Toutes</option>
                <option value="today">Aujourd’hui</option>
                <option value="7d">7 derniers jours</option>
                <option value="30d">30 derniers jours</option>
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="filter-sort" className="sr-only">
                Ordre de tri
              </label>
              <select
                id="filter-sort"
                aria-label="Trier par date"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as DateSortOrder)}
                className="w-full h-9 px-2.5 text-xs bg-[#060E1F] text-white border border-white/15 rounded-lg focus:outline-none focus:border-[#2DD4BF] truncate"
              >
                <option value="newest">Plus récentes</option>
                <option value="oldest">Plus anciennes</option>
              </select>
            </div>
          </div>
        </div>
      </Card>

      {/* Offer Cards Grid */}
      {totalCount === 0 ? (
        <EmptyState
          title={
            favoritesOnly
              ? 'Aucune annonce enregistrée en favoris'
              : 'Aucune annonce ne correspond à vos critères'
          }
          description={
            favoritesOnly
              ? 'Appuyez sur le cœur d’une annonce du Offres d’échange pour la retrouver ici.'
              : 'Ajustez vos filtres ou réinitialisez la recherche pour explorer toutes les annonces actives.'
          }
          action={
            <Button variant="primary" size="sm" onClick={resetFilters}>
              Réinitialiser les filtres
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleOffers.map((offer) => {
              const isFav = favoriteOfferIds.includes(offer.id);
              const optionCount = offer.wantedOptions.length;
              const displayedWanted = offer.wantedOptions.slice(0, 2);
              const extraWantedCount = Math.max(0, optionCount - 2);
              const availableZone = formatAvailableZoneInfo(offer.available);
              const availableVisual = resolveLegVisual(offer.available);
              const completedCount = getCompletedExchangesCountFromMap(
                getOfferOwnerId(offer),
                completedExchangesByMember
              );
              const completedLabel = formatCompletedExchangesLabel(completedCount);
              const isOwnOffer = Boolean(currentUser?.id && getOfferOwnerId(offer) === currentUser.id);

              return (
                <article
                  key={offer.id}
                  data-testid={`offer-card-${offer.id}`}
                  onClick={() => openOfferDetails(offer)}
                  className="bg-gradient-to-b from-[#0D1E3C] to-[#081327] border border-[#D4AF37]/30 hover:border-[#2DD4BF]/65 rounded-2xl p-4 shadow-lg shadow-black/25 flex flex-col justify-between gap-3 transition-colors duration-150 cursor-pointer"
                >
                  {/* 1. Member Header + Real Completed Exchanges Count */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-9 h-9 rounded-full bg-gradient-to-br from-[#163160] to-[#0A162D] border border-[#D4AF37]/45 flex items-center justify-center font-display text-xs font-bold text-[#F2D785] shrink-0"
                        aria-hidden="true"
                      >
                        {getInitials(offer.authorName)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white leading-snug flex flex-wrap items-baseline gap-x-1.5">
                          <span>{offer.authorName}</span>
                          <span
                            data-testid={`completed-count-${offer.id}`}
                            className="text-xs font-medium text-[#5EEAD4] tabular-nums whitespace-nowrap"
                          >
                            · {completedLabel}
                          </span>
                        </div>
                        <div className="text-xs text-slate-300 truncate mt-0.5">
                          {offer.country}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(offer.id);
                      }}
                      aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                      className={`w-8 h-8 rounded-full flex items-center justify-center border transition-colors shrink-0 cursor-pointer ${
                        isFav
                          ? 'bg-[#D4AF37] border-[#F2D785] text-[#061022]'
                          : 'bg-[#060E1F]/80 border-white/15 text-slate-300 hover:text-white hover:border-[#2DD4BF]'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                  </div>

                  {/* 2. Strict Horizontal 3-Part Layout: Left (40% Available) | Center (12% Arrow) | Right (48% Wanted) */}
                  <div className="rounded-xl bg-[#060E1F]/90 border border-white/12 p-2.5 sm:p-3.5">
                    <div className="grid grid-cols-[40%_12%_48%] items-stretch">
                      {/* LEFT: ACTIF DISPONIBLE */}
                      <div
                        data-testid={`zone-available-${offer.id}`}
                        className="flex flex-col items-center justify-start text-center min-w-0 pr-1"
                      >
                        <span className="text-[9.5px] sm:text-[10.5px] font-semibold uppercase tracking-wider text-[#5EEAD4] mb-2 leading-none">
                          Actif disponible
                        </span>
                        <AssetVisualBadge {...availableVisual} size="market-available" />
                        <div className="mt-1.5 w-full min-w-0 space-y-0.5">
                          <div className="text-[11px] sm:text-xs font-bold text-white uppercase tracking-wide leading-tight truncate">
                            {availableZone.assetName}
                          </div>
                          <div className="font-display text-[11.5px] sm:text-sm font-bold text-[#2DD4BF] tabular-nums leading-tight">
                            {availableZone.quantityLine}
                          </div>
                        </div>
                      </div>

                      {/* CENTER: FLÈCHE D'ÉCHANGE */}
                      <div
                        data-testid={`zone-arrow-${offer.id}`}
                        className="flex items-center justify-center"
                        aria-hidden="true"
                      >
                        <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-[#0D1E3C] border border-[#D4AF37]/45 flex items-center justify-center text-[#F2D785] shadow-md shrink-0">
                          <ArrowLeftRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </div>
                      </div>

                      {/* RIGHT: ACTIFS RECHERCHÉS (max 2 logos côte à côte + '+N autre(s)') */}
                      <div
                        data-testid={`zone-wanted-${offer.id}`}
                        className="flex flex-col items-center justify-start text-center min-w-0 pl-1"
                      >
                        <span className="text-[9.5px] sm:text-[10.5px] font-semibold uppercase tracking-wider text-[#F2D785] mb-2 leading-none">
                          Actifs recherchés
                        </span>

                        <div
                          className={`w-full ${
                            displayedWanted.length === 1
                              ? 'flex justify-center'
                              : 'grid grid-cols-2 gap-1.5 sm:gap-2 items-start'
                          }`}
                        >
                          {displayedWanted.map((opt) => (
                            <div
                              key={opt.id}
                              data-testid={`wanted-logo-${offer.id}-${opt.id}`}
                              className="flex flex-col items-center gap-1 min-w-0 w-full"
                            >
                              <AssetVisualBadge
                                {...resolveLegVisual(opt)}
                                size="market-wanted"
                              />
                              <span className="text-[10px] sm:text-[11px] font-semibold text-slate-200 text-center leading-tight w-full truncate">
                                {getWantedCardAssetName(opt)}
                              </span>
                            </div>
                          ))}
                        </div>

                        {extraWantedCount > 0 && (
                          <div
                            data-testid={`wanted-extra-${offer.id}`}
                            className="mt-1.5 inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-[#102344] border border-[#D4AF37]/45 text-[10.5px] sm:text-xs font-bold text-[#F2D785] whitespace-nowrap"
                          >
                            +{extraWantedCount} autre{extraWantedCount > 1 ? 's' : ''}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 3. Footer: Mode + CTA */}
                  <div className="space-y-2.5 pt-0.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-300 truncate">
                        {optionCount} possibilité{optionCount > 1 ? 's' : ''} · {offer.country}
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

                    <div className={`grid gap-2 ${offer.whatsappContactEnabled && !isOwnOffer ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                      <Button
                        variant="primary"
                        size="sm"
                        className="w-full"
                        onClick={(e) => {
                          e.stopPropagation();
                          openOfferDetails(offer);
                        }}
                      >
                        Voir l’annonce
                      </Button>
                      {offer.whatsappContactEnabled && !isOwnOffer && (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="w-full"
                          disabled={whatsappLoadingOfferId === offer.id}
                          icon={<MessageCircle className="w-4 h-4" />}
                          onClick={(e) => void handleWhatsAppContact(offer, e)}
                        >
                          {whatsappLoadingOfferId === offer.id ? 'Ouverture…' : 'Contacter sur WhatsApp'}
                        </Button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {whatsappFeedback && (
        <p role="alert" className="text-xs text-rose-300" aria-live="polite">{whatsappFeedback}</p>
      )}

      {/* Progressive Pagination */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-300 tabular-nums">
              Affichage de {visibleOffers.length} sur {totalCount} annonce{totalCount > 1 ? 's' : ''}
            </p>
            {hasMore && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setVisibleLimit((prev) => prev + MARKETPLACE_PAGE_SIZE)
                }
              >
                Charger plus ({totalCount - visibleOffers.length} restante
                {totalCount - visibleOffers.length > 1 ? 's' : ''})
              </Button>
            )}
          </div>
        </>
      )}

      {/* Detailed Listing Modal */}
      <Modal
        open={Boolean(detailOffer)}
        onClose={closeOfferDetails}
        title={
          detailOffer
            ? `Annonce ${detailOffer.id.toUpperCase()} · ${formatAvailableZoneInfo(detailOffer.available).assetName}`
            : ''
        }
        subtitle={
          detailOffer
            ? `Publiée le ${detailOffer.createdAt} · ${detailOffer.country}`
            : undefined
        }
        footer={
          detailOffer && (
            <>
              <Button variant="secondary" onClick={closeOfferDetails}>
                Fermer
              </Button>
              <Button
                variant="primary"
                icon={<ArrowRight className="w-4 h-4" />}
                onClick={() => {
                  const chosenOffer = detailOffer;
                  const chosenOption = selectedOption;
                  closeOfferDetails();
                  onContactAuthor(chosenOffer, chosenOption);
                }}
              >
                Contacter le membre
              </Button>
            </>
          )
        }
      >
        {detailOffer && (() => {
          const availDetail = formatLegDetailLabel(detailOffer.available);
          const availZone = formatAvailableZoneInfo(detailOffer.available);
          const offerOwnerId = getOfferOwnerId(detailOffer);
          const hasValidSession = Boolean(currentUser?.id?.trim());
          const offerExpired = isOfferExpired(detailOffer);
          const isOwnOffer = Boolean(hasValidSession && offerOwnerId === currentUser?.id);
          const existingPendingRequest = hasValidSession
            ? exchangeRequests.find(
                (req) =>
                  req.offerId === detailOffer.id &&
                  req.requesterId === currentUser?.id &&
                  req.status === 'pending'
              )
            : undefined;
          const detailCompletedCount = getCompletedExchangesCountFromMap(
            offerOwnerId,
            completedExchangesByMember
          );
          const detailCompletedLabel = formatCompletedExchangesLabel(detailCompletedCount);
          const accessibleContact = resolveAccessibleContactDisplay(
            detailOffer,
            members,
            currentUser
          );

          return (
            <div className="space-y-4 text-sm">
              {/* Member Identity + Real Completed Count & Verification Status */}
              <div className="p-3.5 rounded-xl bg-[#060E1F] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-full bg-gradient-to-br from-[#163160] to-[#0A162D] border border-[#D4AF37]/50 flex items-center justify-center font-display text-xs font-bold text-[#F2D785] shrink-0"
                    aria-hidden="true"
                  >
                    {getInitials(detailOffer.authorName)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-white">
                      {detailOffer.authorName} ·{' '}
                      <span className="text-[#5EEAD4] font-medium tabular-nums">
                        {detailCompletedLabel}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">
                      {detailOffer.country}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0B1830] border border-white/15 text-slate-200">
                    Profil déclaratif · Membre P2P
                  </span>
                </div>
              </div>

              {detailOffer.whatsappContactEnabled && !isOwnOffer && (
                <div className="p-3 rounded-xl bg-[#0B1830] border border-[#25D366]/35 space-y-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    disabled={whatsappLoadingOfferId === detailOffer.id}
                    icon={<MessageCircle className="w-4 h-4" />}
                    onClick={() => void handleWhatsAppContact(detailOffer)}
                  >
                    {whatsappLoadingOfferId === detailOffer.id ? 'Ouverture de WhatsApp…' : 'Contacter sur WhatsApp'}
                  </Button>
                  <p className="text-[11px] text-slate-400">Le propriétaire a autorisé le contact WhatsApp pour cette annonce. Son numéro n’est pas affiché dans le marché public.</p>
                </div>
              )}

              {/* Available Asset */}
              <div className="p-4 rounded-xl bg-[#060E1F] border border-[#2DD4BF]/35 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <AssetVisualBadge
                    {...resolveLegVisual(detailOffer.available)}
                    size="market-wanted"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Actif disponible
                    </div>
                    <div className="font-display text-lg font-bold text-[#2DD4BF] tabular-nums mt-0.5">
                      {availZone.quantityLine}
                    </div>
                    <div className="text-xs text-slate-200">
                      {availDetail.officialLine}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[11px] text-slate-400">Mode d’échange</div>
                  <div className="font-semibold text-[#F2D785] mt-0.5">
                    {getTransactionModeLabel(detailOffer.transactionMode)}
                  </div>
                </div>
              </div>

              {/* ALL Wanted Options Listed Separately */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Possibilités recherchées en échange
                  </div>
                  <span className="text-xs text-[#F2D785] font-medium">
                    {detailOffer.wantedOptions.length} option
                    {detailOffer.wantedOptions.length > 1 ? 's' : ''} indépendante
                    {detailOffer.wantedOptions.length > 1 ? 's' : ''}
                  </span>
                </div>

                <div className="space-y-2">
                  {detailOffer.wantedOptions.map((opt, idx) => {
                    const isSelected = selectedOption?.id === opt.id;
                    const optDetail = formatLegDetailLabel(opt);
                    return (
                      <React.Fragment key={opt.id}>
                        {idx > 0 && (
                          <div className="flex items-center gap-2 py-0.5">
                            <div className="h-px flex-1 bg-white/10" />
                            <span className="text-[11px] font-bold tracking-wider text-[#F2D785] px-2">
                              OU
                            </span>
                            <div className="h-px flex-1 bg-white/10" />
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedOptionId(opt.id)}
                          className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                            isSelected
                              ? 'bg-[#2DD4BF]/14 border-[#2DD4BF] text-white'
                              : 'bg-[#060E1F]/80 border-white/15 text-slate-200 hover:border-white/35'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                isSelected
                                  ? 'border-[#2DD4BF] bg-[#2DD4BF] text-[#061022]'
                                  : 'border-white/30'
                              }`}
                            >
                              {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                            </span>
                            <AssetVisualBadge
                              {...resolveLegVisual(opt)}
                              size="market-wanted"
                            />
                            <div className="min-w-0">
                              <div className="text-[11px] text-slate-400 font-medium">
                                Option {idx + 1}
                              </div>
                              <div className="font-semibold text-[#F2D785] tabular-nums">
                                {optDetail.quantityLine}
                              </div>
                              <div className="text-xs text-slate-200 truncate">
                                {optDetail.officialLine}
                              </div>
                            </div>
                          </div>

                          {opt.network && (
                            <span className="px-2 py-0.5 rounded-md bg-[#0B1830] border border-[#2DD4BF]/40 text-[11px] font-mono font-semibold text-[#5EEAD4] shrink-0">
                              {opt.network}
                            </span>
                          )}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              {/* Transfer Methods & Privacy-Aware Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#060E1F] border border-white/10">
                  <div className="text-slate-400 font-medium mb-1">
                    Méthodes de transfert sélectionnées
                  </div>
                  <div className="text-white font-medium">
                    {detailOffer.paymentMethods.join(' · ')}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#060E1F] border border-white/10 flex items-start gap-2">
                  <Lock className="w-4 h-4 text-[#E6C776] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="font-semibold text-white">
                      Mode de contact
                    </div>
                    <div className="text-[#5EEAD4] mt-0.5 break-words">
                      {detailOffer.whatsappContactEnabled
                        ? isOwnOffer
                          ? 'Vous avez autorisé le contact WhatsApp pour cette annonce. Votre numéro ne figure pas dans le marché public.'
                          : 'L’annonceur accepte le contact WhatsApp pour cette annonce. Utilisez le bouton « Contacter sur WhatsApp » pour le joindre.'
                        : accessibleContact}
                    </div>
                  </div>
                </div>
              </div>

              {/* Terms, Country, Mode, Publication Date, Reference */}
              <div className="p-3.5 rounded-xl bg-[#060E1F] border border-white/10 space-y-2">
                <div className="text-xs font-medium text-slate-400">
                  Conditions complémentaires
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">{detailOffer.terms}</p>
                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    {detailOffer.country} · {getTransactionModeLabel(detailOffer.transactionMode)}
                  </span>
                  <span>Publiée le {detailOffer.createdAt}</span>
                  <span className="font-mono">Réf. {detailOffer.id.toUpperCase()}</span>
                </div>
              </div>

              {detailOffer.transactionMode === 'escrow_optional' && (
                <div className="p-3.5 rounded-xl bg-[#D4AF37]/12 border border-[#D4AF37]/35 text-xs text-slate-200 leading-relaxed">
                  <strong className="text-[#F2D785]">Séquestre facultatif (en attente d’accord) :</strong>{' '}
                  {detailOffer.escrowOptionalNote ||
                    'Requiert le consentement explicite du Propriétaire de l’annonce et du Demandeur ainsi que l’intervention d’un intermédiaire légalement habilité dans le pays concerné.'}
                </div>
              )}

              {/* Official Exchange Request Action */}
              {onCreateExchangeRequest && (
                <div
                  data-testid="exchange-request-panel"
                  className="p-4 rounded-xl bg-[#0B1830] border border-[#2DD4BF]/35 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      Demande d’échange
                    </span>
                    <span className="text-[11px] text-[#5EEAD4]">
                      Acceptation requise par le propriétaire de l’annonce
                    </span>
                  </div>

                  {!hasValidSession ? (
                    <div className="space-y-2.5">
                      <p className="text-slate-300 leading-relaxed">
                        Les offres actives sont consultables librement. Connectez-vous à votre espace membre pour envoyer une demande d’échange.
                      </p>
                      {onActivateDemoSession && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={onActivateDemoSession}
                        >
                          Se connecter
                        </Button>
                      )}
                    </div>
                  ) : offerExpired ? (
                    <p className="text-amber-200 leading-relaxed">
                      Cette annonce est expirée et n’accepte plus de nouvelles demandes.
                    </p>
                  ) : isOwnOffer ? (
                    <p className="text-slate-300 leading-relaxed">
                      Vous êtes le propriétaire de cette annonce. Consultez « Mes offres » pour gérer les demandes reçues.
                    </p>
                  ) : existingPendingRequest ? (
                    <div className="space-y-2">
                      <p className="text-[#F2D785] leading-relaxed">
                        Vous avez déjà une demande en attente ({existingPendingRequest.selectedOptionLabel}) sur cette annonce. Aucune donnée privée n’est accessible tant qu’elle n’est pas acceptée.
                      </p>
                      {onGoToTransactions && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            closeOfferDetails();
                            onGoToTransactions();
                          }}
                        >
                          Voir mes demandes dans « Mes échanges »
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {selectedOption && (
                        <div className="text-slate-200">
                          Option sélectionnée :{' '}
                          <strong className="text-[#F2D785]">
                            {formatNumber(selectedOption.amount)} {selectedOption.displayLabel}
                          </strong>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label
                            htmlFor="req-payment-method"
                            className="block text-[11px] text-slate-400 mb-1"
                          >
                            Canal de transfert proposé
                          </label>
                          <select
                            id="req-payment-method"
                            value={requestPaymentMethod}
                            onChange={(e) => setRequestPaymentMethod(e.target.value)}
                            className="w-full h-9 px-2.5 text-xs bg-[#060E1F] text-white border border-white/15 rounded-lg"
                          >
                            {detailOffer.paymentMethods.map((method) => (
                              <option key={method} value={method}>
                                {method}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="req-note"
                            className="block text-[11px] text-slate-400 mb-1"
                          >
                            Message court (optionnel)
                          </label>
                          <input
                            id="req-note"
                            type="text"
                            value={requestMessage}
                            onChange={(e) => setRequestMessage(e.target.value)}
                            placeholder="Disponibilité ou précision..."
                            className="w-full h-9 px-2.5 text-xs bg-[#060E1F] text-white border border-white/15 rounded-lg"
                          />
                        </div>
                      </div>

                      {requestFeedback && (
                        <div
                          className={`p-2.5 rounded-lg border text-xs ${
                            requestFeedback.type === 'success'
                              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                              : 'bg-red-500/15 border-red-400/35 text-red-200'
                          }`}
                        >
                          {requestFeedback.text}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">
                          Une demande en attente ne crée aucune transaction et ne partage pas vos coordonnées privées.
                        </span>
                        <Button
                          variant="gold"
                          size="sm"
                          disabled={
                            requestSubmitting ||
                            !hasValidSession ||
                            !selectedOption ||
                            detailOffer.status !== 'active' ||
                            offerExpired
                          }
                          icon={<Send className="w-3.5 h-3.5" />}
                          onClick={async () => {
                            if (!selectedOption || requestSubmitting) return;
                            setRequestSubmitting(true);
                            try {
                              const res = await onCreateExchangeRequest({
                                offer: detailOffer,
                                selectedOption,
                                proposedPaymentMethod:
                                  requestPaymentMethod || detailOffer.paymentMethods[0] || '',
                                message: requestMessage,
                              });
                              if (res.ok) {
                                setRequestMessage('');
                                setRequestFeedback({
                                  type: 'success',
                                  text: 'Demande enregistrée et envoyée au propriétaire de l’annonce.',
                                });
                              } else {
                                setRequestFeedback({
                                  type: 'error',
                                  text: res.reason || 'Impossible d’envoyer la demande.',
                                });
                              }
                            } catch (error) {
                              setRequestFeedback({ type: 'error', text: error instanceof Error ? error.message : 'Erreur lors de l’enregistrement.' });
                            } finally {
                              setRequestSubmitting(false);
                            }
                          }}
                        >
                          {requestSubmitting ? 'Enregistrement…' : 'Envoyer une demande d’échange'}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="p-3 rounded-xl bg-[#060E1F] border border-white/10 text-xs text-slate-300 leading-relaxed">
                Rappel : l’accord final se fait entre les membres, hors plateforme. CORIS REACTOR ne détient ni ne transfère automatiquement les fonds.
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};
