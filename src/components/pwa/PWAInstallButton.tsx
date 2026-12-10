import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Monitor,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import {
  usePWAInstall,
  type PWAPlatformGuideType,
} from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'card' | 'topbar' | 'menu';
}

interface ManualGuideContent {
  badge: string;
  title: string;
  intro: string;
  steps: string[];
  note?: string;
}

function getManualGuideContent(guideType: PWAPlatformGuideType): ManualGuideContent {
  switch (guideType) {
    case 'android-chrome':
      return {
        badge: 'Android · Chrome',
        title: 'Installer depuis le menu Chrome',
        intro:
          'L’invite automatique n’est pas proposée pour le moment par Chrome. Vous pouvez installer CORIS REACTOR manuellement en 3 étapes :',
        steps: [
          'Appuyez sur le menu ⋮ en haut à droite de Chrome.',
          'Touchez « Ajouter à l’écran d’accueil » ou « Installer l’application ».',
          'Confirmez en appuyant sur « Installer » (ou « Ajouter »).',
        ],
      };
    case 'android-other':
      return {
        badge: 'Android',
        title: 'Ajouter à l’écran d’accueil sur Android',
        intro:
          'Ce navigateur ne déclenche pas la fenêtre native d’installation. Utilisez le menu du navigateur :',
        steps: [
          'Ouvrez le menu de votre navigateur (⋮ ou ☰).',
          'Sélectionnez « Installer l’application » ou « Ajouter à l’écran d’accueil ».',
          'Pour une expérience optimale sur Android, vous pouvez aussi ouvrir CORIS REACTOR dans Google Chrome.',
        ],
      };
    case 'ios-safari':
      return {
        badge: 'iPhone / iPad · Safari',
        title: 'Installer sur iPhone ou iPad',
        intro:
          'Sur iOS et iPadOS, l’ajout à l’écran d’accueil s’effectue depuis Safari :',
        steps: [
          'Assurez-vous d’ouvrir CORIS REACTOR dans Safari.',
          'Appuyez sur Partager (icône carré avec flèche vers le haut) dans la barre Safari.',
          'Faites défiler, sélectionnez « Sur l’écran d’accueil » puis appuyez sur « Ajouter ».',
        ],
      };
    case 'desktop-chromium':
      return {
        badge: 'Ordinateur · Chrome / Edge',
        title: 'Installer depuis votre navigateur ordinateur',
        intro:
          'Si la fenêtre automatique ne s’ouvre pas, utilisez l’option intégrée à la barre d’adresse ou au menu :',
        steps: [
          'Cliquez sur l’icône d’installation à droite de la barre d’adresse (si affichée).',
          'Sinon, ouvrez le menu du navigateur (⋮ ou ⋯) en haut à droite.',
          'Choisissez « Installer CORIS REACTOR » ou « Applications / Enregistrer et partager > Installer la page en tant qu’application ».',
        ],
      };
    case 'desktop-safari':
      return {
        badge: 'Mac · Safari',
        title: 'Ajouter CORIS REACTOR au Dock',
        intro:
          'Safari sur macOS ne propose pas la fenêtre automatique Chrome, mais permet l’ajout direct au Dock :',
        steps: [
          'Dans la barre de menus Safari en haut, cliquez sur « Fichier » (ou le bouton Partager).',
          'Sélectionnez « Ajouter au Dock… ».',
          'Validez pour lancer CORIS REACTOR comme une application dédiée.',
        ],
      };
    case 'desktop-firefox':
      return {
        badge: 'Ordinateur · Firefox',
        title: 'Installation non prise en charge nativement par Firefox',
        intro:
          'Firefox sur ordinateur ne prend pas encore en charge l’installation native des applications web (PWA).',
        steps: [
          'Pour installer CORIS REACTOR sur votre ordinateur, ouvrez ce site dans Google Chrome, Microsoft Edge ou Safari (macOS).',
          'Vous pouvez aussi ajouter cette page à vos favoris Firefox ou l’installer directement sur votre téléphone Android / iPhone.',
        ],
      };
    default:
      return {
        badge: 'Navigateur web',
        title: 'Ajouter CORIS REACTOR à votre écran d’accueil',
        intro:
          'Ce navigateur ne propose pas de fenêtre d’installation automatique :',
        steps: [
          'Ouvrez le menu de votre navigateur.',
          'Recherchez « Installer l’application » ou « Ajouter à l’écran d’accueil ».',
          'À défaut, ouvrez CORIS REACTOR dans Google Chrome (Android/ordinateur) ou Safari (iPhone/iPad).',
        ],
      };
  }
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'topbar',
}) => {
  const { isInstallable, isInstalled, isIOS, guideType, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showInlineGuide, setShowInlineGuide] = useState(false);

  // Masque automatiquement l'invitation dès que l'app est ouverte en mode standalone.
  if (isInstalled) {
    return null;
  }

  const guide = getManualGuideContent(guideType);

  const handleInstallAction = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome !== 'accepted') {
        if (variant === 'card') {
          setShowInlineGuide(true);
        } else {
          setShowGuideModal(true);
        }
      }
      return;
    }

    if (variant === 'card') {
      setShowInlineGuide((prev) => !prev);
    } else {
      setShowGuideModal(true);
    }
  };

  const renderGuideModal = () =>
    showGuideModal ? (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="coris-pwa-guide-title"
          className="w-full max-w-md rounded-2xl bg-[#0B1830] border border-[#D4AF37]/45 p-5 shadow-2xl text-white"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/pwa-192x192.png"
                alt="Icône CORIS REACTOR"
                className="w-10 h-10 rounded-xl shrink-0 border border-[#D4AF37]/40"
              />
              <div className="min-w-0">
                <span className="inline-block text-[10.5px] font-semibold uppercase tracking-wider text-[#5EEAD4]">
                  {guide.badge}
                </span>
                <h3
                  id="coris-pwa-guide-title"
                  className="font-display text-base font-bold text-white leading-snug"
                >
                  {guide.title}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              aria-label="Fermer"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="mt-3 text-xs text-slate-300 leading-relaxed">
            {guide.intro}
          </p>

          <ol className="mt-3 space-y-2 text-xs text-slate-100 bg-[#060E1F] border border-white/10 rounded-xl p-3.5">
            {guide.steps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                <span className="w-5 h-5 rounded-full bg-[#132B56] border border-[#2DD4BF]/45 text-[#5EEAD4] font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <button
            type="button"
            onClick={() => setShowGuideModal(false)}
            className="mt-4 w-full py-2.5 rounded-xl bg-[#132B56] hover:bg-[#193870] border border-white/15 text-xs font-semibold text-white cursor-pointer"
          >
            Compris
          </button>
        </div>
      </div>
    ) : null;

  // Carte dédiée sur l'écran d'accueil (mobile + ordinateur)
  if (variant === 'card') {
    return (
      <section
        aria-label="Installation de l’application CORIS REACTOR"
        data-testid="pwa-install-home-card"
        className="rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-r from-[#0F244A] via-[#0B1936] to-[#081327] p-3.5 sm:p-4 shadow-lg shadow-black/30"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Icône CORIS REACTOR"
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl border border-[#D4AF37]/45 shadow-md shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm sm:text-base font-bold text-white">
                  Installer CORIS REACTOR
                </h2>
                <span className="text-[10.5px] font-semibold text-[#5EEAD4] bg-[#2DD4BF]/10 border border-[#2DD4BF]/30 px-2 py-0.5 rounded-md">
                  {isInstallable ? 'Installation rapide' : guide.badge}
                </span>
              </div>
              <p className="text-xs sm:text-[13px] text-slate-300 mt-0.5 leading-snug">
                Accédez rapidement à CORIS REACTOR depuis votre écran d&apos;accueil.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleInstallAction()}
            data-testid="pwa-install-home-button"
            className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#2DD4BF] to-[#22D3EE] hover:brightness-105 text-[#061022] text-xs sm:text-sm font-bold shadow-md shadow-[#2DD4BF]/20 transition cursor-pointer"
          >
            {isInstallable ? (
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : isIOS ? (
              <Share className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : guideType === 'desktop-chromium' ||
              guideType === 'desktop-firefox' ||
              guideType === 'desktop-safari' ? (
              <Monitor className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>Installer maintenant</span>
          </button>
        </div>

        {!isInstallable && (
          <div className="mt-3 pt-2.5 border-t border-white/10">
            <button
              type="button"
              onClick={() => setShowInlineGuide((prev) => !prev)}
              aria-expanded={showInlineGuide}
              className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#E6C776] hover:text-[#F2D785] cursor-pointer"
            >
              {showInlineGuide ? (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {showInlineGuide
                  ? 'Masquer les instructions'
                  : `${guide.title} — Voir les étapes`}
              </span>
            </button>

            {showInlineGuide && (
              <div
                data-testid="pwa-install-manual-guide"
                className="mt-2.5 rounded-xl bg-[#060E1F]/90 border border-white/10 p-3 space-y-2"
              >
                <p className="text-xs text-slate-300 leading-relaxed">
                  {guide.intro}
                </p>
                <ol className="space-y-1.5 text-xs text-slate-100">
                  {guide.steps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2 leading-relaxed">
                      <span className="w-4 h-4 rounded-full bg-[#132B56] border border-[#2DD4BF]/45 text-[#5EEAD4] font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </section>
    );
  }

  // Variante dans le Menu principal (toujours disponible hors mode standalone)
  if (variant === 'menu') {
    return (
      <>
        <button
          type="button"
          onClick={() => void handleInstallAction()}
          className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left rounded-2xl bg-[#0B1830] border border-[#2DD4BF]/35 hover:border-[#2DD4BF] hover:bg-[#0E2040] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Icône CORIS REACTOR"
              className="w-9 h-9 rounded-xl border border-[#D4AF37]/40 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">
                Installer CORIS REACTOR
              </div>
              <div className="text-xs text-slate-300 truncate mt-0.5">
                Accédez rapidement à CORIS REACTOR depuis votre écran d&apos;accueil.
              </div>
            </div>
          </div>
          <span className="shrink-0 px-3 py-1.5 rounded-lg bg-[#2DD4BF] text-[#061022] text-xs font-bold">
            {isInstallable ? 'Installer maintenant' : 'Guide'}
          </span>
        </button>
        {renderGuideModal()}
      </>
    );
  }

  // Variante discrète dans la barre supérieure (toujours disponible hors mode standalone)
  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallAction()}
        aria-label="Installer CORIS REACTOR"
        title="Installer CORIS REACTOR"
        className={`h-9 sm:h-10 px-2.5 md:px-3.5 rounded-full bg-[#0E2040] inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
          isInstallable
            ? 'border border-[#2DD4BF]/55 hover:border-[#5EEAD4] text-[#5EEAD4] hover:text-white'
            : 'border border-[#D4AF37]/45 hover:border-[#2DD4BF] text-[#E6C776] hover:text-[#5EEAD4]'
        }`}
      >
        {isInstallable ? (
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        <span className="hidden md:inline">Installer</span>
      </button>
      {renderGuideModal()}
    </>
  );
};
