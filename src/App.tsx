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
import { ProfileVerificationPage } from './pages/ProfileVerificationPage';
import { IntermediariesPage } from './pages/IntermediariesPage';
import { DisputesPage } from './pages/DisputesPage';
import { AdminPage } from './pages/AdminPage';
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
} from './types/coris';

export default function App() {
  const { t } = useTranslation();
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
  const [preselectedDisputeTxRef, setPreselectedDisputeTxRef] = useState<string | null>(null);

  const unreadMessagesCount = useMemo(
    () => conversations.reduce((sum, c) => sum + c.unreadCount, 0),
    [conversations]
  );

  const openDisputesCount = useMemo(
    () => disputes.filter((d) => d.status === 'open' || d.status === 'under_review').length,
    [disputes]
  );

  const moduleTitle =
    activeModule === 'marketplace' && favoritesMode
      ? 'Favoris'
      : t.nav.items[activeModule];

  const handleNavigateModule = (module: ModuleId) => {
    setFavoritesMode(false);
    setActiveModule(module);
  };

  const handleOpenFavorites = () => {
    setFavoritesMode(true);
    setActiveModule('marketplace');
  };

  const handleExploreWithMode = (mode: TransactionMode) => {
    setFavoritesMode(false);
    setPreselectedMode(mode);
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

  const handleContactAuthor = (offer: Offer) => {
    const existing = conversations.find((c) => c.peerName === offer.authorName);
    if (existing) {
      setActiveConversationId(existing.id);
      setConversations((prev) =>
        prev.map((c) => (c.id === existing.id ? { ...c, unreadCount: 0 } : c))
      );
    } else {
      const newConv: Conversation = {
        id: `conv-${Date.now()}`,
        peerName: offer.authorName,
        peerCountry: offer.country,
        peerVerified: offer.authorVerified,
        relatedReference: `Offre ${offer.assetLabel}`,
        unreadCount: 0,
        lastMessageAt: 'À l’instant',
        messages: [
          {
            id: `msg-${Date.now()}`,
            senderName: currentUser.fullName,
            isCurrentUser: true,
            content: `Bonjour ${offer.authorName}, je souhaite échanger concernant votre offre (${offer.assetLabel} · ${offer.country}).`,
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
        openDisputesCount={openDisputesCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeModule={activeModule}
          moduleTitle={moduleTitle}
          currentUser={currentUser}
          unreadMessagesCount={unreadMessagesCount}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={handleNavigateModule}
          notifications={notifications}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 pb-28 lg:pb-10 max-w-[1320px] w-full mx-auto space-y-5">
          <DemoBanner compact />

          {activeModule === 'dashboard' && (
            <DashboardPage
              currentUser={currentUser}
              offers={offers}
              transactions={transactions}
              notifications={notifications}
              favoriteOfferIds={favoriteOfferIds}
              onToggleFavorite={handleToggleFavorite}
              onNavigate={handleNavigateModule}
              onExploreWithMode={handleExploreWithMode}
              onSelectTransaction={(txId) => setSelectedTxId(txId)}
              onSelectOffer={(offerId) => setSelectedOfferId(offerId)}
            />
          )}

          {activeModule === 'marketplace' && (
            <MarketplacePage
              offers={offers}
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
              onOpenDisputeFromTx={(tx) => {
                setPreselectedDisputeTxRef(tx.reference);
                handleNavigateModule('disputes');
              }}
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

          {activeModule === 'profile' && (
            <ProfileVerificationPage
              profile={currentUser}
              onUpdateProfile={handleUpdateProfile}
            />
          )}

          {activeModule === 'intermediaries' && (
            <IntermediariesPage intermediaries={intermediaries} />
          )}

          {activeModule === 'disputes' && (
            <DisputesPage
              disputes={disputes}
              transactions={transactions}
              preselectedTxRef={preselectedDisputeTxRef}
              onClearPreselectedTxRef={() => setPreselectedDisputeTxRef(null)}
              onCreateDispute={handleCreateDispute}
            />
          )}

          {activeModule === 'admin' && (
            <AdminPage
              members={members}
              offers={offers}
              transactions={transactions}
              intermediaries={intermediaries}
              disputes={disputes}
              auditLogs={auditLogs}
              settings={settings}
              onVerifyMember={handleVerifyMember}
              onToggleCustodyAuth={handleToggleCustodyAuth}
              onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
            />
          )}
        </main>

        <footer className="hidden lg:flex items-center justify-between px-8 py-4 border-t border-white/10 bg-[#071124]/80 text-xs text-slate-400">
          <span>CORIS REACTOR — Connecter. Échanger. Développer.</span>
          <span>Plateforme de mise en relation P2P non-custodiale</span>
        </footer>
      </div>

      <MobileNav
        activeModule={activeModule}
        favoritesMode={favoritesMode}
        favoritesCount={favoriteOfferIds.length}
        onSelectHome={() => handleNavigateModule('dashboard')}
        onSelectExplore={() => handleNavigateModule('marketplace')}
        onSelectPublish={() => handleNavigateModule('publish')}
        onSelectFavorites={handleOpenFavorites}
        onSelectProfile={() => handleNavigateModule('profile')}
      />
    </div>
  );
}
