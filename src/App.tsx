import { useEffect, useMemo, useState } from 'react';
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
import { AuthPage } from './components/AuthPage';
import { supabase } from './lib/supabase';
import {
  DEMO_CONVERSATIONS,
  DEMO_CURRENT_USER,
  DEMO_EXCHANGE_REQUESTS,
  DEMO_INTERMEDIARIES,
  DEMO_MEMBERS,
  DEMO_NOTIFICATIONS,
  DEMO_OFFERS,
  DEMO_PLATFORM_SETTINGS,
  DEMO_TRANSACTIONS,
  formatNumber,
} from './data/demoData';
import { useTranslation } from './i18n/useTranslation';
import {
  buildCompletedExchangesCountMap,
  toPublicMemberSummary,
} from './utils/marketplaceQuery';
import {
  acceptExchangeRequest,
  applyCompletedTransactionToOffers,
  applyDeclarativeProof,
  canCancelTransaction,
  canDeleteOffer,
  canReactivateOffer,
  canUpdateOffer,
  cancelExchangeRequest,
  confirmPartyReceipt,
  createExchangeRequest,
  evaluateEscrowActivation,
  findEligibleEscrowIntermediary,
  getAuthorizedPartyForTransaction,
  getOfferOwnerId,
  grantPartyEscrowConsent,
  isOfferOwnedByUser,
  isTransactionParticipant,
  normalizeActingUserId,
  rejectExchangeRequest,
  requestOrConfirmTransactionCancellation,
  resolveActorUserId,
  syncOffersPendingRequestsCount,
  type TransactionParty,
} from './utils/transactionRules';
import type {
  Conversation,
  ExchangeRequest,
  Intermediary,
  ModuleId,
  NotificationItem,
  Offer,
  PlatformSettings,
  PublicMemberSummary,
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
  const [sessionLoading, setSessionLoading] = useState(true);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);

  // L'identité membre provient exclusivement de Supabase Auth.
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [members, setMembers] = useState<UserProfile[]>(DEMO_MEMBERS);
  const [offers, setOffers] = useState<Offer[]>(DEMO_OFFERS);
  const [exchangeRequests, setExchangeRequests] = useState<ExchangeRequest[]>(
    DEMO_EXCHANGE_REQUESTS
  );
  const [transactions, setTransactions] = useState<Transaction[]>(DEMO_TRANSACTIONS);
  const [intermediaries, setIntermediaries] = useState<Intermediary[]>(DEMO_INTERMEDIARIES);
  const [conversations, setConversations] = useState<Conversation[]>(DEMO_CONVERSATIONS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEMO_NOTIFICATIONS);
  const [, setSettings] = useState<PlatformSettings>(DEMO_PLATFORM_SETTINGS);

  useEffect(() => {
    if (!supabase) {
      setSessionLoading(false);
      return;
    }

    let active = true;
    let latestSessionTask = 0;
    const applySession = (session: import('@supabase/supabase-js').Session | null) => {
      const taskId = ++latestSessionTask;
      if (!session) {
        if (active) {
          setCurrentUser(null);
          setSessionLoading(false);
        }
        return;
      }

      void (async () => {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, display_name, country, city, role, completed_exchanges, contact_privacy, created_at')
          .eq('id', session.user.id)
          .maybeSingle();

        if (!active || taskId !== latestSessionTask) return;
        if (error) {
          // Une erreur de lecture du profil ne doit pas annuler une session Auth valide.
          console.error('Impossible de charger le profil membre:', error.message);
        }

        const metadataName = typeof session.user.user_metadata?.display_name === 'string'
          ? session.user.user_metadata.display_name
          : '';
        const fullName = data?.display_name || metadataName || session.user.email?.split('@')[0] || 'Membre CORIS';
        const createdAt = data?.created_at ? new Date(data.created_at) : new Date(session.user.created_at);
        setCurrentUser({
          id: session.user.id,
          authUserId: session.user.id,
          fullName,
          handle: `CR-${session.user.id.slice(0, 6).toUpperCase()}`,
          email: session.user.email || '',
          phone: '',
          country: data?.country || (typeof session.user.user_metadata?.country === 'string' ? session.user.user_metadata.country : ''),
          city: data?.city || '',
          role: data?.role === 'intermediary' ? 'intermediary' : 'member',
          verificationStatus: 'unverified',
          kycLevel: 'Non vérifié (déclaratif)',
          joinedAt: createdAt.toLocaleDateString('fr-FR'),
          completedExchanges: data?.completed_exchanges || 0,
          preferredLanguage: 'fr',
          contactPrivacy: data?.contact_privacy === 'internal_only' ? 'internal_only' : 'accepted_transaction_only',
          bio: '',
          isDemo: false,
        });
        setSessionLoading(false);
      })();
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
        setSessionLoading(false);
        return;
      }
      // Laisser le callback Auth se terminer avant toute requête Supabase supplémentaire.
      Promise.resolve().then(() => {
        if (active) applySession(session);
      });
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Après une connexion réussie, relire explicitement la session et construire l'identité membre.
  // Cela évite de dépendre uniquement de l'événement SIGNED_IN pour mettre à jour l'interface.
  const handleAuthenticated = async () => {
    if (!supabase) return;
    setSessionLoading(true);
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const session = sessionData.session;
    if (sessionError || !session) {
      console.error('Session Supabase indisponible après connexion:', sessionError?.message);
      setSessionLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, country, city, role, completed_exchanges, contact_privacy, created_at')
      .eq('id', session.user.id)
      .maybeSingle();
    if (error) {
      console.error('Profil membre indisponible après connexion:', error.message);
    }

    const metadataName = typeof session.user.user_metadata?.display_name === 'string'
      ? session.user.user_metadata.display_name
      : '';
    const fullName = data?.display_name || metadataName || session.user.email?.split('@')[0] || 'Membre CORIS';
    const createdAt = data?.created_at ? new Date(data.created_at) : new Date(session.user.created_at);
    setCurrentUser({
      id: session.user.id,
      authUserId: session.user.id,
      fullName,
      handle: `CR-${session.user.id.slice(0, 6).toUpperCase()}`,
      email: session.user.email || '',
      phone: '',
      country: data?.country || (typeof session.user.user_metadata?.country === 'string' ? session.user.user_metadata.country : ''),
      city: data?.city || '',
      role: data?.role === 'intermediary' ? 'intermediary' : 'member',
      verificationStatus: 'unverified',
      kycLevel: 'Non vérifié (déclaratif)',
      joinedAt: createdAt.toLocaleDateString('fr-FR'),
      completedExchanges: data?.completed_exchanges || 0,
      preferredLanguage: 'fr',
      contactPrivacy: data?.contact_privacy === 'internal_only' ? 'internal_only' : 'accepted_transaction_only',
      bio: '',
      isDemo: false,
    });
    setSessionLoading(false);
    setActiveModule('dashboard');
  };

  // Favorites & cross-module navigation context
  const [favoriteOfferIds, setFavoriteOfferIds] = useState<string[]>(['off-06', 'off-07']);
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

  // Identifiant d'acteur effectif (authUserId prioritaire, sinon id démo explicite, sinon null)
  const actorUserId = useMemo(() => resolveActorUserId(currentUser), [currentUser]);

  const visibleConversations = useMemo(
    () => (actorUserId ? conversations : []),
    [actorUserId, conversations]
  );

  const visibleNotifications = useMemo(
    () => (actorUserId ? notifications : []),
    [actorUserId, notifications]
  );

  const visibleTransactions = useMemo(
    () =>
      actorUserId
        ? transactions.filter((tx) => isTransactionParticipant(tx, actorUserId))
        : [],
    [actorUserId, transactions]
  );

  const unreadMessagesCount = useMemo(
    () => visibleConversations.reduce((sum, c) => sum + c.unreadCount, 0),
    [visibleConversations]
  );

  const activeExchangesCount = useMemo(
    () =>
      visibleTransactions.filter(
        (tx) => tx.status !== 'completed' && tx.status !== 'cancelled'
      ).length,
    [visibleTransactions]
  );

  const moduleTitle =
    activeModule === 'marketplace' && favoritesMode
      ? 'Favoris'
      : t.nav.items[activeModule];

  const myOffersCount = useMemo(
    () =>
      actorUserId
        ? offers.filter((o) => isOfferOwnedByUser(o, actorUserId)).length
        : 0,
    [offers, actorUserId]
  );

  const publicMembers = useMemo<PublicMemberSummary[]>(
    () => members.map(toPublicMemberSummary),
    [members]
  );

  const completedExchangesByMember = useMemo(
    () => buildCompletedExchangesCountMap(transactions),
    [transactions]
  );

  const publicCurrentUser = useMemo(
    () =>
      currentUser && actorUserId
        ? {
            id: actorUserId,
            handle: currentUser.handle,
          }
        : undefined,
    [currentUser, actorUserId]
  );

  const pushNotification = (
    title: string,
    description: string,
    targetModule: ModuleId
  ) => {
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}-${prev.length + 1}`,
        title,
        description,
        timestamp: 'À l’instant',
        read: false,
        targetModule,
      },
      ...prev,
    ]);
  };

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
    if (supabase) void supabase.auth.signOut();
    setCurrentUser(null);
    setFavoritesMode(false);
    setSelectedOfferId(null);
    setPreselectedMode(null);
    setSelectedTxId(null);
    setActiveModule('dashboard');
    setLogoutBannerVisible(false);
  };

  // Les anciennes actions de démonstration redirigent désormais vers l'authentification réelle.
  const handleActivateDemoSession = () => {
    setActiveModule('account');
    setLogoutBannerVisible(false);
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
    if (!actorUserId) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const handleMarkAllNotificationsRead = () => {
    if (!actorUserId) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  // La messagerie interne reste strictement distincte des demandes officielles et des transactions.
  const handleContactAuthor = (offer: Offer, selectedOption?: WantedOption) => {
    if (!actorUserId || !currentUser) {
      setActiveModule('account');
      return;
    }

    const offerOwnerId = getOfferOwnerId(offer);
    const chosenOption = selectedOption || offer.wantedOptions[0];
    const optionIndex = chosenOption
      ? offer.wantedOptions.findIndex((o) => o.id === chosenOption.id) + 1
      : 1;
    const optionSummary = chosenOption
      ? `Option ${optionIndex > 0 ? optionIndex : 1} : ${formatNumber(chosenOption.amount)} ${chosenOption.displayLabel}`
      : 'Option à préciser';
    const offerRef = offer.id.toUpperCase();
    const introText = `Bonjour ${offer.authorName}, concernant votre annonce ${offerRef} (${formatNumber(offer.available.amount)} ${offer.available.displayLabel} disponibles · ${offer.country}), je suis intéressé(e) par : ${optionSummary}.`;

    const existing = conversations.find(
      (c) => c.peerId && c.peerId === offerOwnerId
    );
    if (existing) {
      setActiveConversationId(existing.id);
      setConversations((prev) =>
        prev.map((c) =>
          c.id === existing.id
            ? {
                ...c,
                peerId: c.peerId || offerOwnerId,
                offerId: offer.id,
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
        peerId: offerOwnerId,
        peerName: offer.authorName,
        peerCountry: offer.country,
        peerVerified: offer.authorVerified,
        offerId: offer.id,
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

  const handleCreateExchangeRequest = (params: {
    offer: Offer;
    selectedOption: WantedOption;
    proposedPaymentMethod: string;
    message?: string;
  }): { ok: boolean; reason?: string; request?: ExchangeRequest } => {
    if (!actorUserId || !currentUser) {
      return {
        ok: false,
        reason:
          'Session membre requise (activez la session de démonstration locale) pour envoyer une demande d’échange.',
      };
    }

    const result = createExchangeRequest({
      offer: params.offer,
      requesterId: actorUserId,
      requesterName: currentUser.fullName,
      requesterCountry: currentUser.country,
      selectedOption: params.selectedOption,
      proposedPaymentMethod: params.proposedPaymentMethod,
      message: params.message,
      existingRequests: exchangeRequests,
      transactions,
      nowLabel: 'À l’instant',
    });

    if (!result.ok) {
      return { ok: false, reason: result.reason };
    }

    const nextRequests = [result.request, ...exchangeRequests];
    setExchangeRequests(nextRequests);
    setOffers((prev) => syncOffersPendingRequestsCount(prev, nextRequests));
    pushNotification(
      `Demande d’échange envoyée (${params.offer.id.toUpperCase()})`,
      `Proposition de ${formatNumber(params.selectedOption.amount)} ${params.selectedOption.displayLabel} en attente de décision de ${params.offer.authorName}. Aucune donnée privée partagée tant qu’elle n’est pas acceptée.`,
      'transactions'
    );
    return { ok: true, request: result.request };
  };

  const handleAcceptExchangeRequest = (
    requestId: string
  ): { ok: boolean; reason?: string; transactionId?: string } => {
    if (!actorUserId) {
      return {
        ok: false,
        reason: 'Session membre requise pour accepter une demande.',
      };
    }

    const targetRequest = exchangeRequests.find((r) => r.id === requestId);
    if (!targetRequest) {
      return { ok: false, reason: 'Demande introuvable.' };
    }
    const targetOffer = offers.find((o) => o.id === targetRequest.offerId);
    if (!targetOffer) {
      return { ok: false, reason: 'Annonce associée introuvable.' };
    }

    const matchingIntermediary =
      targetOffer.transactionMode === 'escrow_optional'
        ? findEligibleEscrowIntermediary(intermediaries, targetOffer.country)
        : undefined;

    const result = acceptExchangeRequest({
      request: targetRequest,
      offer: targetOffer,
      allRequests: exchangeRequests,
      transactions,
      actingUserId: actorUserId,
      intermediary: matchingIntermediary,
      nowLabel: 'À l’instant',
    });

    if (!result.ok) {
      return { ok: false, reason: result.reason };
    }

    setExchangeRequests(result.updatedRequests);
    setOffers((prev) =>
      syncOffersPendingRequestsCount(
        prev.map((o) => (o.id === result.updatedOffer.id ? result.updatedOffer : o)),
        result.updatedRequests
      )
    );
    setTransactions((prev) => [result.createdTransaction, ...prev]);
    setSelectedTxId(result.createdTransaction.id);
    pushNotification(
      `Transaction ${result.createdTransaction.reference} initiée`,
      `Demande de ${targetRequest.requesterName} acceptée. L’annonce ${targetOffer.id.toUpperCase()} est automatiquement suspendue pendant la coordination.`,
      'transactions'
    );

    return { ok: true, transactionId: result.createdTransaction.id };
  };

  const handleRejectExchangeRequest = (requestId: string, reason?: string) => {
    if (!actorUserId) return;
    const target = exchangeRequests.find((r) => r.id === requestId);
    if (!target) return;
    const updated = rejectExchangeRequest(
      target,
      actorUserId,
      reason,
      'À l’instant'
    );
    if (updated === target) return;

    const nextRequests = exchangeRequests.map((r) =>
      r.id === requestId ? updated : r
    );
    setExchangeRequests(nextRequests);
    setOffers((prev) => syncOffersPendingRequestsCount(prev, nextRequests));
    pushNotification(
      `Demande refusée sur ${target.offerId.toUpperCase()}`,
      `La demande de ${target.requesterName} a été refusée. L’annonce reste active.`,
      'my-offers'
    );
  };

  const handleCancelExchangeRequest = (requestId: string) => {
    if (!actorUserId) return;
    const target = exchangeRequests.find((r) => r.id === requestId);
    if (!target) return;
    const updated = cancelExchangeRequest(target, actorUserId, 'À l’instant');
    if (updated === target) return;

    const nextRequests = exchangeRequests.map((r) =>
      r.id === requestId ? updated : r
    );
    setExchangeRequests(nextRequests);
    setOffers((prev) => syncOffersPendingRequestsCount(prev, nextRequests));
  };

  const handleCreateOffer = async (newOffer: Offer): Promise<void> => {
    if (!supabase || !currentUser?.authUserId) {
      throw new Error('Votre session membre Supabase est indisponible. Reconnectez-vous puis réessayez.');
    }

    const { data: assets, error: assetsError } = await supabase
      .from('assets')
      .select('id, symbol, name, network, partner:partners(name)')
      .eq('is_active', true);
    if (assetsError) throw new Error('Impossible de charger le catalogue des actifs : ' + assetsError.message);

    const resolveAssetId = (leg: Offer['available']): string => {
      const symbol = leg.category === 'Reactor' ? 'RCT'
        : leg.category === 'MLC' ? 'MLC'
        : leg.category === 'Fiat' ? leg.unit
        : leg.category;
      const partnerName = leg.category === 'Reactor' ? 'REACTOR'
        : leg.category === 'MLC' ? 'MLC' : null;
      const match = (assets || []).find((asset: any) =>
        String(asset.symbol || '').toUpperCase() === String(symbol).toUpperCase()
        && (asset.network || null) === (leg.network || null)
        && (!partnerName || asset.partner?.name === partnerName)
      );
      if (!match) {
        throw new Error(`L’actif ${leg.displayLabel} n’est pas encore configuré dans le catalogue CORIS. Choisissez un actif disponible.`);
      }
      return match.id;
    };

    const availableAssetId = resolveAssetId(newOffer.available);
    const { data: insertedOffer, error: offerError } = await supabase
      .from('offers')
      .insert({
        owner_id: currentUser.authUserId,
        available_asset: availableAssetId,
        available_amount: newOffer.available.amount,
        country: newOffer.country,
        city: currentUser.city || null,
        mode: newOffer.transactionMode === 'escrow_optional' ? 'optional_escrow' : 'direct',
        description: newOffer.terms,
        terms: newOffer.terms,
        status: 'active',
      })
      .select('id, created_at')
      .single();
    if (offerError || !insertedOffer) {
      throw new Error('La publication de l’annonce a échoué : ' + (offerError?.message || 'réponse Supabase invalide'));
    }

    try {
      const wantedRows = newOffer.wantedOptions.map((option) => ({
        offer_id: insertedOffer.id,
        wanted_asset: resolveAssetId(option),
        wanted_amount: option.amount,
      }));
      const { error: wantedError } = await supabase.from('offer_wanted_options').insert(wantedRows);
      if (wantedError) throw new Error('Enregistrement des options recherchées impossible : ' + wantedError.message);

      const methodRows = newOffer.paymentMethods.map((method) => ({
        offer_id: insertedOffer.id,
        method_name: method,
        private_details: null,
      }));
      const { error: methodsError } = await supabase.from('offer_transfer_methods').insert(methodRows);
      if (methodsError) throw new Error('Enregistrement des moyens de transfert impossible : ' + methodsError.message);
    } catch (error) {
      await supabase.from('offer_transfer_methods').delete().eq('offer_id', insertedOffer.id);
      await supabase.from('offer_wanted_options').delete().eq('offer_id', insertedOffer.id);
      await supabase.from('offers').delete().eq('id', insertedOffer.id);
      throw error;
    }

    const persistedOffer: Offer = {
      ...newOffer,
      id: insertedOffer.id,
      authorId: currentUser.authUserId,
      ownerId: currentUser.authUserId,
      createdAt: insertedOffer.created_at,
      isDemo: false,
    };
    setOffers((prev) => [persistedOffer, ...prev]);
  };

  const handleToggleOfferStatus = (offerId: string) => {
    if (!actorUserId) return;
    const target = offers.find((o) => o.id === offerId);
    if (!target || !isOfferOwnedByUser(target, actorUserId)) return;

    if (target.status === 'active') {
      setOffers((prev) =>
        prev.map((o) => (o.id === offerId ? { ...o, status: 'paused' } : o))
      );
      return;
    }

    const reactivateCheck = canReactivateOffer(target, transactions, actorUserId);
    if (!reactivateCheck.allowed) {
      return;
    }

    setOffers((prev) =>
      prev.map((o) => (o.id === offerId ? { ...o, status: 'active' } : o))
    );
  };

  const handleUpdateOffer = (offerId: string, patch: Partial<Offer>) => {
    if (!actorUserId) return;
    const target = offers.find((o) => o.id === offerId);
    if (!target) return;
    if (!canUpdateOffer(target, transactions, actorUserId).allowed) {
      return;
    }
    const {
      id: _ignoredId,
      authorId: _ignoredAuthorId,
      ownerId: _ignoredOwnerId,
      status: _ignoredStatus,
      ...safePatch
    } = patch;
    setOffers((prev) =>
      prev.map((o) => (o.id === offerId ? { ...o, ...safePatch } : o))
    );
  };

  const handleDeleteOffer = (offerId: string) => {
    if (!actorUserId) return;
    const target = offers.find((o) => o.id === offerId);
    if (!target) return;
    if (!canDeleteOffer(target, transactions, actorUserId).allowed) {
      return;
    }
    setOffers((prev) => prev.filter((o) => o.id !== offerId));
  };

  const handleAddProof = (
    txId: string,
    proof: Omit<TransferProof, 'isDeclarativeOnly' | 'verified'>
  ) => {
    if (!actorUserId || !currentUser) return;
    if (proof.declaredByUserId !== undefined) {
      const proofActor = normalizeActingUserId(proof.declaredByUserId);
      if (!proofActor || proofActor !== actorUserId) {
        return;
      }
    }

    setTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== txId) return tx;
        if (!isTransactionParticipant(tx, actorUserId)) {
          return tx;
        }
        if (
          tx.mode === 'escrow_optional' &&
          !evaluateEscrowActivation(tx, intermediaries).isActivated
        ) {
          return tx;
        }
        return applyDeclarativeProof(
          tx,
          {
            ...proof,
            declaredByUserId: actorUserId,
            declaredBy: currentUser.fullName,
          },
          intermediaries,
          actorUserId,
          'À l’instant'
        );
      })
    );
  };

  const handleConfirmReceipt = (txId: string, party: TransactionParty) => {
    if (!actorUserId) return;
    const targetTx = transactions.find((t) => t.id === txId);
    if (!targetTx) return;
    const allowedParty = getAuthorizedPartyForTransaction(targetTx, actorUserId);
    if (!allowedParty || party !== allowedParty) {
      return;
    }

    const updatedTx = confirmPartyReceipt(
      targetTx,
      party,
      intermediaries,
      actorUserId,
      'À l’instant'
    );
    if (updatedTx === targetTx) return;

    setTransactions((prev) =>
      prev.map((tx) => (tx.id === txId ? updatedTx : tx))
    );

    if (updatedTx.status === 'completed') {
      setOffers((prev) => applyCompletedTransactionToOffers(prev, updatedTx));
      pushNotification(
        `Échange ${updatedTx.reference} terminé (2/2)`,
        `Les deux participants ont confirmé la réception. L’annonce ${updatedTx.offerId.toUpperCase()} est clôturée.`,
        'transactions'
      );
    }
  };

  const handleGrantEscrowConsent = (txId: string, party: TransactionParty) => {
    if (!actorUserId) return;
    setTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== txId) return tx;
        const allowedParty = getAuthorizedPartyForTransaction(tx, actorUserId);
        if (!allowedParty || party !== allowedParty) {
          return tx;
        }
        return grantPartyEscrowConsent(
          tx,
          party,
          intermediaries,
          actorUserId,
          'À l’instant'
        );
      })
    );
  };

  const handleRequestOrConfirmTransactionCancellation = (
    txId: string,
    reason?: string
  ) => {
    if (!actorUserId) return;
    const targetTx = transactions.find((t) => t.id === txId);
    if (!targetTx) return;
    if (!canCancelTransaction(targetTx, actorUserId).allowed) {
      return;
    }

    const updatedTx = requestOrConfirmTransactionCancellation(
      targetTx,
      actorUserId,
      reason,
      'À l’instant'
    );
    if (updatedTx === targetTx) return;

    setTransactions((prev) =>
      prev.map((tx) => (tx.id === txId ? updatedTx : tx))
    );

    if (updatedTx.status === 'cancelled') {
      pushNotification(
        `Transaction ${updatedTx.reference} annulée (2/2)`,
        `L’annulation a été confirmée par les deux participants. Le propriétaire de l’annonce ${updatedTx.offerId.toUpperCase()} peut la réactiver si elle est toujours valide.`,
        'transactions'
      );
    } else {
      pushNotification(
        `Demande d’annulation sur ${updatedTx.reference}`,
        `En attente de confirmation par l’autre participant pour annuler définitivement la transaction.`,
        'transactions'
      );
    }
  };

  const handleSelectConversation = (convId: string) => {
    if (!actorUserId) return;
    setActiveConversationId(convId);
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
    );
  };

  const handleSendMessage = (convId: string, content: string) => {
    if (!actorUserId || !currentUser) return;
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
    if (!actorUserId || !currentUser) return;
    setCurrentUser((prev) => (prev ? { ...prev, ...patch } : prev));
    setMembers((prev) =>
      prev.map((m) => (m.id === currentUser.id ? { ...m, ...patch } : m))
    );
  };

  if (passwordRecoveryMode) {
    return <div className="min-h-screen coris-ambient-bg px-4"><AuthPage recoveryMode onAuthenticated={() => setPasswordRecoveryMode(false)} onPasswordUpdated={() => setPasswordRecoveryMode(false)} /></div>;
  }

  if (sessionLoading) {
    return <div className="min-h-screen flex items-center justify-center coris-ambient-bg text-sm text-slate-300">Chargement de votre session CORIS REACTOR…</div>;
  }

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
          notifications={visibleNotifications}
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
            <div className="mb-3 p-3 rounded-xl bg-[#0B1830] border border-[#2DD4BF]/40 text-xs text-[#5EEAD4] flex flex-wrap items-center justify-between gap-3">
              <span>
                Session de démonstration fermée (mode visiteur sans identité active). Vous pouvez consulter le Marché P2P ou réactiver la session de démonstration locale.
              </span>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={handleActivateDemoSession}
                  className="px-2.5 py-1 rounded-lg bg-[#2DD4BF] text-[#061022] font-semibold cursor-pointer"
                >
                  Activer la session démo
                </button>
                <button
                  type="button"
                  onClick={() => setLogoutBannerVisible(false)}
                  className="text-slate-300 hover:text-white font-medium cursor-pointer"
                >
                  Fermer
                </button>
              </div>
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
              completedExchangesByMember={completedExchangesByMember}
              members={publicMembers}
              currentUser={publicCurrentUser}
              exchangeRequests={actorUserId ? exchangeRequests : []}
              favoriteOfferIds={favoriteOfferIds}
              favoritesOnly={favoritesMode}
              onSetFavoritesOnly={setFavoritesMode}
              onToggleFavorite={handleToggleFavorite}
              preselectedOfferId={selectedOfferId}
              preselectedMode={preselectedMode}
              onClearPreselectedOffer={() => setSelectedOfferId(null)}
              onClearPreselectedMode={() => setPreselectedMode(null)}
              onContactAuthor={handleContactAuthor}
              onCreateExchangeRequest={handleCreateExchangeRequest}
              onGoToTransactions={() => handleNavigateModule('transactions')}
              onActivateDemoSession={handleActivateDemoSession}
            />
          )}

          {activeModule === 'publish' && (
            <PublishOfferPage
              currentUser={currentUser}
              onCreateOffer={handleCreateOffer}
              onGoToMarketplace={() => handleNavigateModule('marketplace')}
              onGoToMyOffers={() => handleNavigateModule('my-offers')}
              onActivateDemoSession={handleActivateDemoSession}
            />
          )}

          {activeModule === 'my-offers' && (
            <MyOffersPage
              offers={offers}
              exchangeRequests={actorUserId ? exchangeRequests : []}
              transactions={visibleTransactions}
              currentUserId={actorUserId || ''}
              onToggleOfferStatus={handleToggleOfferStatus}
              onUpdateOffer={handleUpdateOffer}
              onDeleteOffer={handleDeleteOffer}
              onAcceptRequest={handleAcceptExchangeRequest}
              onRejectRequest={handleRejectExchangeRequest}
              onOpenTransaction={(txId) => {
                setSelectedTxId(txId);
                handleNavigateModule('transactions');
              }}
              onNavigatePublish={() => handleNavigateModule('publish')}
              onActivateDemoSession={handleActivateDemoSession}
            />
          )}

          {activeModule === 'transactions' && (
            <TransactionsPage
              transactions={visibleTransactions}
              exchangeRequests={actorUserId ? exchangeRequests : []}
              intermediaries={intermediaries}
              currentUserId={actorUserId || ''}
              currentUserFullName={currentUser?.fullName || ''}
              selectedTxId={selectedTxId}
              onAddProof={handleAddProof}
              onConfirmReceipt={handleConfirmReceipt}
              onGrantEscrowConsent={handleGrantEscrowConsent}
              onRequestOrConfirmCancellation={
                handleRequestOrConfirmTransactionCancellation
              }
              onCancelExchangeRequest={handleCancelExchangeRequest}
              onActivateDemoSession={handleActivateDemoSession}
            />
          )}

          {activeModule === 'messaging' && (
            <MessagingPage
              conversations={visibleConversations}
              activeConversationId={activeConversationId}
              isAuthenticated={Boolean(actorUserId)}
              onSelectConversation={handleSelectConversation}
              onSendMessage={handleSendMessage}
              onActivateDemoSession={handleActivateDemoSession}
            />
          )}

          {activeModule === 'account' && (
            currentUser ? (
              <AccountPage
                currentUser={currentUser}
                transactions={visibleTransactions}
                onUpdateProfile={handleUpdateProfile}
                onLogout={handleLogoutDemo}
              />
            ) : (
              <AuthPage onAuthenticated={handleAuthenticated} />
            )
          )}

          {activeModule === 'menu' && (
            <MenuPage
              myOffersCount={myOffersCount}
              activeExchangesCount={activeExchangesCount}
              favoritesCount={favoriteOfferIds.length}
              unreadMessagesCount={unreadMessagesCount}
              notifications={visibleNotifications}
              preferredLanguage={currentUser?.preferredLanguage || 'fr'}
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
        completedExchangesByMember={completedExchangesByMember}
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
