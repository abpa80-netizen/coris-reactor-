import React, { useState } from 'react';
import {
  Bell,
  Menu,
  MessageSquare,
  Headphones,
  Check,
  CheckCheck,
} from 'lucide-react';
import { CorisLogo } from '../brand/CorisLogo';
import type { ModuleId, NotificationItem, UserProfile } from '../../types/coris';

interface TopBarProps {
  activeModule: ModuleId;
  moduleTitle: string;
  currentUser: UserProfile;
  unreadMessagesCount: number;
  onOpenMobileMenu: () => void;
  onNavigate: (module: ModuleId) => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  moduleTitle,
  currentUser,
  unreadMessagesCount,
  onOpenMobileMenu,
  onNavigate,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const firstName = currentUser.fullName.split(' ')[0] || currentUser.fullName;
  const initials = currentUser.fullName
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 h-[68px] bg-[#071124]/92 backdrop-blur-md border-b border-white/10 px-3 sm:px-6 flex items-center justify-between gap-3">
      {/* Left: Mobile drawer trigger + Member Avatar & Welcome + Desktop module breadcrumb */}
      <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Ouvrir le menu de navigation"
          className="lg:hidden min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-slate-200 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('profile')}
          className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2DD4BF] rounded-xl"
        >
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#162F5E] to-[#0A1833] border-2 border-[#D4AF37]/75 flex items-center justify-center font-display font-bold text-xs text-white shrink-0 shadow-sm shadow-black/40 group-hover:border-[#2DD4BF] transition-colors">
            {initials}
          </div>
          <div className="min-w-0 leading-tight">
            <div className="text-sm font-semibold text-white truncate">
              Bonjour, {firstName}
            </div>
            <div className="text-[11px] text-slate-300 truncate">
              Bienvenue · <span className="text-[#5EEAD4]">{moduleTitle}</span>
            </div>
          </div>
        </button>

        <div className="hidden xl:flex items-center pl-4 ml-2 border-l border-white/10">
          <CorisLogo variant="compact" size="sm" />
          <span className="ml-3 text-xs text-slate-400 whitespace-nowrap">
            Connecter. Échanger. Développer.
          </span>
        </div>
      </div>

      {/* Right: Circular FinTech quick icons (Messagerie, Notifications, Assistance) */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => onNavigate('messaging')}
          aria-label="Messagerie"
          title="Messagerie"
          className="relative w-10 h-10 rounded-full bg-[#0E2040] border border-[#D4AF37]/45 hover:border-[#2DD4BF] text-[#E6C776] hover:text-[#5EEAD4] flex items-center justify-center transition-colors cursor-pointer"
        >
          <MessageSquare className="w-4 h-4" />
          {unreadMessagesCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#2DD4BF] text-[#061022] text-[10px] font-bold tabular-nums flex items-center justify-center">
              {unreadMessagesCount}
            </span>
          )}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            title="Notifications"
            aria-expanded={notifOpen}
            className="relative w-10 h-10 rounded-full bg-[#0E2040] border border-[#D4AF37]/45 hover:border-[#2DD4BF] text-[#E6C776] hover:text-[#5EEAD4] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#D4AF37] text-[#061022] text-[10px] font-bold tabular-nums flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setNotifOpen(false)}
                aria-hidden="true"
              />
              <div className="fixed sm:absolute right-3 left-3 sm:left-auto sm:right-0 top-[70px] sm:top-auto sm:mt-2 sm:w-96 bg-[#0B1830] border border-[#D4AF37]/40 rounded-2xl shadow-2xl z-20 overflow-hidden">
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 bg-[#081224]">
                  <span className="font-display text-sm font-semibold text-white">
                    Notifications ({unreadCount} non lues)
                  </span>
                  <div className="flex items-center gap-3">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllNotificationsRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#5EEAD4] hover:text-white cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Tout lire</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      Fermer
                    </button>
                  </div>
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-white/10">
                  {notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className={`p-3.5 text-left transition-colors ${
                        notif.read ? 'bg-transparent' : 'bg-[#2DD4BF]/8'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onMarkNotificationRead(notif.id);
                            onNavigate(notif.targetModule);
                            setNotifOpen(false);
                          }}
                          className="text-left flex-1 cursor-pointer"
                        >
                          <div className="text-xs font-semibold text-white">
                            {notif.title}
                          </div>
                          <div className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                            {notif.description}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                            {notif.timestamp}
                          </div>
                        </button>
                        {!notif.read && (
                          <button
                            type="button"
                            onClick={() => onMarkNotificationRead(notif.id)}
                            title="Marquer comme lu"
                            aria-label="Marquer comme lu"
                            className="p-2 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onNavigate('disputes')}
          aria-label="Assistance et litiges"
          title="Assistance et litiges"
          className="w-10 h-10 rounded-full bg-[#0E2040] border border-[#2DD4BF]/45 hover:border-[#5EEAD4] text-[#5EEAD4] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <Headphones className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
