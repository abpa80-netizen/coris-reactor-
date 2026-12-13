import React from 'react';
import {
  ArrowLeftRight,
  ShieldCheck,
  Globe,
  TrendingUp,
  Handshake,
  Heart,
  MapPin,
  Star,
  ChevronRight,
} from 'lucide-react';
import { CorisLogo } from '../components/brand/CorisLogo';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';
import { formatNumber } from '../data/demoData';
import {
  CARD_ESCROW_OPTIONAL_IMAGE,
  CARD_P2P_DIRECT_IMAGE,
  HERO_HANDSHAKE_IMAGE,
  getOfferImage,
} from '../utils/assetVisuals';
import type { ModuleId, Offer, TransactionMode } from '../types/coris';

interface DashboardPageProps {
  offers: Offer[];
  favoriteOfferIds: string[];
  onToggleFavorite: (offerId: string) => void;
  onNavigate: (module: ModuleId) => void;
  onExploreWithMode: (mode: TransactionMode) => void;
  onSelectOffer: (offerId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  offers,
  favoriteOfferIds,
  onToggleFavorite,
  onNavigate,
  onExploreWithMode,
  onSelectOffer,
}) => {
  const activeOffers = offers.filter((o) => o.status === 'active').slice(0, 3);

  return (
    <div className="space-y-5 sm:space-y-7">
      {/* ZONE 2 — BANNIÈRE PRINCIPALE HORIZONTALE ET COMPACTE */}
      <section className="relative overflow-hidden rounded-[24px] border border-[#D4AF37]/25 bg-gradient-to-br from-[#10264A] via-[#0B1C3D] to-[#071126] shadow-2xl shadow-black/30">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full bg-[#2DD4BF]/15 blur-2xl"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left copy + Logo + 3 advantages */}
          <div className="col-span-1 lg:col-span-7 p-5 sm:p-8 lg:p-10 flex flex-col justify-center gap-5 sm:gap-6 z-10">
            <div className="space-y-4 sm:space-y-5">
              <CorisLogo variant="compact" size="sm" />

              <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.15em] text-[#E6C776] leading-relaxed max-w-xl">
                La plateforme dédiée aux échanges de crédits internes des start-up
              </p>

              <h1 className="max-w-3xl font-display text-[26px] sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.12] text-balance">
                Connecter les membres. <span className="text-[#5EEAD4]">Faciliter les échanges.</span>
              </h1>
              <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-slate-200">
                CORIS REACTOR facilite la mise en relation des membres des écosystèmes de start-up et favorise les opportunités d’échange de crédits internes au sein de leurs communautés.
              </p>
              <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-300">
                Explorez les offres disponibles, identifiez des opportunités et entrez directement en contact avec les membres pour organiser vos échanges dans un cadre simple et structuré.
              </p>
            </div>

            <div className="grid grid-cols-3 items-center gap-2 sm:gap-4 pt-4 sm:pt-5 border-t border-white/10">
              <div className="flex items-start sm:items-center gap-1 sm:gap-2 shrink-0">
                <Handshake className="w-3 h-3 sm:w-4 sm:h-4 text-[#E6C776] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <span className="text-[10px] sm:text-xs font-medium text-slate-100 leading-snug">Échanges directs</span>
              </div>
              <div className="flex items-start sm:items-center gap-1 sm:gap-2 min-w-0">
                <Globe className="w-3 h-3 sm:w-4 sm:h-4 text-[#5EEAD4] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <span className="text-[10px] sm:text-xs font-medium text-slate-100 leading-snug">Réseau de membres</span>
              </div>
              <div className="flex items-start sm:items-center gap-1 sm:gap-2 min-w-0">
                <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4 text-[#5EEAD4] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <span className="text-[10px] sm:text-xs font-medium text-slate-100 leading-snug">Cadre structuré</span>
              </div>
            </div>
          </div>

          {/* Right African handshake illustration (horizontal even on smartphone) */}
          <div className="col-span-1 lg:col-span-5 relative min-h-[180px] sm:min-h-[230px] lg:min-h-[440px] overflow-hidden border-t border-white/10 lg:border-t-0 lg:border-l lg:border-white/10">
            <img
              src={HERO_HANDSHAKE_IMAGE}
              alt="Deux professionnels africains se serrant la main"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#071126]/60 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#0B1C3D] lg:via-[#0B1C3D]/20 lg:to-transparent"
            />
          </div>
        </div>
      </section>

      <PWAInstallButton variant="card" />

      {/* ZONE 3 — DEUX GRANDES CARTES PRINCIPALES CÔTE À CÔTE */}
      <section
        aria-label="Modes de transaction principaux"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 items-stretch"
      >
        {/* CARTE 1 : P2P DIRECT */}
        <button
          type="button"
          onClick={() => onExploreWithMode('p2p_direct')}
          className="group text-left bg-gradient-to-br from-[#10264A] to-[#081327] border border-white/10 hover:border-[#2DD4BF]/60 rounded-2xl p-3 sm:p-5 shadow-lg shadow-black/20 flex flex-col justify-between gap-2 sm:gap-4 transition-all duration-200 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-display text-sm sm:text-lg font-bold tracking-wide text-[#F2D785]">
              P2P DIRECT
            </span>
            <ArrowLeftRight className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#2DD4BF] shrink-0" aria-hidden="true" />
          </div>

          <div className="relative h-[76px] sm:h-[190px] w-full overflow-hidden rounded-xl border border-white/10 bg-[#060E1F]">
            <img
              src={CARD_P2P_DIRECT_IMAGE}
              alt="Membres échangeant directement dans un cadre de mise en relation"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </div>

          <div className="space-y-1">
            <p className="text-[11px] sm:text-sm text-slate-200 leading-snug sm:leading-relaxed line-clamp-2">
              Entrez en relation avec les membres et convenez directement des modalités de votre échange.
            </p>
            <div className="text-[11px] sm:text-sm font-semibold text-[#5EEAD4]">
              Explorer les offres <span aria-hidden="true">→</span>
            </div>
          </div>
        </button>

        {/* CARTE 2 : SÉQUESTRE FACULTATIF */}
        <button
          type="button"
          onClick={() => onExploreWithMode('escrow_optional')}
          className="group text-left bg-gradient-to-br from-[#10264A] to-[#081327] border border-[#D4AF37]/30 hover:border-[#D4AF37]/70 rounded-2xl p-4 sm:p-5 shadow-lg shadow-black/20 flex flex-col justify-between gap-3 sm:gap-4 transition-all duration-200 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-display text-sm sm:text-lg font-bold tracking-wide text-[#F2D785]">
              SÉQUESTRE FACULTATIF
            </span>
            <ShieldCheck className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#D4AF37] shrink-0" aria-hidden="true" />
          </div>

          <div className="relative h-[82px] sm:h-[155px] w-full overflow-hidden rounded-xl border border-white/10 bg-[#060E1F]">
            <img
              src={CARD_ESCROW_OPTIONAL_IMAGE}
              alt="Accompagnement d’un échange par un intermédiaire habilité"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          </div>

          <div className="space-y-1">
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              Une option recommandée pour les échanges portant sur des montants importants, sous réserve de la disponibilité d’un intermédiaire habilité.
            </p>
            <div className="text-xs sm:text-sm font-semibold text-[#F2D785]">
              Découvrir le fonctionnement du séquestre <span aria-hidden="true">→</span>
            </div>
          </div>
        </button>
      </section>

      {/* ZONE 4 — TRANSACTIONS & OFFRES POPULAIRES (3 CARTES COMPACTES CÔTE À CÔTE) */}
      <section aria-labelledby="popular-offers-heading" className="space-y-2.5 sm:space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Star className="w-4 h-4 text-[#F2D785] fill-[#F2D785] shrink-0" aria-hidden="true" />
            <h2
              id="popular-offers-heading"
              className="font-display text-sm sm:text-lg font-bold text-white"
            >
              Offres récemment publiées
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full bg-[#0D1E3A] border border-white/15 hover:border-[#2DD4BF]/60 text-[11px] sm:text-xs font-medium text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <span>Voir tout</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {activeOffers.map((offer) => {
            const isFav = favoriteOfferIds.includes(offer.id);
            const availUnit = offer.available.network
              ? `${offer.available.unit} ${offer.available.network}`
              : offer.available.unit;
            const firstOpt = offer.wantedOptions[0];
            const firstOptUnit = firstOpt
              ? firstOpt.network
                ? `${firstOpt.unit} ${firstOpt.network}`
                : firstOpt.unit
              : '';
            const extraCount = Math.max(0, offer.wantedOptions.length - 1);

            return (
              <article
                key={offer.id}
                className="bg-gradient-to-b from-[#0D1E3C] to-[#081327] border border-white/15 hover:border-[#2DD4BF]/55 rounded-xl sm:rounded-2xl overflow-hidden shadow-md shadow-black/25 flex flex-col justify-between transition-all duration-150"
              >
                <div className="relative h-[68px] sm:h-[130px] w-full overflow-hidden bg-[#060E1F]">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectOffer(offer.id);
                      onNavigate('marketplace');
                    }}
                    className="block w-full h-full cursor-pointer"
                    aria-label={`Consulter ${offer.assetLabel} - ${offer.country}`}
                  >
                    <img
                      src={getOfferImage(offer.assetType)}
                      alt={offer.assetLabel}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>

                  <span className="pointer-events-none absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#060E1F]/85 text-[9.5px] sm:text-[11px] font-semibold text-white">
                    {offer.transactionMode === 'escrow_optional' ? 'Séquestre' : 'P2P'}
                  </span>

                  <button
                    type="button"
                    onClick={() => onToggleFavorite(offer.id)}
                    aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                    className={`absolute top-1.5 right-1.5 w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                      isFav
                        ? 'bg-[#D4AF37] border-[#F2D785] text-[#061022]'
                        : 'bg-[#060E1F]/80 border-white/25 text-white hover:border-[#2DD4BF]'
                    }`}
                  >
                    <Heart className={`w-3 h-3 sm:w-4 sm:h-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSelectOffer(offer.id);
                    onNavigate('marketplace');
                  }}
                  className="p-2 sm:p-3.5 text-left space-y-0.5 sm:space-y-1.5 flex-1 flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    <div className="font-display text-[11px] sm:text-base font-bold text-white truncate tabular-nums">
                      {formatNumber(offer.available.amount)} {availUnit}
                    </div>
                    <div className="flex items-center gap-1 text-[9.5px] sm:text-xs text-slate-300 truncate">
                      <MapPin className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-[#2DD4BF] shrink-0" aria-hidden="true" />
                      <span className="truncate">{offer.country}</span>
                    </div>
                  </div>

                  <div className="pt-1 border-t border-white/10 tabular-nums">
                    <div className="text-[9px] sm:text-xs text-slate-400 truncate">
                      {extraCount > 0 ? `${offer.wantedOptions.length} options` : 'En échange'}
                    </div>
                    <div className="text-[10.5px] sm:text-sm font-bold text-[#2DD4BF] truncate">
                      {firstOpt ? `${formatNumber(firstOpt.amount)} ${firstOptUnit}` : '—'}
                    </div>
                  </div>
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* Information sur la conservation des fonds */}
      <p className="text-[10.5px] text-center text-slate-400 pt-0.5">
        Les informations affichées proviennent des données disponibles dans CORIS REACTOR. La plateforme ne conserve jamais les fonds externes.
      </p>
    </div>
  );
};
