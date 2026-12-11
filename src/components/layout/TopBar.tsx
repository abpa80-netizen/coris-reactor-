import React, { useState } from 'react';
import {
  Bell,
  MessageSquare,
  Headphones,
  Check,
  CheckCheck,
} from 'lucide-react';
import { CorisLogo } from '../brand/CorisLogo';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { getAvatarToneClasses } from '../../pages/AccountPage';
import type { ModuleId, NotificationItem, UserProfile } from '../../types/coris';

interface TopBarProps {
  activeModule: ModuleId;
  moduleTitle: string;
  currentUser: UserProfile | null;
  unreadMessagesCount: number;
  onNavigate: (module: ModuleId) => void;
  onOpenHelp: () => void;
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  moduleTitle,
  currentUser,
  unreadMessagesCount,
  onNavigate,
  onOpenHelp,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const firstName = currentUser
    ? currentUser.fullName.split(' ')[0] || currentUser.fullName
    : 'Visiteur';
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
    <header className="sticky top-0 z-30 h-[56px] sm:h-[64px] bg-[#071124]/95 backdrop-blur-md border-b border-white/10 px-3 sm:px-6 flex items-center justify-between gap-2">
      {/* Zone 1 Left: Member Avatar & Welcome -> Opens ONLY Mon compte */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={() => onNavigate('account')}
          aria-label="Mon compte"
          title="Mon compte"
          data-testid="topbar-avatar-button"
          className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2DD4BF] rounded-full"
        >
          {currentUser?.avatarUrl ? (
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.fullName}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border-[1.5px] border-[#D4AF37]/80 shrink-0 group-hover:border-[#2DD4BF] transition-colors"
            />
          ) : (
            <div
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-br border-[1.5px] flex items-center justify-center font-display font-bold text-xs shrink-0 group-hover:border-[#2DD4BF] transition-colors ${avatarToneClasses}`}
            >
              {initials}
            </div>
          )}
          <div className="min-w-0 leading-tight">
            <div className="text-[13px] sm:text-sm font-semibold text-white truncate">
              {currentUser ? `Bonjour, ${firstName}` : 'Visiteur CORIS'}
            </div>
            <div className="text-[10.5px] sm:text-[11px] text-slate-300 truncate">
              {currentUser ? 'Bienvenue' : 'Mode non connecté'}{' '}
              <span className="hidden sm:inline text-[#5EEAD4]">· {moduleTitle}</span>
            </div>
          </div>
        </button>

        <div className="hidden xl:flex items-center pl-4 ml-2 border-l border-white/10">
          <CorisLogo variant="compact" size="sm" />
          <span className="ml-3 text-xs text-slate-400 whitespace-nowrap">
            Connecter les membres. Faciliter les échanges. Dynamiser les écosystèmes.
          </span>
        </div>
      </div>

      {/* Zone 1 Right: Installer PWA (discret), Messagerie, Notifications, Assistance */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <PWAInstallButton variant="topbar" />
        <button
          type="button"
          onClick={() => onNavigate('messaging')}
          aria-label="Messagerie"
          title="Messagerie"
          className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#0E2040] border border-[#D4AF37]/45 hover:border-[#2DD4BF] text-[#E6C776] hover:text-[#5EEAD4] flex items-center justify-center transition-colors cursor-pointer"
        >
          <MessageSquare className="w-4 h-4" />
          {unreadMessagesCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#2DD4BF] text-[#061022] text-[9.5px] font-bold tabular-nums flex items-center justify-center">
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
            className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#0E2040] border border-[#D4AF37]/45 hover:border-[#2DD4BF] text-[#E6C776] hover:text-[#5EEAD4] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#D4AF37] text-[#061022] text-[9.5px] font-bold tabular-nums flex items-center justify-center">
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
              <div className="fixed sm:absolute right-3 left-3 sm:left-auto sm:right-0 top-[60px] sm:top-auto sm:mt-2 sm:w-96 bg-[#0B1830] border border-[#D4AF37]/40 rounded-2xl shadow-2xl z-20 overflow-hidden">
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
                  {notifications.length === 0 ? (
                    <div className="p-4 text-xs text-slate-400 text-center">
                      Aucune notification disponible en mode non connecté.
                    </div>
                  ) : (
                    notifications.map((notif) => (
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
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenHelp}
          aria-label="Centre d’aide et assistance"
          title="Centre d’aide et assistance"
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#0E2040] border border-[#2DD4BF]/45 hover:border-[#5EEAD4] text-[#5EEAD4] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <Headphones className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
