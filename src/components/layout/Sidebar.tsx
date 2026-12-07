import React from 'react';
import {
  LayoutDashboard,
  Store,
  PlusCircle,
  Layers,
  ArrowLeftRight,
  MessageSquare,
  UserCheck,
  Users,
  Scale,
  Shield,
  Heart,
  X,
} from 'lucide-react';
import { CorisLogo } from '../brand/CorisLogo';
import type { ModuleId, UserProfile } from '../../types/coris';

interface SidebarProps {
  activeModule: ModuleId;
  favoritesMode: boolean;
  favoritesCount: number;
  onSelectModule: (module: ModuleId) => void;
  onSelectFavorites: () => void;
  currentUser: UserProfile;
  unreadMessagesCount: number;
  openDisputesCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  count?: number;
  active: boolean;
  onClick: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  favoritesMode,
  favoritesCount,
  onSelectModule,
  onSelectFavorites,
  currentUser,
  unreadMessagesCount,
  openDisputesCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const handleNavClick = (id: ModuleId) => {
    onSelectModule(id);
    onCloseMobile();
  };

  const handleFavoritesClick = () => {
    onSelectFavorites();
    onCloseMobile();
  };

  const groups: { title: string; items: NavItem[] }[] = [
    {
      title: 'Espace principal',
      items: [
        {
          id: 'dashboard',
          label: 'Tableau de bord',
          icon: <LayoutDashboard className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'dashboard',
          onClick: () => handleNavClick('dashboard'),
        },
        {
          id: 'marketplace',
          label: 'Marché P2P',
          icon: <Store className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'marketplace' && !favoritesMode,
          onClick: () => handleNavClick('marketplace'),
        },
        {
          id: 'favorites',
          label: 'Offres favorites',
          icon: <Heart className="w-4 h-4" aria-hidden="true" />,
          count: favoritesCount > 0 ? favoritesCount : undefined,
          active: activeModule === 'marketplace' && favoritesMode,
          onClick: handleFavoritesClick,
        },
        {
          id: 'publish',
          label: 'Publier une offre',
          icon: <PlusCircle className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'publish',
          onClick: () => handleNavClick('publish'),
        },
      ],
    },
    {
      title: 'Opérations P2P',
      items: [
        {
          id: 'my-offers',
          label: 'Mes offres',
          icon: <Layers className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'my-offers',
          onClick: () => handleNavClick('my-offers'),
        },
        {
          id: 'transactions',
          label: 'Transactions',
          icon: <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'transactions',
          onClick: () => handleNavClick('transactions'),
        },
        {
          id: 'messaging',
          label: 'Messagerie',
          icon: <MessageSquare className="w-4 h-4" aria-hidden="true" />,
          count: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
          active: activeModule === 'messaging',
          onClick: () => handleNavClick('messaging'),
        },
      ],
    },
    {
      title: 'Confiance et réseau',
      items: [
        {
          id: 'intermediaries',
          label: 'Intermédiaires',
          icon: <Users className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'intermediaries',
          onClick: () => handleNavClick('intermediaries'),
        },
        {
          id: 'disputes',
          label: 'Litiges et assistance',
          icon: <Scale className="w-4 h-4" aria-hidden="true" />,
          count: openDisputesCount > 0 ? openDisputesCount : undefined,
          active: activeModule === 'disputes',
          onClick: () => handleNavClick('disputes'),
        },
        {
          id: 'profile',
          label: 'Profil et vérification',
          icon: <UserCheck className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'profile',
          onClick: () => handleNavClick('profile'),
        },
      ],
    },
    {
      title: 'Gouvernance',
      items: [
        {
          id: 'admin',
          label: 'Administration',
          icon: <Shield className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'admin',
          onClick: () => handleNavClick('admin'),
        },
      ],
    },
  ];

  const initials = currentUser.fullName
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const navContent = (
    <div className="flex flex-col h-full bg-[#071124] text-white select-none border-r border-white/10">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 h-[68px] border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('dashboard')}
          className="text-left focus-visible:outline-2 focus-visible:outline-[#2DD4BF] rounded-md cursor-pointer"
        >
          <CorisLogo variant="horizontal" size="sm" showTagline />
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fermer le menu"
          className="lg:hidden min-h-[42px] min-w-[42px] flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation groups */}
      <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {groups.map((group) => (
          <div key={group.title}>
            <div className="px-3 mb-2 text-[11px] font-medium tracking-wider text-slate-400">
              {group.title}
            </div>
            <ul className="space-y-1">
              {group.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={item.onClick}
                    aria-current={item.active ? 'page' : undefined}
                    className={`w-full min-h-[42px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2DD4BF] ${
                      item.active
                        ? 'bg-gradient-to-r from-[#132B56] to-[#0E2042] text-white border border-[#2DD4BF]/40 shadow-xs'
                        : 'text-slate-300 hover:text-white hover:bg-white/6 border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className={item.active ? 'text-[#2DD4BF]' : 'text-slate-400'}>
                        {item.icon}
                      </span>
                      <span className="truncate whitespace-nowrap">{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span className="tabular-nums text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-[#D4AF37] text-[#061022]">
                        {item.count}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Member profile footer */}
      <div className="p-3 border-t border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('profile')}
          className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-[#0D1C38] hover:bg-[#13284F] border border-[#D4AF37]/30 transition-colors text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2DD4BF]"
        >
          <div className="w-9 h-9 rounded-full bg-[#D4AF37] text-[#061022] font-display font-bold text-xs flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-white truncate">{currentUser.fullName}</div>
            <div className="text-xs text-slate-300 truncate">
              {currentUser.country} · {currentUser.role === 'admin' ? 'Admin (Démo)' : 'Membre'}
            </div>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[264px] shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#030814]/75 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[290px] max-w-[85vw] h-full shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
