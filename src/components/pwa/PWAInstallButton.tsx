import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'topbar' | 'menu';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'topbar',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Masque automatiquement le bouton dès que l'application fonctionne en mode standalone.
  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    if (variant === 'menu') {
      return (
        <button
          type="button"
          onClick={() => void install()}
          className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left rounded-2xl bg-[#0B1830] border border-[#2DD4BF]/35 hover:border-[#2DD4BF] hover:bg-[#0E2040] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#060E1F] border border-[#2DD4BF]/40 flex items-center justify-center shrink-0">
              <Download className="w-4 h-4 text-[#5EEAD4]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">
                Installer l’application CORIS REACTOR
              </div>
              <div className="text-xs text-slate-300 truncate mt-0.5">
                Accès rapide depuis l’écran d’accueil sans barre de navigation
              </div>
            </div>
          </div>
          <span className="shrink-0 px-3 py-1.5 rounded-lg bg-[#2DD4BF] text-[#061022] text-xs font-bold">
            Installer
          </span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Installer l’application CORIS REACTOR"
        title="Installer l’application"
        className="h-9 sm:h-10 px-2.5 md:px-3.5 rounded-full bg-[#0E2040] border border-[#2DD4BF]/55 hover:border-[#5EEAD4] text-[#5EEAD4] hover:text-white inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0"
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="hidden md:inline">Installer</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        {variant === 'menu' ? (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left rounded-2xl bg-[#0B1830] border border-[#D4AF37]/35 hover:border-[#D4AF37] hover:bg-[#0E2040] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#060E1F] border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4 text-[#E6C776]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  Ajouter CORIS REACTOR sur l’écran d’accueil
                </div>
                <div className="text-xs text-slate-300 truncate mt-0.5">
                  Instructions d’installation sur iPhone / iPad
                </div>
              </div>
            </div>
            <span className="shrink-0 px-2.5 py-1 rounded-lg border border-[#D4AF37]/45 text-[#F2D785] text-xs font-semibold">
              Guide
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            aria-label="Installer sur iPhone ou iPad"
            title="Ajouter à l’écran d’accueil"
            className="h-9 sm:h-10 px-2.5 md:px-3 rounded-full bg-[#0E2040] border border-[#D4AF37]/45 hover:border-[#2DD4BF] text-[#E6C776] hover:text-[#5EEAD4] inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors cursor-pointer shrink-0"
          >
            <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Installer</span>
          </button>
        )}

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="coris-ios-install-title"
              className="w-full max-w-sm rounded-2xl bg-[#0B1830] border border-[#D4AF37]/40 p-5 shadow-2xl text-white"
            >
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="coris-ios-install-title"
                  className="font-display text-base font-bold text-white"
                >
                  Installer CORIS REACTOR
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Fermer"
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">
                1. Appuyez sur le bouton <strong className="text-white">Partager</strong> dans la barre Safari.<br />
                2. Faites défiler puis touchez <strong className="text-white">Sur l’écran d’accueil</strong>.<br />
                3. Validez pour lancer CORIS REACTOR comme une application autonome.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full py-2.5 rounded-xl bg-[#132B56] hover:bg-[#193870] border border-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
