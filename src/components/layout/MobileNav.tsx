import React from 'react';
import { Home, Store, Plus, FileText, MoreHorizontal } from 'lucide-react';
import type { ModuleId } from '../../types/coris';

interface MobileNavProps {
  activeModule: ModuleId;
  favoritesMode: boolean;
  myOffersCount: number;
  onSelectHome: () => void;
  onSelectMarket: () => void;
  onSelectPublish: () => void;
  onSelectMyOffers: () => void;
  onSelectMenu: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({
  activeModule,
  favoritesMode,
  myOffersCount,
  onSelectHome,
  onSelectMarket,
  onSelectPublish,
  onSelectMyOffers,
  onSelectMenu,
}) => {
  const isHome = activeModule === 'dashboard';
  const isMarket = activeModule === 'marketplace' && !favoritesMode;
  const isPublish = activeModule === 'publish';
  const isMyOffers = activeModule === 'my-offers';
  const isMenu =
    activeModule === 'menu' ||
    activeModule === 'intermediaries' ||
    activeModule === 'transactions' ||
    activeModule === 'messaging' ||
    (activeModule === 'marketplace' && favoritesMode);

  return (
    <nav
      aria-label="Navigation mobile rapide"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[62px] bg-[#071124]/98 backdrop-blur-md border-t border-white/12 px-1.5 flex items-center justify-around"
    >
      <button
        type="button"
        onClick={onSelectHome}
        aria-current={isHome ? 'page' : undefined}
        className={`relative flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[44px] text-[10px] sm:text-[10.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
          isHome ? 'text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
        }`}
      >
        {isHome && (
          <span className="absolute -top-[8px] w-8 h-0.5 rounded-full bg-[#2DD4BF]" />
        )}
        <Home className="w-[18px] h-[18px]" />
        <span>Accueil</span>
      </button>

      <button
        type="button"
        onClick={onSelectMarket}
        aria-current={isMarket ? 'page' : undefined}
        className={`relative flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[44px] text-[10px] sm:text-[10.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
          isMarket ? 'text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
        }`}
      >
        {isMarket && (
          <span className="absolute -top-[8px] w-8 h-0.5 rounded-full bg-[#2DD4BF]" />
        )}
        <Store className="w-[18px] h-[18px]" />
        <span>Marché</span>
      </button>

      {/* Central larger glowing turquoise Publier button */}
      <button
        type="button"
        onClick={onSelectPublish}
        aria-current={isPublish ? 'page' : undefined}
        className="relative flex flex-col items-center justify-end pb-1 min-w-[60px] cursor-pointer group"
      >
        <span
          className={`-mt-6 w-12 h-12 rounded-full flex items-center justify-center transition-transform duration-150 group-hover:scale-105 bg-gradient-to-br from-[#67E8F9] via-[#2DD4BF] to-[#0891B2] text-[#051021] border-2 border-[#060E1F] shadow-[0_0_20px_rgba(45,212,191,0.6)] ${
            isPublish ? 'ring-2 ring-white/80' : ''
          }`}
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </span>
        <span
          className={`text-[10px] sm:text-[10.5px] font-medium mt-0.5 leading-none whitespace-nowrap ${
            isPublish ? 'text-[#2DD4BF]' : 'text-slate-300'
          }`}
        >
          Publier
        </span>
      </button>

      <button
        type="button"
        onClick={onSelectMyOffers}
        aria-current={isMyOffers ? 'page' : undefined}
        className={`relative flex flex-col items-center justify-center gap-0.5 min-w-[58px] min-h-[44px] text-[10px] sm:text-[10.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
          isMyOffers ? 'text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
        }`}
      >
        {isMyOffers && (
          <span className="absolute -top-[8px] w-8 h-0.5 rounded-full bg-[#2DD4BF]" />
        )}
        <FileText className="w-[18px] h-[18px]" />
        <span>Mes offres</span>
        {myOffersCount > 0 && (
          <span className="absolute top-0 right-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#D4AF37] text-[#061022] text-[9px] font-bold tabular-nums flex items-center justify-center">
            {myOffersCount}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={onSelectMenu}
        aria-current={isMenu ? 'page' : undefined}
        className={`relative flex flex-col items-center justify-center gap-0.5 min-w-[56px] min-h-[44px] text-[10px] sm:text-[10.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
          isMenu ? 'text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
        }`}
      >
        {isMenu && (
          <span className="absolute -top-[8px] w-8 h-0.5 rounded-full bg-[#2DD4BF]" />
        )}
        <MoreHorizontal className="w-[18px] h-[18px]" />
        <span>Menu</span>
      </button>
    </nav>
  );
};
