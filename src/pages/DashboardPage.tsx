import React, { useEffect, useState } from 'react';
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
  CircleCheck,
} from 'lucide-react';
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

const heroSlides = [
  {
    eyebrow: 'CORIS REACTOR',
    title: 'Connecter les membres. Faciliter les échanges.',
    description: 'La plateforme dédiée aux échanges de crédits internes des start-up.',
    detail: 'Explorez les offres disponibles et entrez en relation avec les membres de vos communautés.',
    image: HERO_HANDSHAKE_IMAGE,
    accent: 'from-[#07152d]/78 via-[#07152d]/38 to-transparent',
    icon: Handshake,
    points: ['Réseaux de start-up', 'Offres entre membres', 'Contact direct'],
  },
  {
    eyebrow: 'P2P DIRECT',
    title: 'Des opportunités, en toute simplicité.',
    description: 'Consultez les offres et échangez directement avec leurs annonceurs.',
    detail: 'Les participants conviennent ensemble des modalités et réalisent leurs transferts en dehors de CORIS.',
    image: CARD_P2P_DIRECT_IMAGE,
    accent: 'from-[#061a2c]/78 via-[#06243b]/38 to-transparent',
    icon: ArrowLeftRight,
    points: ['Offres consultables', 'Échanges entre membres', 'Modalités convenues ensemble'],
  },
  {
    eyebrow: 'SÉQUESTRE FACULTATIF',
    title: 'Une option d’accompagnement pour certains échanges.',
    description: 'Consultez les représentants disponibles et les conditions proposées.',
    detail: 'Le recours à un intermédiaire reste facultatif et dépend de l’accord des participants.',
    image: CARD_ESCROW_OPTIONAL_IMAGE,
    accent: 'from-[#17172a]/78 via-[#25203a]/38 to-transparent',
    icon: ShieldCheck,
    points: ['Choix facultatif', 'Intermédiaire désigné', 'Accord préalable des parties'],
  },
];

