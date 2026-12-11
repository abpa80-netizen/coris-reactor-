import React from 'react';
import {
  LayoutDashboard,
  Store,
  PlusCircle,
  FileText,
  ArrowLeftRight,
  MessageSquare,
  Users,
  Heart,
  MoreHorizontal,
} from 'lucide-react';
import { CorisLogo } from '../brand/CorisLogo';
import { getAvatarToneClasses } from '../../pages/AccountPage';
import type { ModuleId, UserProfile } from '../../types/coris';

interface SidebarProps {
  activeModule: ModuleId;
  favoritesMode: boolean;
  favoritesCount: number;
  onSelectModule: (module: ModuleId) => void;
  onSelectFavorites: () => void;
  currentUser: UserProfile | null;
  unreadMessagesCount: number;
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
}) => {
  const groups: { title: string; items: NavItem[] }[] = [
    {
      title: 'Espace principal',
      items: [
        {
          id: 'dashboard',
          label: 'Accueil',
          icon: <LayoutDashboard className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'dashboard',
          onClick: () => onSelectModule('dashboard'),
        },
        {
          id: 'marketplace',
          label: 'Offres d’échange',
          icon: <Store className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'marketplace' && !favoritesMode,
          onClick: () => onSelectModule('marketplace'),
        },
        {
          id: 'publish',
          label: 'Publier une offre',
          icon: <PlusCircle className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'publish',
          onClick: () => onSelectModule('publish'),
        },
        {
          id: 'my-offers',
          label: 'Mes offres',
          icon: <FileText className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'my-offers',
          onClick: () => onSelectModule('my-offers'),
        },
      ],
    },
    {
      title: 'Échanges entre membres',
      items: [
        {
          id: 'favorites',
          label: 'Offres favorites',
          icon: <Heart className="w-4 h-4" aria-hidden="true" />,
          count: favoritesCount > 0 ? favoritesCount : undefined,
          active: activeModule === 'marketplace' && favoritesMode,
          onClick: onSelectFavorites,
        },
        {
          id: 'transactions',
          label: 'Mes échanges',
          icon: <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'transactions',
          onClick: () => onSelectModule('transactions'),
        },
        {
          id: 'messaging',
          label: 'Messagerie',
          icon: <MessageSquare className="w-4 h-4" aria-hidden="true" />,
          count: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
          active: activeModule === 'messaging',
          onClick: () => onSelectModule('messaging'),
        },
      ],
    },
    {
      title: 'Services et menu',
      items: [
        {
          id: 'intermediaries',
          label: 'Réseau de coordination',
          icon: <Users className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'intermediaries',
          onClick: () => onSelectModule('intermediaries'),
        },
        {
          id: 'menu',
          label: 'Menu principal',
          icon: <MoreHorizontal className="w-4 h-4" aria-hidden="true" />,
          active: activeModule === 'menu',
          onClick: () => onSelectModule('menu'),
        },
      ],
    },
  ];

  const initials = currentUser
    ? currentUser.fullName
        .split(' ')
        .map((n) => n[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'CR';
  const avatarToneClasses = getAvatarToneClasses(currentUser?.avatarTone);

  return (
    <aside className="hidden lg:block w-[264px] shrink-0 h-screen sticky top-0">
      <div className="flex flex-col h-full bg-[#071124] text-white select-none border-r border-white/10">
        {/* Brand header */}
        <div className="flex items-center justify-between px-4 h-[68px] border-b border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => onSelectModule('dashboard')}
            className="text-left focus-visible:outline-2 focus-visible:outline-[#2DD4BF] rounded-md cursor-pointer"
          >
            <CorisLogo variant="horizontal" size="sm" showTagline />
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

        {/* Member profile footer -> Mon compte */}
        <div className="p-3 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => onSelectModule('account')}
            className={`w-full flex items-center gap-3 p-2.5 rounded-xl border transition-colors text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2DD4BF] ${
              activeModule === 'account'
                ? 'bg-[#13284F] border-[#2DD4BF]/70'
                : 'bg-[#0D1C38] hover:bg-[#13284F] border-[#D4AF37]/30'
            }`}
          >
            {currentUser?.avatarUrl ? (
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.fullName}
                className="w-9 h-9 rounded-full object-cover border border-[#D4AF37]/70 shrink-0"
              />
            ) : (
              <div
                className={`w-9 h-9 rounded-full bg-gradient-to-br border font-display font-bold text-xs flex items-center justify-center shrink-0 ${avatarToneClasses}`}
              >
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-white truncate">
                {currentUser ? currentUser.fullName : 'Mode visiteur'}
              </div>
              <div className="text-xs text-slate-300 truncate">
                {currentUser
                  ? `Mon compte · ${currentUser.country}`
                  : 'Visiteur · Non connecté'}
              </div>
            </div>
          </button>
        </div>
      </div>
    </aside>
  );
};
