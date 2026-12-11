import React, { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Globe,
  Heart,
  HelpCircle,
  Info,
  Layers,
  MessageSquare,
  Repeat,
  Shield,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { CorisLogo } from '../components/brand/CorisLogo';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';
import { PushNotificationSettings } from '../components/pwa/PushNotificationSettings';
import type { UsePushNotificationsResult } from '../hooks/usePushNotifications';
import type {
  LanguageCode,
  ModuleId,
  NotificationItem,
  TransactionMode,
} from '../types/coris';

export type MenuSubView =
  | 'index'
  | 'notifications'
  | 'help'
  | 'rules'
  | 'terms'
  | 'privacy'
  | 'about'
  | 'app-preferences'
  | 'language';

export interface AppPreferences {
  defaultMarketMode: 'all' | TransactionMode;
  showCoordinationReminders: boolean;
  compactOfferCards: boolean;
}

interface MenuPageProps {
  myOffersCount: number;
  activeExchangesCount: number;
  favoritesCount: number;
  unreadMessagesCount: number;
  notifications: NotificationItem[];
  preferredLanguage: LanguageCode;
  appPreferences: AppPreferences;
  requestedSubView?: MenuSubView | null;
  resetSignal?: number;
  onClearRequestedSubView?: () => void;
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onUpdateLanguage: (language: LanguageCode) => void;
  onUpdateAppPreferences: (patch: Partial<AppPreferences>) => void;
  onNavigate: (module: ModuleId) => void;
  onOpenFavorites: () => void;
  pushState?: UsePushNotificationsResult;
  isAuthenticated?: boolean;
}

interface MenuRowConfig {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  badge?: number;
  onClick: () => void;
}

const inputCls =
  'w-full h-11 sm:h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]';

export const MenuPage: React.FC<MenuPageProps> = ({
  myOffersCount,
  activeExchangesCount,
  favoritesCount,
  unreadMessagesCount,
  notifications,
  preferredLanguage,
  appPreferences,
  requestedSubView,
  resetSignal,
  onClearRequestedSubView,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onUpdateLanguage,
  onUpdateAppPreferences,
  onNavigate,
  onOpenFavorites,
  pushState,
  isAuthenticated = false,
}) => {
  const [subView, setSubView] = useState<MenuSubView>('index');
  const [savedToast, setSavedToast] = useState(false);

  const [defaultMarketMode, setDefaultMarketMode] = useState<'all' | TransactionMode>(
    appPreferences.defaultMarketMode
  );
  const [showCoordinationReminders, setShowCoordinationReminders] = useState(
    appPreferences.showCoordinationReminders
  );
  const [compactOfferCards, setCompactOfferCards] = useState(
    appPreferences.compactOfferCards
  );
  const [languageDraft, setLanguageDraft] = useState<LanguageCode>(preferredLanguage);

  const prevResetSignalRef = React.useRef(resetSignal);

  useEffect(() => {
    if (requestedSubView) {
      setSubView(requestedSubView);
      onClearRequestedSubView?.();
    }
  }, [requestedSubView, onClearRequestedSubView]);

  useEffect(() => {
    if (resetSignal !== prevResetSignalRef.current) {
      prevResetSignalRef.current = resetSignal;
      if (resetSignal && resetSignal > 0) {
        setSubView('index');
        setSavedToast(false);
      }
    }
  }, [resetSignal]);

  const unreadNotifsCount = notifications.filter((n) => !n.read).length;

  const triggerSavedToast = () => {
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  const openSubView = (target: MenuSubView) => {
    setSavedToast(false);
    setSubView(target);
  };

  const activityItems: MenuRowConfig[] = [
    {
      id: 'my-offers',
      label: 'Mes offres et annonces',
      description: 'Publier, modifier, suspendre ou retirer vos offres d’échange',
      icon: <Layers className="w-4 h-4 text-[#2DD4BF]" aria-hidden="true" />,
      badge: myOffersCount > 0 ? myOffersCount : undefined,
      onClick: () => onNavigate('my-offers'),
    },
    {
      id: 'transactions',
      label: 'Mes échanges et leur suivi de coordination',
      description: 'Suivi des étapes convenues entre participants et confirmations déclaratives',
      icon: <Repeat className="w-4 h-4 text-[#E6C776]" aria-hidden="true" />,
      badge: activeExchangesCount > 0 ? activeExchangesCount : undefined,
      onClick: () => onNavigate('transactions'),
    },
    {
      id: 'favorites',
      label: 'Mes favoris',
      description: 'Annonces enregistrées pour un accès rapide sur le Marché P2P',
      icon: <Heart className="w-4 h-4 text-[#F2D785]" aria-hidden="true" />,
      badge: favoritesCount > 0 ? favoritesCount : undefined,
      onClick: onOpenFavorites,
    },
  ];

  const communicationItems: MenuRowConfig[] = [
    {
      id: 'notifications',
      label: 'Notifications',
      description:
        unreadNotifsCount > 0
          ? `${unreadNotifsCount} notification${unreadNotifsCount > 1 ? 's' : ''} non lue${unreadNotifsCount > 1 ? 's' : ''}`
          : 'Toutes vos notifications sont lues',
      icon: <Bell className="w-4 h-4 text-[#F2D785]" aria-hidden="true" />,
      badge: unreadNotifsCount > 0 ? unreadNotifsCount : undefined,
      onClick: () => openSubView('notifications'),
    },
    {
      id: 'messaging',
      label: 'Messages et conversations',
      description: 'Messagerie interne et contacts directs avec les membres',
      icon: <MessageSquare className="w-4 h-4 text-[#2DD4BF]" aria-hidden="true" />,
      badge: unreadMessagesCount > 0 ? unreadMessagesCount : undefined,
      onClick: () => onNavigate('messaging'),
    },
  ];

  const servicesItems: MenuRowConfig[] = [
    {
      id: 'intermediaries',
      label: 'Intermédiaires (séquestre facultatif)',
      description: 'Annuaire des représentants locaux et intermédiaires légalement habilités',
      icon: <Users className="w-4 h-4 text-[#5EEAD4]" aria-hidden="true" />,
      onClick: () => onNavigate('intermediaries'),
    },
    {
      id: 'help',
      label: 'Centre d’aide et assistance',
      description: 'Guide d’utilisation de la plateforme et contact de l’équipe CORIS REACTOR',
      icon: <HelpCircle className="w-4 h-4 text-[#2DD4BF]" aria-hidden="true" />,
      onClick: () => openSubView('help'),
    },
    {
      id: 'rules',
      label: 'Règles et fonctionnement de CORIS REACTOR',
      description: 'Mise en relation autour des crédits internes et service de séquestre facultatif',
      icon: <BookOpen className="w-4 h-4 text-[#E6C776]" aria-hidden="true" />,
      onClick: () => openSubView('rules'),
    },
    {
      id: 'terms',
      label: 'Conditions d’utilisation',
      description: 'Cadre de publication des annonces et responsabilité des membres',
      icon: <FileText className="w-4 h-4 text-slate-200" aria-hidden="true" />,
      onClick: () => openSubView('terms'),
    },
    {
      id: 'privacy',
      label: 'Politique de confidentialité',
      description: 'Protection de vos données et maîtrise de vos échanges',
      icon: <Shield className="w-4 h-4 text-[#5EEAD4]" aria-hidden="true" />,
      onClick: () => openSubView('privacy'),
    },
    {
      id: 'about',
      label: 'À propos de CORIS REACTOR',
      description: '« Connecter les membres. Faciliter les échanges. Dynamiser les écosystèmes. »',
      icon: <Info className="w-4 h-4 text-[#F2D785]" aria-hidden="true" />,
      onClick: () => openSubView('about'),
    },
  ];

  const settingsItems: MenuRowConfig[] = [
    {
      id: 'app-preferences',
      label: 'Préférences générales',
      description:
        appPreferences.defaultMarketMode === 'all'
          ? 'Marché par défaut : Tous les modes'
          : appPreferences.defaultMarketMode === 'p2p_direct'
            ? 'Marché par défaut : P2P direct'
            : 'Marché par défaut : Séquestre facultatif',
      icon: <SlidersHorizontal className="w-4 h-4 text-[#2DD4BF]" aria-hidden="true" />,
      onClick: () => openSubView('app-preferences'),
    },
    {
      id: 'language',
      label: 'Langue',
      description: preferredLanguage === 'fr' ? 'Français (actif)' : 'English',
      icon: <Globe className="w-4 h-4 text-[#E6C776]" aria-hidden="true" />,
      onClick: () => openSubView('language'),
    },
  ];

  const renderSection = (title: string, items: MenuRowConfig[]) => (
    <Card title={title} noPadding>
      <div className="divide-y divide-white/10">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-white/5 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#060E1F] border border-white/12 flex items-center justify-center shrink-0">
                {item.icon}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">
                  {item.label}
                </div>
                <div className="text-xs text-slate-300 truncate mt-0.5">
                  {item.description}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {item.badge !== undefined && (
                <span className="min-w-[22px] h-[22px] px-1.5 rounded-md bg-[#D4AF37] text-[#061022] text-xs font-bold tabular-nums flex items-center justify-center">
                  {item.badge}
                </span>
              )}
              <ChevronRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
            </div>
          </button>
        ))}
      </div>
    </Card>
  );

  const subViewTitles: Record<Exclude<MenuSubView, 'index'>, string> = {
    notifications: 'Notifications',
    help: 'Centre d’aide et assistance',
    rules: 'Règles et fonctionnement de CORIS REACTOR',
    terms: 'Conditions d’utilisation',
    privacy: 'Politique de confidentialité',
    about: 'À propos de CORIS REACTOR',
    'app-preferences': 'Préférences générales',
    language: 'Langue de l’application',
  };

  if (subView !== 'index') {
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setSavedToast(false);
              setSubView('index');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0B1830] border border-white/15 hover:border-[#2DD4BF]/50 text-xs font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Retour au Menu</span>
          </button>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
            {subViewTitles[subView]}
          </h1>
        </div>

        {savedToast && (
          <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
            <span>Préférences de l’application enregistrées.</span>
          </div>
        )}

        {subView === 'notifications' && (
          <div className="space-y-4">
            {pushState && (
              <PushNotificationSettings
                pushState={pushState}
                isAuthenticated={isAuthenticated}
                variant="compact"
              />
            )}
            <Card
              title={`Notifications (${unreadNotifsCount} non lue${unreadNotifsCount > 1 ? 's' : ''})`}
            action={
              unreadNotifsCount > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<CheckCheck className="w-3.5 h-3.5" />}
                  onClick={onMarkAllNotificationsRead}
                >
                  Tout marquer comme lu
                </Button>
              ) : undefined
            }
            noPadding
          >
            <div className="divide-y divide-white/10">
              {notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`p-4 flex items-start justify-between gap-3 ${
                    notif.read ? 'bg-transparent' : 'bg-[#2DD4BF]/8'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onMarkNotificationRead(notif.id);
                      if (
                        notif.targetModule === 'messaging' ||
                        notif.targetModule === 'marketplace' ||
                        notif.targetModule === 'my-offers' ||
                        notif.targetModule === 'transactions'
                      ) {
                        onNavigate(notif.targetModule);
                      }
                    }}
                    className="text-left flex-1 cursor-pointer"
                  >
                    <div className="text-sm font-semibold text-white">
                      {notif.title}
                    </div>
                    <div className="text-xs text-slate-300 mt-1 leading-relaxed">
                      {notif.description}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
                      {notif.timestamp}
                    </div>
                  </button>
                  {!notif.read && (
                    <button
                      type="button"
                      onClick={() => onMarkNotificationRead(notif.id)}
                      aria-label="Marquer comme lu"
                      className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </Card>
          </div>
        )}

        {subView === 'help' && (
          <Card title="Centre d’aide et assistance">
            <div className="space-y-4 text-sm text-slate-200 leading-relaxed">
              <div className="p-3.5 rounded-xl bg-[#060E1F] border border-white/10 space-y-1.5">
                <div className="font-semibold text-[#5EEAD4]">
                  1. Comment publier et organiser un échange P2P ?
                </div>
                <p className="text-xs text-slate-300">
                  Depuis l’onglet « Publier », indiquez les crédits internes que vous souhaitez échanger et les possibilités recherchées en contrepartie. Les membres intéressés peuvent vous contacter afin de convenir des modalités de l’échange.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#060E1F] border border-white/10 space-y-1.5">
                <div className="font-semibold text-[#F2D785]">
                  2. Comment fonctionne le séquestre facultatif ?
                </div>
                <p className="text-xs text-slate-300">
                  Le séquestre reste strictement facultatif : il nécessite l’accord explicite des deux membres et l’intervention d’un intermédiaire légalement habilité dans le pays concerné.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#060E1F] border border-white/10 space-y-1.5">
                <div className="font-semibold text-white">
                  Contacter le support CORIS REACTOR
                </div>
                <p className="text-xs text-slate-300">
                  Pour toute question technique sur l’utilisation de la plateforme :{' '}
                  <strong className="text-[#5EEAD4]">support@coris-reactor.org</strong>. CORIS REACTOR facilite la mise en relation P2P mais n’intervient pas dans le règlement financier des échanges effectués hors plateforme.
                </p>
              </div>
            </div>
          </Card>
        )}

        {subView === 'rules' && (
          <Card title="Règles et fonctionnement de CORIS REACTOR">
            <ul className="space-y-3 text-sm text-slate-200 leading-relaxed">
              <li className="p-3.5 rounded-xl bg-[#060E1F] border border-[#2DD4BF]/30">
                <strong className="text-[#5EEAD4] block mb-1">
                  Plateforme de mise en relation uniquement
                </strong>
                <span className="text-xs text-slate-300">
                  CORIS REACTOR est une solution de mise en relation conçue pour faciliter les échanges de crédits internes entre les membres des écosystèmes de start-up.
                </span>
              </li>
              <li className="p-3.5 rounded-xl bg-[#060E1F] border border-white/10">
                <strong className="text-white block mb-1">
                  Aucune détention ni transfert de fonds
                </strong>
                <span className="text-xs text-slate-300">
                  CORIS REACTOR ne reçoit, ne conserve et ne transfère aucun fonds. Les membres réalisent leurs échanges directement entre eux, en dehors de la plateforme.
                </span>
              </li>
              <li className="p-3.5 rounded-xl bg-[#060E1F] border border-[#D4AF37]/30">
                <strong className="text-[#F2D785] block mb-1">
                  Séquestre facultatif encadré
                </strong>
                <span className="text-xs text-slate-300">
                  Le séquestre reste facultatif et exige toujours l’accord explicite des parties concernées ainsi que l’intervention d’un intermédiaire légalement habilité.
                </span>
              </li>
              <li className="p-3.5 rounded-xl bg-[#060E1F] border border-white/10">
                <strong className="text-white block mb-1">
                  Responsabilité directe des membres
                </strong>
                <span className="text-xs text-slate-300">
                  Chaque membre vérifie les conditions convenues avec son interlocuteur avant tout transfert externe. CORIS REACTOR n’agit pas comme garant financier des opérations réalisées hors plateforme.
                </span>
              </li>
            </ul>
          </Card>
        )}

        {subView === 'terms' && (
          <Card title="Conditions d’utilisation">
            <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <p>
                CORIS REACTOR permet aux membres de présenter leurs disponibilités et leurs besoins d’échange autour des crédits internes de start-up, notamment les unités Reactor et MLC.
              </p>
              <p>
                Chaque membre s’engage à communiquer des informations exactes sur les quantités disponibles, les possibilités recherchées, les réseaux et les canaux de règlement proposés.
              </p>
              <p>
                Les échanges étant exécutés directement entre membres hors plateforme, chaque utilisateur demeure responsable du respect de la réglementation applicable dans son pays de résidence.
              </p>
            </div>
          </Card>
        )}

        {subView === 'privacy' && (
          <Card title="Politique de confidentialité">
            <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <p>
                CORIS REACTOR collecte uniquement les informations nécessaires à l’affichage de votre profil de mise en relation et à la gestion de vos annonces P2P.
              </p>
              <p>
                Vous contrôlez à tout moment depuis votre espace « Mon compte » la visibilité de vos coordonnées personnelles sur vos annonces et échanges.
              </p>
              <p>
                Les informations de votre compte et vos offres sont enregistrées dans les services associés à la plateforme, selon les fonctionnalités disponibles.
              </p>
            </div>
          </Card>
        )}

        {subView === 'about' && (
          <Card title="À propos de CORIS REACTOR">
            <div className="space-y-4">
              <CorisLogo variant="horizontal" size="md" showTagline />
              <p className="text-sm text-slate-200 leading-relaxed">
                CORIS REACTOR est la plateforme dédiée à la mise en relation des membres des écosystèmes de start-up pour faciliter les échanges de crédits internes, notamment autour des unités Reactor et MLC.
              </p>
              <div className="p-3.5 rounded-xl bg-[#060E1F] border border-white/10 text-xs text-slate-300">
                Signature officielle : <strong className="text-[#F2D785]">Connecter les membres. Faciliter les échanges. Dynamiser les écosystèmes.</strong>
              </div>
            </div>
          </Card>
        )}

        {subView === 'app-preferences' && (
          <Card title="Préférences générales de l’application">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateAppPreferences({
                  defaultMarketMode,
                  showCoordinationReminders,
                  compactOfferCards,
                });
                triggerSavedToast();
              }}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="app-default-market-mode"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Filtre d’ouverture par défaut du Marché P2P
                </label>
                <select
                  id="app-default-market-mode"
                  value={defaultMarketMode}
                  onChange={(e) =>
                    setDefaultMarketMode(e.target.value as 'all' | TransactionMode)
                  }
                  className={inputCls}
                >
                  <option value="all">Tous les modes</option>
                  <option value="p2p_direct">P2P direct</option>
                  <option value="escrow_optional">Séquestre facultatif</option>
                </select>
              </div>

              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#060E1F] border border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showCoordinationReminders}
                  onChange={(e) => setShowCoordinationReminders(e.target.checked)}
                  className="mt-0.5 accent-[#2DD4BF]"
                />
                <div>
                  <div className="text-xs font-semibold text-white">
                    Afficher les rappels de coordination P2P
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Rappelle que les transferts sont réalisés directement hors plateforme.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#060E1F] border border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={compactOfferCards}
                  onChange={(e) => setCompactOfferCards(e.target.checked)}
                  className="mt-0.5 accent-[#2DD4BF]"
                />
                <div>
                  <div className="text-xs font-semibold text-white">
                    Affichage compact des annonces du marché
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Conserve l’affichage horizontal optimisé pour mobile.
                  </div>
                </div>
              </label>

              <div className="pt-1 flex justify-end">
                <Button type="submit" variant="primary">
                  Enregistrer les préférences
                </Button>
              </div>
            </form>
          </Card>
        )}

        {subView === 'language' && (
          <Card title="Langue de l’application">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateLanguage(languageDraft);
                triggerSavedToast();
              }}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="app-language-select"
                  className="flex items-center gap-2 text-xs font-medium text-slate-300 mb-1.5"
                >
                  <Globe className="w-3.5 h-3.5 text-[#2DD4BF]" />
                  <span>Langue de l’interface</span>
                </label>
                <select
                  id="app-language-select"
                  value={languageDraft}
                  onChange={(e) => setLanguageDraft(e.target.value as LanguageCode)}
                  className={inputCls}
                >
                  <option value="fr">Français (Langue initiale active)</option>
                  <option value="en" disabled>
                    English (Prévu ultérieurement)
                  </option>
                </select>
              </div>

              <div className="pt-1 flex justify-end">
                <Button type="submit" variant="primary">
                  Appliquer la langue
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="menu-principal-page">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Menu principal</h1>
        <p className="text-sm text-slate-300 mt-1">
          Activités P2P, communication, services d’information et paramètres de l’application.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-5">
          {renderSection('Mes activités', activityItems)}
          {renderSection('Communication', communicationItems)}
        </div>
        <div className="space-y-5">
          {renderSection('Services et informations', servicesItems)}
          {renderSection('Paramètres de l’application', settingsItems)}
        </div>
      </div>

      <PWAInstallButton variant="menu" />
    </div>
  );
};
