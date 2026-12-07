import React from 'react';
import { Home, LayoutGrid, Plus, Heart, User } from 'lucide-react';
import type { ModuleId } from '../../types/coris';

interface MobileNavProps {
  activeModule: ModuleId;
  favoritesMode: boolean;
  favoritesCount: number;
  onSelectHome: () => void;
  onSelectExplore: () => void;
  onSelectPublish: () => void;
  onSelectFavorites: () => void;
  onSelectProfile: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({
  activeModule,
  favoritesMode,
  favoritesCount,
  onSelectHome,
  onSelectExplore,
  onSelectPublish,
  onSelectFavorites,
  onSelectProfile,
}) => {
  const isHome = activeModule === 'dashboard';
  const isExplore = activeModule === 'marketplace' && !favoritesMode;
  const isPublish = activeModule === 'publish';
  const isFavorites = activeModule === 'marketplace' && favoritesMode;
  const isProfile = activeModule === 'profile';

  return (
    <nav
      aria-label="Navigation mobile rapide"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[66px] bg-[#071124]/96 backdrop-blur-md border-t border-white/12 px-2 flex items-center justify-around"
    >
      {/* Accueil */}
      <button
        type="button"
        onClick={onSelectHome}
        aria-current={isHome ? 'page' : undefined}
        className={`relative flex flex-col items-center justify-center gap-1 min-w-[56px] min-h-[48px] text-[11px] font-medium transition-colors cursor-pointer ${
          isHome ? 'text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
        }`}
      >
        {isHome && (
          <span className="absolute -top-[9px] w-8 h-0.5 rounded-full bg-[#2DD4BF]" />
        )}
        <Home className="w-5 h-5" />
        <span>Accueil</span>
      </button>

      {/* Explorer */}
      <button
        type="button"
        onClick={onSelectExplore}
        aria-current={isExplore ? 'page' : undefined}
        className={`relative flex flex-col items-center justify-center gap-1 min-w-[56px] min-h-[48px] text-[11px] font-medium transition-colors cursor-pointer ${
          isExplore ? 'text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
        }`}
      >
        {isExplore && (
          <span className="absolute -top-[9px] w-8 h-0.5 rounded-full bg-[#2DD4BF]" />
        )}
        <LayoutGrid className="w-5 h-5" />
        <span>Explorer</span>
      </button>

      {/* Central luminous turquoise Publier button */}
      <button
        type="button"
        onClick={onSelectPublish}
        aria-current={isPublish ? 'page' : undefined}
        className="relative flex flex-col items-center justify-end pb-1 min-w-[64px] cursor-pointer group"
      >
        <span
          className={`-mt-6 w-13 h-13 rounded-full flex items-center justify-center transition-transform duration-150 group-hover:scale-105 bg-gradient-to-br from-[#67E8F9] via-[#2DD4BF] to-[#0891B2] text-[#051021] border-2 border-[#060E1F] shadow-[0_0_20px_rgba(45,212,191,0.55)] ${
            isPublish ? 'ring-2 ring-white/80' : ''
          }`}
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </span>
        <span
          className={`text-[11px] font-medium mt-0.5 ${
            isPublish ? 'text-[#2DD4BF]' : 'text-slate-300'
          }`}
        >
          Publier
        </span>
      </button>

      {/* Favoris */}
      <button
        type="button"
        onClick={onSelectFavorites}
        aria-current={isFavorites ? 'page' : undefined}
        className={`relative flex flex-col items-center justify-center gap-1 min-w-[56px] min-h-[48px] text-[11px] font-medium transition-colors cursor-pointer ${
          isFavorites ? 'text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
        }`}
      >
        {isFavorites && (
          <span className="absolute -top-[9px] w-8 h-0.5 rounded-full bg-[#2DD4BF]" />
        )}
        <Heart className="w-5 h-5" />
        <span>Favoris</span>
        {favoritesCount > 0 && (
          <span className="absolute top-0.5 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#D4AF37] text-[#061022] text-[10px] font-bold tabular-nums flex items-center justify-center">
            {favoritesCount}
          </span>
        )}
      </button>

      {/* Profil */}
      <button
        type="button"
        onClick={onSelectProfile}
        aria-current={isProfile ? 'page' : undefined}
        className={`relative flex flex-col items-center justify-center gap-1 min-w-[56px] min-h-[48px] text-[11px] font-medium transition-colors cursor-pointer ${
          isProfile ? 'text-[#2DD4BF]' : 'text-slate-400 hover:text-white'
        }`}
      >
        {isProfile && (
          <span className="absolute -top-[9px] w-8 h-0.5 rounded-full bg-[#2DD4BF]" />
        )}
        <User className="w-5 h-5" />
        <span>Profil</span>
      </button>
    </nav>
  );
};
