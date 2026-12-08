import { useMemo, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { MobileNav } from './components/layout/MobileNav';
import { DemoBanner } from './components/ui/DemoBanner';
import { DashboardPage } from './pages/DashboardPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { PublishOfferPage } from './pages/PublishOfferPage';
import { MyOffersPage } from './pages/MyOffersPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { MessagingPage } from './pages/MessagingPage';
import { AccountPage } from './pages/AccountPage';
import { MenuPage, type AppPreferences, type MenuSubView } from './pages/MenuPage';
import { IntermediariesPage } from './pages/IntermediariesPage';
import { CorisBotWidget } from './components/bot/CorisBotWidget';
import {
  DEMO_AUDIT_LOGS,
  DEMO_CONVERSATIONS,
  DEMO_CURRENT_USER,
  DEMO_DISPUTES,
  DEMO_INTERMEDIARIES,
  DEMO_MEMBERS,
  DEMO_NOTIFICATIONS,
  DEMO_OFFERS,
  DEMO_PLATFORM_SETTINGS,
  DEMO_TRANSACTIONS,
  formatNumber,
} from './data/demoData';
import { useTranslation } from './i18n/useTranslation';
import type {
  AuditLogEntry,
  Conversation,
  Dispute,
  Intermediary,
  ModuleId,
  NotificationItem,
  Offer,
  PlatformSettings,
  Transaction,
  TransactionMode,
  TransferProof,
  UserProfile,
  WantedOption,
} from './types/coris';

export default function App() {
  const { t } = useTranslation();
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [logoutBannerVisible, setLogoutBannerVisible] = useState(false);

  // Isolated demonstration state
  const [currentUser, setCurrentUser] = useState<UserProfile>(DEMO_CURRENT_USER);
  const [members, setMembers] = useState<UserProfile[]>(DEMO_MEMBERS);
  const [offers, setOffers] = useState<Offer[]>(DEMO_OFFERS);
  const [transactions, setTransactions] = useState<Transaction[]>(DEMO_TRANSACTIONS);
  const [intermediaries, setIntermediaries] = useState<Intermediary[]>(DEMO_INTERMEDIARIES);
  const [conversations, setConversations] = useState<Conversation[]>(DEMO_CONVERSATIONS);
  const [disputes, setDisputes] = useState<Dispute[]>(DEMO_DISPUTES);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(DEMO_AUDIT_LOGS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEMO_NOTIFICATIONS);
  const [settings, setSettings] = useState<PlatformSettings>(DEMO_PLATFORM_SETTINGS);

  // Favorites & cross-module navigation context
  const [favoriteOfferIds, setFavoriteOfferIds] = useState<string[]>(['off-01', 'off-02']);
  const [favoritesMode, setFavoritesMode] = useState(false);
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [preselectedMode, setPreselectedMode] = useState<TransactionMode | null>(null);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string>(
    DEMO_CONVERSATIONS[0].id
  );
  const [menuRequestedSubView, setMenuRequestedSubView] = useState<MenuSubView | null>(null);
  const [menuResetSignal, setMenuResetSignal] = useState(0);
  const [appPreferences, setAppPreferences] = useState<AppPreferences>({
    defaultMarketMode: 'all',
    showCoordinationReminders: true,
    compactOfferCards: true,
  });

  const unreadMessagesCount = useMemo(
    () => conversations.reduce((sum, c) => sum + c.unreadCount, 0),
    [conversations]
  );

  const activeExchangesCount = useMemo(
    () => transactions.filter((tx) => tx.status !== 'completed' && tx.status !== 'cancelled').length,
    [transactions]
  );

  const moduleTitle =
    activeModule === 'marketplace' && favoritesMode
      ? 'Favoris'
      : t.nav.items[activeModule];

  const myOffersCount = useMemo(
    () => offers.filter((o) => o.authorId === currentUser.id).length,
    [offers, currentUser.id]
  );

  const handleNavigateModule = (module: ModuleId) => {
    setFavoritesMode(false);
    setLogoutBannerVisible(false);
    if (module === 'menu') {
      setMenuRequestedSubView(null);
      setMenuResetSignal((prev) => prev + 1);
    }
    if (module === 'marketplace' && appPreferences.defaultMarketMode !== 'all') {
      setPreselectedMode(appPreferences.defaultMarketMode);
    }
    setActiveModule(module);
  };

  const handleOpenHelpInMenu = () => {
    setFavoritesMode(false);
    setLogoutBannerVisible(false);
    setMenuRequestedSubView('help');
    setActiveModule('menu');
  };

  const handleOpenFavorites = () => {
    setFavoritesMode(true);
    setLogoutBannerVisible(false);
    setActiveModule('marketplace');
  };

  const handleLogoutDemo = () => {
    setCurrentUser(DEMO_CURRENT_USER);
    setMembers(DEMO_MEMBERS);
    setOffers(DEMO_OFFERS);
    setTransactions(DEMO_TRANSACTIONS);
    setIntermediaries(DEMO_INTERMEDIARIES);
    setConversations(DEMO_CONVERSATIONS);
    setDisputes(DEMO_DISPUTES);
    setAuditLogs(DEMO_AUDIT_LOGS);
    setNotifications(DEMO_NOTIFICATIONS);
    setSettings(DEMO_PLATFORM_SETTINGS);
    setFavoriteOfferIds(['off-01', 'off-02']);
    setFavoritesMode(false);
    setSelectedOfferId(null);
    setPreselectedMode(null);
    setSelectedTxId(null);
    setActiveModule('dashboard');
    setLogoutBannerVisible(true);
  };

  const handleExploreWithMode = (mode: TransactionMode) => {
    setFavoritesMode(false);
    setPreselectedMode(mode);
    setActiveModule('marketplace');
  };

  const handleViewOfferFromBot = (offerId: string) => {
    setFavoritesMode(false);
    setPreselectedMode(null);
    setSelectedOfferId(offerId);
    setActiveModule('marketplace');
  };

  const handleToggleFavorite = (offerId: string) => {
    setFavoriteOfferIds((prev) =>
      prev.includes(offerId) ? prev.filter((id) => id !== offerId) : [...prev, offerId]
    );
  };

  const handleMarkNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const handleMarkAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleContactAuthor = (offer: Offer, selectedOption?: WantedOption) => {
    const chosenOption = selectedOption || offer.wantedOptions[0];
    const optionIndex = chosenOption
      ? offer.wantedOptions.findIndex((o) => o.id === chosenOption.id) + 1
      : 1;
    const optionSummary = chosenOption
      ? `Option ${optionIndex > 0 ? optionIndex : 1} : ${formatNumber(chosenOption.amount)} ${chosenOption.displayLabel}`
      : 'Option à préciser';
    const offerRef = offer.id.toUpperCase();
    const introText = `Bonjour ${offer.authorName}, concernant votre annonce ${offerRef} (${formatNumber(offer.available.amount)} ${offer.available.displayLabel} disponibles · ${offer.country}), je suis intéressé(e) par : ${optionSummary}.`;

    const existing = conversations.find((c) => c.peerName === offer.authorName);
    if (existing) {
      setActiveConversationId(existing.id);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === existing.id
            ? {
                ...c,
                unreadCount: 0,
                relatedReference: `${offerRef} · ${optionSummary}`,
                lastMessageAt: 'À l’instant',
                messages: [
                  ...c.messages,
                  {
                    id: `msg-${Date.now()}`,
                    senderName: currentUser.fullName,
                    isCurrentUser: true,
                    content: introText,
                    sentAt: 'À l’instant',
                  },
                ],
              }
            : c
        )
      );
    } else {
      const newConv: Conversation = {
        id: `conv-${Date.now()}`,
        peerName: offer.authorName,
        peerCountry: offer.country,
        peerVerified: offer.authorVerified,
        relatedReference: `${offerRef} · ${optionSummary}`,
        unreadCount: 0,
        lastMessageAt: 'À l’instant',
        messages: [
          {
            id: `msg-${Date.now()}`,
            senderName: currentUser.fullName,
            isCurrentUser: true,
            content: introText,
            sentAt: 'À l’instant',
          },
        ],
        isDemo: true,
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveConversationId(newConv.id);
    }
    setFavoritesMode(false);
    setActiveModule('messaging');
  };

  const handleCreateOffer = (newOffer: Offer) => {
    setOffers((prev) => [newOffer, ...prev]);
  };

  const handleToggleOfferStatus = (offerId: string) => {
    setOffers((prev) =>
      prev.map((o) =>
        o.id === offerId
          ? { ...o, status: o.status === 'active' ? 'paused' : 'active' }
          : o
      )
    );
  };

  const handleUpdateOffer = (offerId: string, patch: Partial<Offer>) => {
    setOffers((prev) => prev.map((o) => (o.id === offerId ? { ...o, ...patch } : o)));
  };

  const handleDeleteOffer = (offerId: string) => {
    setOffers((prev) => prev.filter((o) => o.id !== offerId));
  };

  const handleAddProof = (txId: string, proof: TransferProof) => {
    setTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== txId) return tx;
        const updatedSteps = tx.steps.map((step, idx) =>
          idx === tx.steps.length - 2 ? { ...step, completed: true, timestamp: 'À l’instant' } : step
        );
        return {
          ...tx,
          status: 'proof_declared',
          proofs: [...tx.proofs, proof],
          steps: updatedSteps,
          updatedAt: 'À l’instant',
        };
      })
    );
  };

  const handleConfirmReceipt = (txId: string) => {
    setTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== txId) return tx;
        return {
          ...tx,
          status: 'completed',
          steps: tx.steps.map((s) => ({
            ...s,
            completed: true,
            timestamp: s.timestamp || 'À l’instant',
          })),
          updatedAt: 'À l’instant',
        };
      })
    );
  };

  const handleGrantEscrowConsent = (txId: string) => {
    setTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== txId) return tx;
        return {
          ...tx,
          sellerEscrowAccepted: true,
          status: tx.status === 'awaiting_seller_escrow_consent' ? 'awaiting_payment' : tx.status,
          updatedAt: 'À l’instant',
        };
      })
    );
  };

  const handleSelectConversation = (convId: string) => {
    setActiveConversationId(convId);
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
    );
  };

  const handleSendMessage = (convId: string, content: string) => {
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== convId) return c;
        return {
          ...c,
          lastMessageAt: 'À l’instant',
          messages: [
            ...c.messages,
            {
              id: `msg-${Date.now()}`,
              senderName: currentUser.fullName,
              isCurrentUser: true,
              content,
              sentAt: 'À l’instant',
            },
          ],
        };
      })
    );
  };

  const handleUpdateProfile = (patch: Partial<UserProfile>) => {
    setCurrentUser((prev) => ({ ...prev, ...patch }));
    setMembers((prev) =>
      prev.map((m) => (m.id === currentUser.id ? { ...m, ...patch } : m))
    );
  };

  const handleCreateDispute = (newDispute: Dispute) => {
    setDisputes((prev) => [newDispute, ...prev]);
    setTransactions((prev) =>
      prev.map((tx) =>
        tx.reference === newDispute.transactionReference
          ? { ...tx, status: 'disputed', updatedAt: 'À l’instant' }
          : tx
      )
    );
  };

  const handleVerifyMember = (memberId: string) => {
    setMembers((prev) =>
      prev.map((m) =>
        m.id === memberId
          ? { ...m, verificationStatus: 'verified', kycLevel: 'Niveau 2 — Complet' }
          : m
      )
    );
    setAuditLogs((prev) => [
      {
        id: `aud-${Date.now()}`,
        actor: `${currentUser.fullName} (Admin démo)`,
        action: 'Validation profil KYC',
        target: members.find((m) => m.id === memberId)?.fullName || memberId,
        category: 'Membre',
        timestamp: 'À l’instant',
        detail: 'Action de démonstration locale.',
        isDemo: true,
      },
      ...prev,
    ]);
  };

  const handleToggleCustodyAuth = (intermediaryId: string) => {
    setIntermediaries((prev) =>
      prev.map((item) =>
        item.id === intermediaryId
          ? { ...item, legalCustodyAuthorized: !item.legalCustodyAuthorized }
          : item
      )
    );
  };

  return (
    <div className="min-h-screen flex coris-ambient-bg text-white">
      <Sidebar
        activeModule={activeModule}
        favoritesMode={favoritesMode}
        favoritesCount={favoriteOfferIds.length}
        onSelectModule={handleNavigateModule}
        onSelectFavorites={handleOpenFavorites}
        currentUser={currentUser}
        unreadMessagesCount={unreadMessagesCount}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeModule={activeModule}
          moduleTitle={moduleTitle}
          currentUser={currentUser}
          unreadMessagesCount={unreadMessagesCount}
          onNavigate={handleNavigateModule}
          onOpenHelp={handleOpenHelpInMenu}
          notifications={notifications}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        />

        <main
          className={`flex-1 max-w-[1320px] w-full mx-auto ${
            activeModule === 'dashboard'
              ? 'px-3 sm:px-6 lg:px-8 py-2.5 sm:py-5 pb-[76px] lg:pb-10'
              : 'px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-10 space-y-5'
          }`}
        >
          {activeModule !== 'dashboard' && <DemoBanner compact />}

          {logoutBannerVisible && (
            <div className="mb-3 p-3 rounded-xl bg-[#0B1830] border border-[#2DD4BF]/40 text-xs text-[#5EEAD4] flex items-center justify-between gap-3">
              <span>
                Session de démonstration réinitialisée. Vous êtes revenu à l’accueil.
              </span>
              <button
                type="button"
                onClick={() => setLogoutBannerVisible(false)}
                className="text-slate-300 hover:text-white font-medium cursor-pointer shrink-0"
              >
                Fermer
              </button>
            </div>
          )}

          {activeModule === 'dashboard' && (
            <DashboardPage
              offers={offers}
              favoriteOfferIds={favoriteOfferIds}
              onToggleFavorite={handleToggleFavorite}
              onNavigate={handleNavigateModule}
              onExploreWithMode={handleExploreWithMode}
              onSelectOffer={(offerId) => setSelectedOfferId(offerId)}
            />
          )}

          {activeModule === 'marketplace' && (
            <MarketplacePage
              offers={offers}
              transactions={transactions}
              members={members}
              currentUser={currentUser}
              favoriteOfferIds={favoriteOfferIds}
              favoritesOnly={favoritesMode}
              onSetFavoritesOnly={setFavoritesMode}
              onToggleFavorite={handleToggleFavorite}
              preselectedOfferId={selectedOfferId}
              preselectedMode={preselectedMode}
              onClearPreselectedOffer={() => setSelectedOfferId(null)}
              onClearPreselectedMode={() => setPreselectedMode(null)}
              onContactAuthor={handleContactAuthor}
            />
          )}

          {activeModule === 'publish' && (
            <PublishOfferPage
              currentUser={currentUser}
              onCreateOffer={handleCreateOffer}
              onGoToMarketplace={() => handleNavigateModule('marketplace')}
              onGoToMyOffers={() => handleNavigateModule('my-offers')}
            />
          )}

          {activeModule === 'my-offers' && (
            <MyOffersPage
              offers={offers}
              currentUserId={currentUser.id}
              onToggleOfferStatus={handleToggleOfferStatus}
              onUpdateOffer={handleUpdateOffer}
              onDeleteOffer={handleDeleteOffer}
              onNavigatePublish={() => handleNavigateModule('publish')}
            />
          )}

          {activeModule === 'transactions' && (
            <TransactionsPage
              transactions={transactions}
              selectedTxId={selectedTxId}
              onAddProof={handleAddProof}
              onConfirmReceipt={handleConfirmReceipt}
              onGrantEscrowConsent={handleGrantEscrowConsent}
            />
          )}

          {activeModule === 'messaging' && (
            <MessagingPage
              conversations={conversations}
              activeConversationId={activeConversationId}
              onSelectConversation={handleSelectConversation}
              onSendMessage={handleSendMessage}
            />
          )}

          {activeModule === 'account' && (
            <AccountPage
              currentUser={currentUser}
              transactions={transactions}
              onUpdateProfile={handleUpdateProfile}
              onLogout={handleLogoutDemo}
            />
          )}

          {activeModule === 'menu' && (
            <MenuPage
              myOffersCount={myOffersCount}
              activeExchangesCount={activeExchangesCount}
              favoritesCount={favoriteOfferIds.length}
              unreadMessagesCount={unreadMessagesCount}
              notifications={notifications}
              preferredLanguage={currentUser.preferredLanguage}
              appPreferences={appPreferences}
              requestedSubView={menuRequestedSubView}
              resetSignal={menuResetSignal}
              onClearRequestedSubView={() => setMenuRequestedSubView(null)}
              onMarkNotificationRead={handleMarkNotificationRead}
              onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
              onUpdateLanguage={(lang) => handleUpdateProfile({ preferredLanguage: lang })}
              onUpdateAppPreferences={(patch) =>
                setAppPreferences((prev) => ({ ...prev, ...patch }))
              }
              onNavigate={handleNavigateModule}
              onOpenFavorites={handleOpenFavorites}
            />
          )}

          {activeModule === 'intermediaries' && (
            <IntermediariesPage intermediaries={intermediaries} />
          )}
        </main>

        <footer className="hidden lg:flex items-center justify-between px-8 py-4 border-t border-white/10 bg-[#071124]/80 text-xs text-slate-400">
          <span>CORIS REACTOR — Connecter. Échanger. Développer.</span>
          <span>Plateforme de mise en relation P2P non-custodiale</span>
        </footer>
      </div>

      <CorisBotWidget
        offers={offers}
        transactions={transactions}
        onViewOffer={handleViewOfferFromBot}
        onNavigate={handleNavigateModule}
      />

      <MobileNav
        activeModule={activeModule}
        favoritesMode={favoritesMode}
        myOffersCount={myOffersCount}
        onSelectHome={() => handleNavigateModule('dashboard')}
        onSelectMarket={() => handleNavigateModule('marketplace')}
        onSelectPublish={() => handleNavigateModule('publish')}
        onSelectMyOffers={() => handleNavigateModule('my-offers')}
        onSelectMenu={() => handleNavigateModule('menu')}
      />
    </div>
  );
}