export const DashboardPage: React.FC<DashboardPageProps> = ({
  offers,
  favoriteOfferIds,
  onToggleFavorite,
  onNavigate,
  onExploreWithMode,
  onSelectOffer,
}) => {
  const activeOffers = offers.filter((o) => o.status === 'active').slice(0, 3);
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % heroSlides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const slide = heroSlides[activeSlide];
  const SlideIcon = slide.icon;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Présentation principale : carrousel automatique */}
      <section
        aria-label="Présentation de CORIS REACTOR"
        className="relative isolate h-[158px] sm:h-[180px] overflow-hidden rounded-[20px] border border-white/10 bg-[#0B1C36] shadow-[0_18px_55px_rgba(0,0,0,0.28)]"
      >
        {heroSlides.map((item, index) => (
          <div
            key={item.eyebrow}
            aria-hidden={index !== activeSlide}
            className={`absolute inset-0 transition-opacity duration-700 ${index === activeSlide ? 'opacity-100' : 'opacity-0'}`}
          >
            <img
              src={item.image}
              alt=""
              className="absolute inset-0 h-full w-full object-cover object-center brightness-110 saturate-125"
              referrerPolicy="no-referrer"
            />
            <div className={`absolute inset-0 bg-gradient-to-r ${item.accent}`} />
            <div className="absolute inset-0 bg-gradient-to-t from-[#061326]/65 via-transparent to-[#061326]/10" />
          </div>
        ))}

        <div className="relative z-10 flex h-[158px] sm:h-[180px] flex-col justify-between p-3.5 sm:p-5 lg:p-6">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-[#68E7D7] backdrop-blur-sm">
              <SlideIcon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
            </span>
            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.18em] text-[#F0D78D]">
              {slide.eyebrow}
            </span>
          </div>

          <div key={activeSlide} className="max-w-[700px] animate-[coris-slide-in_.55s_ease-out] pr-1">
            <p className="mb-1 text-[9px] sm:text-[10px] font-semibold tracking-wide text-[#72E9DC]">
              {activeSlide === 0 ? 'Connecter. Échanger. Développer.' : 'CORIS REACTOR · Échanges de crédits internes'}
            </p>
            <h1 className="max-w-[640px] text-[17px] sm:text-[22px] lg:text-[26px] font-bold leading-tight tracking-tight text-white text-balance">
              {slide.title}
            </h1>
            <p className="mt-1 max-w-[590px] text-[10px] sm:text-xs font-semibold leading-snug text-white/95">
              {slide.description}
            </p>
            <p className="mt-1 hidden max-w-[590px] text-[10px] leading-snug text-slate-200 sm:block">
              {slide.detail}
            </p>
            <div className="mt-1.5 hidden flex-wrap gap-1.5 sm:flex">
              {slide.points.map((point) => (
                <span key={point} className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-[#061326]/45 px-2.5 py-1.5 text-[10px] sm:text-xs font-medium text-white/95 backdrop-blur-sm">
                  <CircleCheck className="h-3.5 w-3.5 text-[#69E5D5]" aria-hidden="true" />
                  {point}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2" aria-label={`Diapositive ${activeSlide + 1} sur ${heroSlides.length}`}>
              {heroSlides.map((item, index) => (
                <button
                  key={item.eyebrow}
                  type="button"
                  onClick={() => setActiveSlide(index)}
                  aria-label={`Afficher la présentation ${index + 1}`}
                  aria-pressed={activeSlide === index}
                  className={`h-1.5 rounded-full transition-all duration-300 ${activeSlide === index ? 'w-8 bg-[#5EEAD4]' : 'w-2.5 bg-white/45 hover:bg-white/80'}`}
                />
              ))}
            </div>
            <span className="text-[9px] font-medium tracking-wide text-white/75">
              {String(activeSlide + 1).padStart(2, '0')} / 03
            </span>
          </div>
        </div>
      </section>

      {/* Accès principaux : deux cartes rectangulaires, image et texte côte à côte */}
      <section aria-label="Choisir un mode d’échange" className="grid w-full grid-cols-2 items-stretch gap-2 sm:gap-3 md:gap-4">
        <button
          type="button"
          onClick={() => onExploreWithMode('p2p_direct')}
          className="group flex h-full min-h-[116px] min-w-0 flex-row overflow-hidden rounded-2xl border border-[#2DD4BF]/35 bg-gradient-to-br from-[#10334A] to-[#08182B] text-left shadow-lg shadow-black/20 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#5EEAD4]/80 sm:min-h-[150px]"
        >
          <div className="relative w-[38%] min-w-[76px] shrink-0 overflow-hidden sm:w-[40%] sm:min-w-[112px]">
            <img src={CARD_P2P_DIRECT_IMAGE} alt="Illustration professionnelle d’un échange entre membres" className="h-full min-h-[116px] w-full object-cover object-center brightness-110 saturate-125 transition-transform duration-500 group-hover:scale-105 sm:min-h-[150px]" referrerPolicy="no-referrer" />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#08182B]/35" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center p-2 sm:p-3">
            <span className="mb-1.5 inline-flex w-fit rounded-full border border-[#5EEAD4]/40 bg-[#062C38]/65 px-2 py-1 text-[8px] sm:text-[10px] font-bold tracking-[0.1em] text-[#8AF3E5]">MODE 01</span>
            <span className="font-display text-[12px] leading-tight sm:text-lg font-extrabold text-white">P2P DIRECT</span>
            <p className="mt-1.5 text-[9px] leading-snug sm:text-xs sm:leading-relaxed text-slate-200">
              Échangez directement avec les membres et convenez des modalités.
            </p>
            <span className="mt-2 inline-flex items-center gap-0.5 text-[9px] sm:text-xs font-bold text-[#67E9D8]">
              Explorer <ChevronRight className="h-3 w-3" />
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onExploreWithMode('escrow_optional')}
          className="group flex h-full min-h-[116px] min-w-0 flex-row overflow-hidden rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#382D19] to-[#15182A] text-left shadow-lg shadow-black/20 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F2D785]/80 sm:min-h-[150px]"
        >
          <div className="relative w-[38%] min-w-[76px] shrink-0 overflow-hidden sm:w-[40%] sm:min-w-[112px]">
            <img src={CARD_ESCROW_OPTIONAL_IMAGE} alt="Illustration professionnelle de coordination d’échange" className="h-full min-h-[132px] w-full object-cover transition-transform duration-500 group-hover:scale-105 sm:min-h-[150px]" referrerPolicy="no-referrer" />
            <div className="absolute inset-0 bg-gradient-to-r from-transparent to-[#15182A]/35" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center p-2 sm:p-3">
            <span className="mb-1.5 inline-flex w-fit rounded-full border border-[#F2D785]/45 bg-[#342713]/75 px-2 py-1 text-[8px] sm:text-[10px] font-bold tracking-[0.1em] text-[#F5DE9A]">MODE 02</span>
            <span className="font-display text-[11px] leading-tight sm:text-lg font-extrabold text-white">SÉQUESTRE</span>
            <p className="mt-1.5 text-[9px] leading-snug sm:text-xs sm:leading-relaxed text-slate-200">
              Option facultative avec un intermédiaire choisi d’un commun accord.
            </p>
            <span className="mt-2 inline-flex items-center gap-0.5 text-[9px] sm:text-xs font-bold text-[#F2D785]">
              Voir les conditions <ChevronRight className="h-3 w-3" />
            </span>
          </div>
        </button>
      </section>

      <PWAInstallButton variant="card" />

      {/* Offres récemment publiées */}
      <section aria-labelledby="popular-offers-heading" className="space-y-2.5 sm:space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Star className="w-4 h-4 text-[#F2D785] fill-[#F2D785] shrink-0" aria-hidden="true" />
            <h2 id="popular-offers-heading" className="font-display text-sm sm:text-lg font-bold text-white">
              Offres récemment publiées
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full bg-[#0D1E3A] border border-white/15 hover:border-[#2DD4BF]/60 text-[11px] sm:text-xs font-medium text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <span>Voir tout</span><ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {activeOffers.length > 0 ? (
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {activeOffers.map((offer) => {
              const isFav = favoriteOfferIds.includes(offer.id);
              const availUnit = offer.available.network ? `${offer.available.unit} ${offer.available.network}` : offer.available.unit;
              const firstOpt = offer.wantedOptions[0];
              const firstOptUnit = firstOpt ? (firstOpt.network ? `${firstOpt.unit} ${firstOpt.network}` : firstOpt.unit) : '';
              const extraCount = Math.max(0, offer.wantedOptions.length - 1);
              return (
                <article key={offer.id} className="flex flex-col overflow-hidden rounded-xl sm:rounded-2xl border border-white/15 bg-gradient-to-b from-[#0D1E3C] to-[#081327] shadow-md shadow-black/25">
                  <div className="relative h-[68px] sm:h-[130px] w-full overflow-hidden bg-[#060E1F]">
                    <button type="button" onClick={() => { onSelectOffer(offer.id); onNavigate('marketplace'); }} className="block h-full w-full cursor-pointer" aria-label={`Consulter ${offer.assetLabel} - ${offer.country}`}>
                      <img src={getOfferImage(offer.assetType)} alt={offer.assetLabel} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                    </button>
                    <span className="pointer-events-none absolute top-1.5 left-1.5 rounded bg-[#060E1F]/85 px-1.5 py-0.5 text-[9.5px] sm:text-[11px] font-semibold text-white">
                      {offer.transactionMode === 'escrow_optional' ? 'Séquestre' : 'P2P'}
                    </span>
                    <button type="button" onClick={() => onToggleFavorite(offer.id)} aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'} className={`absolute top-1.5 right-1.5 flex h-6 w-6 sm:h-8 sm:w-8 items-center justify-center rounded-full border transition-colors cursor-pointer ${isFav ? 'bg-[#D4AF37] border-[#F2D785] text-[#061022]' : 'bg-[#060E1F]/80 border-white/25 text-white hover:border-[#2DD4BF]'}`}>
                      <Heart className={`h-3 w-3 sm:h-4 sm:w-4 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                  <button type="button" onClick={() => { onSelectOffer(offer.id); onNavigate('marketplace'); }} className="flex flex-1 cursor-pointer flex-col justify-between space-y-1 p-2 text-left sm:space-y-1.5 sm:p-3.5">
                    <div>
                      <div className="truncate font-display text-[11px] sm:text-base font-bold text-white tabular-nums">{formatNumber(offer.available.amount)} {availUnit}</div>
                      <div className="flex items-center gap-1 truncate text-[9.5px] sm:text-xs text-slate-300">
                        <MapPin className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 shrink-0 text-[#2DD4BF]" aria-hidden="true" />
                        <span className="truncate">{offer.country}</span>
                      </div>
                    </div>
                    <div className="border-t border-white/10 pt-1 tabular-nums">
                      <div className="truncate text-[9px] sm:text-xs text-slate-400">{extraCount > 0 ? `${offer.wantedOptions.length} options` : 'En échange'}</div>
                      <div className="truncate text-[10.5px] sm:text-sm font-bold text-[#2DD4BF]">{firstOpt ? `${formatNumber(firstOpt.amount)} ${firstOptUnit}` : '—'}</div>
                    </div>
                  </button>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-6 text-center">
            <p className="text-sm font-semibold text-slate-200">Aucune offre active pour le moment</p>
            <p className="mt-1 text-xs text-slate-400">Les nouvelles annonces apparaîtront ici.</p>
          </div>
        )}
      </section>

      <div className="flex items-start justify-center gap-2 border-t border-white/10 pt-3 text-center text-[10px] sm:text-xs leading-relaxed text-slate-400">
        <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5EEAD4]" aria-hidden="true" />
        <p>Les échanges sont convenus et réalisés directement entre les participants. CORIS REACTOR ne reçoit ni ne conserve les fonds transférés.</p>
      </div>
    </div>
  );
};
