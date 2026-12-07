import React from 'react';
import {
  ArrowRight,
  ArrowLeftRight,
  Users,
  ShieldCheck,
  Globe,
  TrendingUp,
  Handshake,
  Heart,
  MapPin,
  Star,
  ChevronRight,
  FileCheck2,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { CorisLogo } from '../components/brand/CorisLogo';
import { formatNumber } from '../data/demoData';
import {
  CARD_ESCROW_OPTIONAL_IMAGE,
  CARD_P2P_DIRECT_IMAGE,
  HERO_HANDSHAKE_IMAGE,
  getOfferImage,
} from '../utils/assetVisuals';
import {
  getTransactionModeLabel,
  getTransactionStatusMeta,
} from '../utils/statusHelpers';
import type {
  ModuleId,
  NotificationItem,
  Offer,
  Transaction,
  TransactionMode,
  UserProfile,
} from '../types/coris';

interface DashboardPageProps {
  currentUser: UserProfile;
  offers: Offer[];
  transactions: Transaction[];
  notifications: NotificationItem[];
  favoriteOfferIds: string[];
  onToggleFavorite: (offerId: string) => void;
  onNavigate: (module: ModuleId) => void;
  onExploreWithMode: (mode: TransactionMode) => void;
  onSelectTransaction: (txId: string) => void;
  onSelectOffer: (offerId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  currentUser,
  offers,
  transactions,
  notifications,
  favoriteOfferIds,
  onToggleFavorite,
  onNavigate,
  onExploreWithMode,
  onSelectTransaction,
  onSelectOffer,
}) => {
  const activeTransactions = transactions.filter(
    (tx) => tx.status !== 'completed' && tx.status !== 'cancelled'
  );
  const activeOffers = offers.filter((o) => o.status === 'active');

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* 1. GRANDE BANNIÈRE D'ACCUEIL */}
      <section className="relative overflow-hidden rounded-2xl border border-[#2DD4BF]/25 bg-gradient-to-br from-[#0E244D] via-[#0B1B3B] to-[#071126] shadow-2xl shadow-black/40">
        {/* Subtle luminous ambiance */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#2DD4BF]/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-[#D4AF37]/10 blur-3xl"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left Content */}
          <div className="lg:col-span-7 p-5 sm:p-8 flex flex-col justify-between gap-5 z-10">
            <div className="space-y-4">
              <CorisLogo variant="horizontal" size="lg" showTagline />

              <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
                Plateforme P2P de mise en relation et de coordination autour des unités Reactor, MLC et des devises externes pour l’Afrique francophone et la diaspora.
              </p>

              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white leading-[1.15] text-balance">
                Tout ce dont vous avez besoin,{' '}
                <span className="text-[#2DD4BF]">au même endroit</span>
              </h1>
            </div>

            {/* 3 Visual Advantages */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-4 pt-2 border-t border-white/10">
              <div className="flex items-center gap-2 sm:gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#F2D785] shrink-0">
                  <Handshake className="w-4 h-4" aria-hidden="true" />
                </div>
                <span className="text-xs sm:text-sm font-medium text-slate-100 leading-tight">
                  P2P direct
                </span>
              </div>

              <div className="flex items-center gap-2 sm:gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2DD4BF]/15 border border-[#2DD4BF]/40 flex items-center justify-center text-[#5EEAD4] shrink-0">
                  <Globe className="w-4 h-4" aria-hidden="true" />
                </div>
                <span className="text-xs sm:text-sm font-medium text-slate-100 leading-tight">
                  Communauté active
                </span>
              </div>

              <div className="flex items-center gap-2 sm:gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2DD4BF]/15 border border-[#2DD4BF]/40 flex items-center justify-center text-[#5EEAD4] shrink-0">
                  <TrendingUp className="w-4 h-4" aria-hidden="true" />
                </div>
                <span className="text-xs sm:text-sm font-medium text-slate-100 leading-tight">
                  Échanges coordonnés
                </span>
              </div>
            </div>
          </div>

          {/* Right Handshake Illustration */}
          <div className="lg:col-span-5 relative min-h-[210px] sm:min-h-[260px] lg:min-h-full overflow-hidden">
            <img
              src={HERO_HANDSHAKE_IMAGE}
              alt="Deux professionnels africains se serrant la main dans un environnement FinTech connecté"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center lg:absolute lg:inset-0"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#08152B] via-transparent to-[#08152B]/30 lg:bg-gradient-to-r lg:from-[#0B1B3B] lg:via-[#0B1B3B]/20 lg:to-transparent"
            />
          </div>
        </div>
      </section>

      {/* 2. DEUX GRANDES CARTES PRINCIPALES */}
      <section aria-label="Modes de transaction CORIS REACTOR" className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        {/* CARTE 1 : P2P DIRECT */}
        <article className="group bg-gradient-to-b from-[#0E2142] to-[#081327] border border-[#D4AF37]/45 hover:border-[#2DD4BF]/65 rounded-2xl overflow-hidden shadow-xl shadow-black/30 flex flex-col justify-between transition-all duration-200">
          <div className="p-4 sm:p-5 pb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-[#F2D785]">
                P2P DIRECT
              </h2>
              <ArrowLeftRight className="w-5 h-5 text-[#2DD4BF]" aria-hidden="true" />
            </div>
            <span className="text-[11px] font-medium text-[#5EEAD4]">
              Accord direct
            </span>
          </div>

          <div className="px-4 sm:px-5">
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-[#060E1F]">
              <img
                src={CARD_P2P_DIRECT_IMAGE}
                alt="Deux membres CORIS REACTOR échangeant directement entre pairs"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#060E1F]/70 via-transparent to-transparent"
              />
            </div>
          </div>

          <div className="p-4 sm:p-5 pt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-slate-200 leading-relaxed">
              Les membres se mettent directement en relation
            </p>
            <Button
              variant="primary"
              size="sm"
              icon={<ArrowRight className="w-3.5 h-3.5" />}
              onClick={() => onExploreWithMode('p2p_direct')}
            >
              Explorer le P2P
            </Button>
          </div>
        </article>

        {/* CARTE 2 : SÉQUESTRE FACULTATIF */}
        <article className="group bg-gradient-to-b from-[#0E2142] to-[#081327] border border-[#D4AF37]/45 hover:border-[#D4AF37]/80 rounded-2xl overflow-hidden shadow-xl shadow-black/30 flex flex-col justify-between transition-all duration-200">
          <div className="p-4 sm:p-5 pb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-wide text-[#F2D785]">
                SÉQUESTRE FACULTATIF
              </h2>
              <ShieldCheck className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />
            </div>
            <span className="text-[11px] font-medium text-[#E6C776]">
              Accord vendeur requis
            </span>
          </div>

          <div className="px-4 sm:px-5">
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-[#060E1F]">
              <img
                src={CARD_ESCROW_OPTIONAL_IMAGE}
                alt="Poignée de main, document d'accord et bouclier de protection symbolisant le séquestre facultatif via intermédiaire habilité"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#060E1F]/70 via-transparent to-transparent"
              />
            </div>
          </div>

          <div className="p-4 sm:p-5 pt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-slate-200 leading-relaxed">
              Coordination renforcée avec un intermédiaire légalement habilité
            </p>
            <Button
              variant="gold"
              size="sm"
              icon={<FileCheck2 className="w-3.5 h-3.5" />}
              onClick={() => onNavigate('intermediaries')}
            >
              Découvrir le séquestre
            </Button>
          </div>
        </article>
      </section>

      {/* 3. TRANSACTIONS & OFFRES POPULAIRES */}
      <section aria-labelledby="popular-offers-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#F2D785] shrink-0">
              <Star className="w-4 h-4 fill-[#F2D785]" aria-hidden="true" />
            </div>
            <h2
              id="popular-offers-heading"
              className="font-display text-lg sm:text-xl font-bold text-white"
            >
              Transactions &amp; Offres populaires
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0D1E3A] border border-white/15 hover:border-[#2DD4BF]/60 text-xs font-medium text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <span>Voir tout</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {activeOffers.slice(0, 3).map((offer) => {
            const isFav = favoriteOfferIds.includes(offer.id);
            return (
              <article
                key={offer.id}
                className="bg-gradient-to-b from-[#0D1E3C] to-[#081327] border border-white/15 hover:border-[#2DD4BF]/50 rounded-2xl overflow-hidden shadow-lg shadow-black/25 flex flex-col justify-between transition-all duration-200"
              >
                <div>
                  {/* Image + Favorite toggle */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#060E1F]">
                    <img
                      src={getOfferImage(offer.assetType)}
                      alt={`Illustration corridor P2P ${offer.assetLabel}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-[#081327] via-transparent to-black/25"
                    />

                    <div className="absolute top-3 left-3 text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#060E1F]/80 border border-white/15 text-white backdrop-blur-xs">
                      {offer.side === 'sell' ? 'Vente' : 'Achat'} · {offer.assetType}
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

                  {/* Card Body */}
                  <div className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-white">
                        {offer.assetLabel}
                      </h3>
                      <span className="text-[11px] font-medium text-[#E6C776] shrink-0">
                        {getTransactionModeLabel(offer.transactionMode)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-slate-300">
                      <MapPin className="w-3.5 h-3.5 text-[#2DD4BF] shrink-0" aria-hidden="true" />
                      <span>{offer.country}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{offer.authorName}</span>
                    </div>

                    <div className="pt-2 border-t border-white/10 flex items-baseline justify-between gap-2 tabular-nums">
                      <div>
                        <div className="text-[11px] text-slate-400">Disponible</div>
                        <div className="text-sm font-semibold text-white">
                          {formatNumber(offer.amount)} u
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-slate-400">Prix proposé</div>
                        <div className="text-base font-bold text-[#2DD4BF]">
                          {formatNumber(offer.unitPrice)} {offer.settlementCurrency}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-4 pb-4">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      onSelectOffer(offer.id);
                      onNavigate('marketplace');
                    }}
                    className="w-full"
                  >
                    Consulter l’offre
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 4. TABLEAU DE BORD STRUCTURÉ (SUIVI OPÉRATIONS & ACTIVITÉ) */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <Card
            title="Transactions en cours"
            subtitle="Suivi de vos opérations directes et sous séquestre facultatif"
            action={
              <Button variant="ghost" size="sm" onClick={() => onNavigate('transactions')}>
                Tout voir
              </Button>
            }
            noPadding
          >
            <div className="divide-y divide-white/10">
              {activeTransactions.map((tx) => {
                const statusMeta = getTransactionStatusMeta(tx.status);
                const completedCount = tx.steps.filter((s) => s.completed).length;
                return (
                  <div
                    key={tx.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/3 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="font-mono font-semibold text-[#5EEAD4] tabular-nums">
                          {tx.reference}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-200">{getTransactionModeLabel(tx.mode)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{tx.country}</span>
                      </div>
                      <div className="text-sm sm:text-base font-display font-bold text-white tabular-nums">
                        {tx.assetLabel} ⇄ {formatNumber(tx.counterValue)} {tx.counterCurrency}
                      </div>
                      <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>
                          Contrepartie :{' '}
                          <strong className="font-medium text-white">
                            {tx.currentUserSide === 'buy' ? tx.sellerName : tx.buyerName}
                          </strong>
                        </span>
                        <span className="tabular-nums text-slate-400">
                          Étapes : {completedCount}/{tx.steps.length}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <StatusBadge tone={statusMeta.tone} label={statusMeta.label} />
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          onSelectTransaction(tx.id);
                          onNavigate('transactions');
                        }}
                      >
                        Détails
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Activité et notifications">
            <div className="space-y-3">
              {notifications.map((notif) => (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => onNavigate(notif.targetModule)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    notif.read
                      ? 'border-white/10 bg-white/3 hover:bg-white/6'
                      : 'border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/15'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{notif.title}</span>
                    {!notif.read ? (
                      <Clock className="w-3.5 h-3.5 text-[#E6C776] shrink-0" aria-label="Non lu" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-label="Lu" />
                    )}
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">{notif.description}</p>
                  <div className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
                    {notif.timestamp}
                  </div>
                </button>
              ))}
            </div>
          </Card>

          <Card title="Règles de coordination CORIS">
            <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
              <p>
                <strong className="text-white">Non-custodial :</strong> CORIS REACTOR met en relation les membres sans détenir ni transférer automatiquement les fonds externes.
              </p>
              <p>
                <strong className="text-white">Séquestre facultatif :</strong> activé uniquement avec l’accord explicite du vendeur et via un intermédiaire légalement habilité ({currentUser.country} &amp; diaspora).
              </p>
            </div>
            <div className="mt-3 pt-3 border-t border-white/10">
              <Button
                variant="secondary"
                size="sm"
                icon={<Users className="w-3.5 h-3.5" />}
                onClick={() => onNavigate('intermediaries')}
                className="w-full"
              >
                Consulter les intermédiaires
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
