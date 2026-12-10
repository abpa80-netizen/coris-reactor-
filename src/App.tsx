import { useEffect, useMemo, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { MobileNav } from './components/layout/MobileNav';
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
import { formatNumber, PROTECTED_OFFER_CONTACT_DISPLAY } from './data/demoData';
import { PARTNERS_CATALOG } from './data/partnersCatalog';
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
  AssetType,
  Conversation,
  ExchangeAssetCategory,
  ExchangeRequest,
  Intermediary,
  ModuleId,
  NotificationItem,
  Offer,
  OfferAssetLeg,
  PublicMemberSummary,
  Transaction,
  TransactionMode,
  TransferProof,
  UserProfile,
  WantedOption,
} from './types/coris';

function mapDatabaseAssetLeg(asset: any, amount: number, id?: string): OfferAssetLeg & { id?: string } {
  const partnerName = asset?.partner?.name as string | undefined;
  const partner = PARTNERS_CATALOG.find((item) => item.officialName === partnerName);
  const symbol = (asset?.symbol as string | null) || null;
  const network = (asset?.network as string | null) || undefined;
  const category: ExchangeAssetCategory = symbol === 'RCT' ? 'Reactor'
    : symbol === 'MLC' ? 'MLC'
    : symbol === 'USDT' ? 'USDT'
    : symbol === 'USDC' ? 'USDC'
    : partner ? 'Partner' : 'Fiat';
  const assetType: AssetType = category === 'Reactor' ? 'Reactor'
    : category === 'MLC' ? 'MLC' : 'Devise externe';
  const displayLabel = partnerName
    ? (symbol ? (partnerName === 'REACTOR' ? 'Reactor (' + symbol + ')' : partnerName === 'MLC' ? 'MLC' : partnerName + ' (' + symbol + ')') : partnerName)
    : (network ? symbol + ' (' + network + ')' : symbol || asset?.name || 'Actif');
  return {
    ...(id ? { id } : {}), category, assetType, amount: Number(amount) || 0,
    unit: symbol || 'unités', ...(network ? { network: network as any } : {}),
    displayLabel, ...(partner ? { partnerId: partner.id, logoPath: partner.logoPath } : {}),
    confirmedSymbol: symbol,
  };
}

function mapDatabaseOffer(row: any): Offer {
  const available = mapDatabaseAssetLeg(row.available, Number(row.available_amount));
  const wantedOptions: WantedOption[] = (row.wantedOptions || []).map((option: any) => ({
    ...mapDatabaseAssetLeg(option.asset, Number(option.wanted_amount), option.id), id: option.id,
  }));
  const owner = row.owner || {};
  return {
    id: row.id, authorId: row.owner_id, ownerId: row.owner_id,
    authorName: owner.display_name || 'Membre CORIS', authorCountry: owner.country || row.country,
    authorVerified: false, authorCompletedCount: Number(owner.completed_exchanges) || 0,
    assetType: available.assetType, assetLabel: formatNumber(available.amount) + ' ' + available.displayLabel,
    available, wantedOptions, country: row.country, paymentMethods: [],
    transactionMode: row.mode === 'optional_escrow' ? 'escrow_optional' : 'p2p_direct',
    terms: row.terms || row.description || '', contactDisplay: PROTECTED_OFFER_CONTACT_DISPLAY,
    status: row.status === 'active' ? 'active' : row.status === 'paused' ? 'paused' : 'closed',
    createdAt: row.created_at, expiresAt: row.expires_at || undefined,
    validUntil: row.expires_at || undefined, requestsCount: 0, isDemo: false,
  };
}

export default function App() {
  const { t } = useTranslation();
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [, setLogoutBannerVisible] = useState(false);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);

  // L'identité membre provient exclusivement de Supabase Auth.
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  // Aucune donnée fictive n'est injectée dans les espaces membres.
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [offersLoading, setOffersLoading] = useState(true);
  const [offersLoadError, setOffersLoadError] = useState('');
  const [exchangeRequests, setExchangeRequests] = useState<ExchangeRequest[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [intermediaries, setIntermediaries] = useState<Intermediary[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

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

  // Le marché charge les annonces réelles enregistrées dans Supabase.
  const loadMarketplaceOffers = async () => {
    if (!supabase) { setOffersLoadError('Connexion à la base de données indisponible.'); setOffersLoading(false); return; }
    // Le marché public ne doit dépendre ni du compte connecté ni d'un filtre OR multiple.
    // La politique RLS offers_visible_or_owner_read masque déjà les annonces expirées.
    const { data, error } = await supabase
      .from('offers')
      .select(
        'id, owner_id, available_amount, country, city, mode, description, terms, status, created_at, expires_at, ' +
        'available:assets!offers_available_asset_fkey(id, partner_id, symbol, name, asset_type, category, network, partner:partners!assets_partner_id_fkey(name)), ' +
        'wantedOptions:offer_wanted_options!offer_wanted_options_offer_id_fkey(id, wanted_amount, asset:assets!offer_wanted_options_wanted_asset_fkey(id, partner_id, symbol, name, asset_type, category, network, partner:partners!assets_partner_id_fkey(name)))'
      )
      .eq('status', 'active')
      .order('created_at', { ascending: false });
    if (error) {
      console.error('Chargement des annonces Supabase impossible:', error.message);
      setOffersLoadError('Impossible de charger les annonces réelles. Réessayez dans quelques instants.');
      setOffersLoading(false); return;
    }
    const rows = data || [];
    const ownerIds = Array.from(new Set(rows.map((row: any) => row.owner_id).filter(Boolean)));
    let publicOwners: any[] = [];
    if (ownerIds.length > 0) {
      const { data: ownerRows, error: ownersError } = await supabase
        .from('public_member_profiles')
        .select('id, display_name, country, completed_exchanges')
        .in('id', ownerIds);
      if (ownersError) {
        console.error('Chargement des profils publics des annonceurs impossible:', ownersError.message);
      } else {
        publicOwners = ownerRows || [];
      }
    }
    const ownerMap = new Map(publicOwners.map((owner: any) => [owner.id, owner]));
    const rowsWithOwners = rows.map((row: any) => ({
      ...row,
      owner: ownerMap.get(row.owner_id) || null,
    }));
    setOffers(rowsWithOwners.map(mapDatabaseOffer));
    setOffersLoadError(''); setOffersLoading(false);
    const profileMap = new Map<string, UserProfile>();
    for (const row of rowsWithOwners as any[]) {
      const owner = row.owner;
      if (!owner?.id || profileMap.has(owner.id)) continue;
      profileMap.set(owner.id, {
        id: owner.id, authUserId: owner.id, fullName: owner.display_name || 'Membre CORIS',
        handle: 'CR-' + String(owner.id).slice(0, 6).toUpperCase(), email: '', phone: '',
        country: owner.country || row.country || '', city: '', role: 'member',
        verificationStatus: 'unverified', kycLevel: 'Non vérifié (déclaratif)', joinedAt: '',
        completedExchanges: Number(owner.completed_exchanges) || 0, preferredLanguage: 'fr',
        contactPrivacy: owner.contact_privacy === 'private' ? 'internal_only' : 'accepted_transaction_only',
        bio: '', isDemo: false,
      });
    }
    setMembers(Array.from(profileMap.values()));
  };

  useEffect(() => {
    void loadMarketplaceOffers();
    if (!supabase) return;
    const channel = supabase.channel('coris-marketplace-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'offers' }, () => { void loadMarketplaceOffers(); })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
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
  const [favoriteOfferIds, setFavoriteOfferIds] = useState<string[]>([]);
  const [favoritesMode, setFavoritesMode] = useState(false);
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [preselectedMode, setPreselectedMode] = useState<TransactionMode | null>(null);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string>('');
  const [menuRequestedSubView, setMenuRequestedSubView] = useState<MenuSubView | null>(null);
  const [menuResetSignal, setMenuResetSignal] = useState(0);
  const [appPreferences, setAppPreferences] = useState<AppPreferences>({
    defaultMarketMode: 'all',
    showCoordinationReminders: true,
    compactOfferCards: true,
  });

  // Identifiant du membre authentifié.
  const actorUserId = useMemo(() => resolveActorUserId(currentUser), [currentUser]);
  const loadExchangeRequests = async () => {
    if (!supabase || !actorUserId) { setExchangeRequests([]); return; }
    const { data, error } = await supabase
      .from('exchange_requests')
      .select('id, offer_id, wanted_option_id, requester_id, message, proposed_payment_method, status, created_at, updated_at')
      .order('created_at', { ascending: false });
    if (error) { console.error('Chargement des demandes impossible:', error.message); return; }
    const rows = data || [];
    const memberIds = Array.from(new Set(rows.map((r: any) => r.requester_id).filter(Boolean)));
    const { data: publicRows, error: publicError } = memberIds.length
      ? await supabase.from('public_member_profiles').select('id, display_name, country').in('id', memberIds)
      : { data: [], error: null };
    if (publicError) console.error('Profils des demandeurs indisponibles:', publicError.message);
    const publicMap = new Map((publicRows || []).map((p: any) => [p.id, p]));
    const mapped: ExchangeRequest[] = rows.flatMap((row: any) => {
      const offer = offers.find((item) => item.id === row.offer_id);
      const option = offer?.wantedOptions.find((item) => item.id === row.wanted_option_id);
      if (!offer || !option) return [];
      const requester = publicMap.get(row.requester_id) as any;
      const status = row.status === 'converted' ? 'accepted'
        : row.status === 'pending' || row.status === 'accepted' || row.status === 'rejected' || row.status === 'cancelled'
          ? row.status : 'pending';
      return [{
        id: row.id, offerId: row.offer_id, offerOwnerId: offer.authorId,
        offerOwnerName: offer.authorName, requesterId: row.requester_id,
        requesterName: requester?.display_name || 'Membre CORIS',
        requesterCountry: requester?.country || '',
        selectedOptionId: row.wanted_option_id,
        selectedOptionLabel: option.displayLabel,
        selectedOptionAmount: option.amount, selectedOptionUnit: option.unit,
        proposedPaymentMethod: row.proposed_payment_method || '',
        message: row.message || undefined, status,
        createdAt: row.created_at, updatedAt: row.updated_at, isDemo: false,
      }];
    });
    setExchangeRequests(mapped);
  };

  const loadConversations = async () => {
    if (!supabase || !actorUserId) { setConversations([]); return; }
    const { data: ownMemberships, error: membershipError } = await supabase
      .from('conversation_members').select('conversation_id').eq('user_id', actorUserId);
    if (membershipError) { console.error('Chargement des conversations impossible:', membershipError.message); return; }
    const conversationIds = Array.from(new Set((ownMemberships || []).map((m: any) => m.conversation_id)));
    if (!conversationIds.length) { setConversations([]); return; }

    const [{ data: conversationRows, error: conversationsError }, { data: memberRows, error: membersError }, { data: messageRows, error: messagesError }] = await Promise.all([
      supabase.from('conversations').select('id, offer_id, transaction_id, created_at').in('id', conversationIds),
      supabase.from('conversation_members').select('conversation_id, user_id').in('conversation_id', conversationIds),
      supabase.from('messages').select('id, conversation_id, sender_id, content, created_at').in('conversation_id', conversationIds).order('created_at', { ascending: true }),
    ]);
    if (conversationsError || membersError || messagesError) {
      console.error('Lecture des conversations/messages impossible:', conversationsError?.message || membersError?.message || messagesError?.message);
      return;
    }
    const peerIds = Array.from(new Set((memberRows || []).map((m: any) => m.user_id).filter((id: string) => id !== actorUserId)));
    const { data: profiles, error: profilesError } = peerIds.length
      ? await supabase.from('public_member_profiles').select('id, display_name, country').in('id', peerIds)
      : { data: [], error: null };
    if (profilesError) console.error('Profils publics des correspondants indisponibles:', profilesError.message);
    const profileMap = new Map((profiles || []).map((p: any) => [p.id, p]));
    const mapped: Conversation[] = (conversationRows || []).map((conv: any) => {
      const peer = (memberRows || []).find((m: any) => m.conversation_id === conv.id && m.user_id !== actorUserId);
      const peerProfile = peer ? profileMap.get(peer.user_id) as any : null;
      const msgs = (messageRows || []).filter((m: any) => m.conversation_id === conv.id);
      const relatedOffer = offers.find((o) => o.id === conv.offer_id);
      return {
        id: conv.id, peerId: peer?.user_id,
        peerName: peerProfile?.display_name || relatedOffer?.authorName || 'Membre CORIS',
        peerCountry: peerProfile?.country || relatedOffer?.country || '',
        peerVerified: false, offerId: conv.offer_id || undefined,
        relatedReference: relatedOffer ? relatedOffer.id.slice(0, 8).toUpperCase() : undefined,
        unreadCount: 0,
        lastMessageAt: msgs.length ? new Date(msgs[msgs.length - 1].created_at).toLocaleString('fr-FR') : new Date(conv.created_at).toLocaleString('fr-FR'),
        messages: msgs.map((m: any) => ({
          id: m.id, senderName: m.sender_id === actorUserId ? (currentUser?.fullName || 'Vous') : (peerProfile?.display_name || 'Membre CORIS'),
          isCurrentUser: m.sender_id === actorUserId, content: m.content,
          sentAt: new Date(m.created_at).toLocaleString('fr-FR'),
        })),
        isDemo: false,
      };
    }).sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
    setConversations(mapped);
    if (activeConversationId && !mapped.some((c) => c.id === activeConversationId)) setActiveConversationId('');
  };

  const loadNotifications = async () => {
    if (!supabase || !actorUserId) { setNotifications([]); return; }
    const { data, error } = await supabase
      .from('notifications')
      .select('id, title, body, notification_type, related_id, read_at, created_at')
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) {
      console.error('Chargement des notifications impossible:', error.message);
      return;
    }
    const persisted: NotificationItem[] = (data || []).map((row: any) => ({
      id: row.id,
      title: row.title,
      description: row.body,
      timestamp: new Date(row.created_at).toLocaleString('fr-FR'),
      read: Boolean(row.read_at),
      targetModule: row.notification_type === 'message' ? 'messaging'
        : row.notification_type === 'exchange_request' ? 'my-offers'
        : row.notification_type === 'transaction' || row.notification_type === 'escrow' ? 'transactions'
        : 'menu',
    }));
    setNotifications((previous) => [
      ...persisted,
      ...previous.filter((item) => item.id.startsWith('notif-')),
    ]);
  };

  useEffect(() => {
    if (!actorUserId) {
      setExchangeRequests([]);
      setConversations([]);
      setNotifications([]);
      setActiveConversationId('');
      return;
    }
    void loadExchangeRequests();
    void loadConversations();
    void loadNotifications();
  }, [actorUserId, offers]);

  useEffect(() => {
    if (!supabase || !actorUserId) return;
    const channel = supabase.channel('coris-member-private-activity-' + actorUserId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'exchange_requests' }, () => {
        void loadExchangeRequests();
        void loadNotifications();
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => {
        void loadConversations();
        void loadNotifications();
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'conversation_members' }, () => { void loadConversations(); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + actorUserId }, () => { void loadNotifications(); })
      .subscribe((status, error) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Canal Realtime CORIS indisponible:', status, error?.message || '');
        }
      });
    return () => { void supabase.removeChannel(channel); };
  }, [actorUserId, offers]);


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

  const handleLogout = () => {
    if (supabase) void supabase.auth.signOut();
    setCurrentUser(null);
    setFavoritesMode(false);
    setSelectedOfferId(null);
    setPreselectedMode(null);
    setSelectedTxId(null);
    setActiveModule('dashboard');
    setLogoutBannerVisible(false);
  };

  // Les visiteurs sont redirigés vers l'écran de connexion.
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
    if (supabase && !id.startsWith('notif-')) {
      void supabase.from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', id).eq('user_id', actorUserId);
    }
  };

  const handleMarkAllNotificationsRead = () => {
    if (!actorUserId) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (supabase) {
      void supabase.from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('user_id', actorUserId).is('read_at', null);
    }
  };

  // La messagerie interne reste strictement distincte des demandes officielles et des transactions.
  const handleContactAuthor = async (offer: Offer, _selectedOption?: WantedOption) => {
    if (!actorUserId || !supabase) {
      setActiveModule('account');
      return;
    }
    if (offer.authorId === actorUserId) return;
    const { data, error } = await supabase.rpc('open_offer_conversation', { p_offer_id: offer.id });
    if (error || !data) {
      console.error('Ouverture de la conversation impossible:', error?.message);
      return;
    }
    await loadConversations();
    setActiveConversationId(data as string);
    setActiveModule('messaging');
  };

  const handleCreateExchangeRequest = async (params: {
    offer: Offer;
    selectedOption: WantedOption;
    proposedPaymentMethod: string;
    message?: string;
  }): Promise<{ ok: boolean; reason?: string; request?: ExchangeRequest }> => {
    if (!actorUserId || !supabase) return { ok: false, reason: 'Connectez-vous à votre compte CORIS REACTOR.' };
    if (params.offer.authorId === actorUserId) return { ok: false, reason: 'Vous ne pouvez pas demander votre propre annonce.' };
    const { data, error } = await supabase.rpc('create_exchange_request', {
      p_offer_id: params.offer.id,
      p_wanted_option_id: params.selectedOption.id,
      p_message: params.message?.trim() || null,
      p_proposed_payment_method: params.proposedPaymentMethod?.trim() || null,
    });
    if (error || !data) return { ok: false, reason: error?.message || 'La demande n’a pas pu être enregistrée.' };
    await loadExchangeRequests();
    return { ok: true };
  };

  const handleAcceptExchangeRequest = async (
    requestId: string
  ): Promise<{ ok: boolean; reason?: string; transactionId?: string }> => {
    if (!actorUserId || !supabase) {
      return { ok: false, reason: 'Session membre requise pour accepter une demande.' };
    }
    const targetRequest = exchangeRequests.find((r) => r.id === requestId);
    if (!targetRequest) return { ok: false, reason: 'Demande introuvable.' };
    const { data: transactionId, error } = await supabase.rpc('accept_exchange_request', {
      p_request_id: requestId,
    });
    if (error || !transactionId) {
      return { ok: false, reason: error?.message || 'La demande n’a pas pu être acceptée.' };
    }
    setOffers((prev) => prev.map((offer) =>
      offer.id === targetRequest.offerId ? { ...offer, status: 'paused' } : offer
    ));
    await loadExchangeRequests();
    await loadConversations();
    return { ok: true, transactionId: transactionId as string };
  };

  const handleRejectExchangeRequest = async (requestId: string, reason?: string) => {
    if (!actorUserId || !supabase) return;
    const { error } = await supabase.rpc('respond_exchange_request', {
      p_request_id: requestId, p_decision: 'rejected', p_reason: reason || null,
    });
    if (error) { console.error('Refus de la demande impossible:', error.message); return; }
    await loadExchangeRequests();
  };

  const handleCancelExchangeRequest = async (requestId: string) => {
    if (!actorUserId || !supabase) return;
    const { error } = await supabase.rpc('respond_exchange_request', {
      p_request_id: requestId, p_decision: 'cancelled', p_reason: null,
    });
    if (error) { console.error('Annulation de la demande impossible:', error.message); return; }
    await loadExchangeRequests();
  };

  const handleCreateOffer = async (newOffer: Offer): Promise<void> => {
    if (!supabase || !currentUser?.authUserId) {
      throw new Error('Votre session membre Supabase est indisponible. Reconnectez-vous puis réessayez.');
    }

    const { data: assets, error: assetsError } = await supabase
      .from('assets')
      .select('id, partner_id, symbol, name, network, partner:partners(name)')
      .eq('is_active', true);
    if (assetsError) throw new Error('Impossible de charger le catalogue des actifs : ' + assetsError.message);

    const resolveAssetId = (leg: Offer['available']): string => {
      const partnerName = leg.partnerId
        ? leg.category === 'Reactor' ? 'REACTOR'
          : leg.category === 'MLC' ? 'MLC'
          : leg.displayLabel
        : null;
      const symbol = leg.category === 'Reactor' ? 'RCT'
        : leg.category === 'MLC' ? 'MLC'
        : leg.category === 'USDT' ? 'USDT'
        : leg.category === 'USDC' ? 'USDC'
        : leg.category === 'Fiat' ? leg.unit
        : leg.confirmedSymbol || null;
      const match = (assets || []).find((asset: any) => {
        if (partnerName) {
          return asset.partner?.name === partnerName
            && (symbol ? String(asset.symbol || '').toUpperCase() === symbol.toUpperCase() : !asset.symbol)
            && (asset.network || null) === (leg.network || null);
        }
        return String(asset.symbol || '').toUpperCase() === String(symbol || '').toUpperCase()
          && (asset.network || null) === (leg.network || null);
      });
      if (!match) {
        throw new Error('L’actif ' + leg.displayLabel + ' n’est pas encore configuré dans le catalogue CORIS. Choisissez un actif disponible.');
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
    await loadMarketplaceOffers();
  };

  const handleToggleOfferStatus = async (offerId: string) => {
    if (!supabase || !actorUserId) return;
    const target = offers.find((o) => o.id === offerId);
    if (!target || !isOfferOwnedByUser(target, actorUserId)) return;
    if (target.status !== 'active' && !canReactivateOffer(target, transactions, actorUserId).allowed) return;
    const nextStatus = target.status === 'active' ? 'paused' : 'active';
    const { error } = await supabase.from('offers')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', offerId).eq('owner_id', actorUserId);
    if (error) {
      console.error('Modification du statut de l’annonce impossible:', error.message);
      return;
    }
    await loadMarketplaceOffers();
  };

  const handleUpdateOffer = async (offerId: string, patch: Partial<Offer>) => {
    if (!supabase || !actorUserId) return;
    const target = offers.find((o) => o.id === offerId);
    if (!target || !canUpdateOffer(target, transactions, actorUserId).allowed) return;

    const { data: assets, error: assetsError } = await supabase
      .from('assets').select('id, symbol, name, network, partner:partners(name)').eq('is_active', true);
    if (assetsError) {
      console.error('Catalogue indisponible pour modifier l’annonce:', assetsError.message);
      return;
    }
    const resolveAssetId = (leg: OfferAssetLeg): string => {
      const partnerName = leg.partnerId
        ? leg.category === 'Reactor' ? 'REACTOR'
          : leg.category === 'MLC' ? 'MLC'
          : leg.displayLabel
        : null;
      const symbol = leg.category === 'Reactor' ? 'RCT'
        : leg.category === 'MLC' ? 'MLC'
        : leg.category === 'USDT' ? 'USDT'
        : leg.category === 'USDC' ? 'USDC'
        : leg.category === 'Fiat' ? leg.unit
        : leg.confirmedSymbol || null;
      const match = (assets || []).find((asset: any) => partnerName
        ? asset.partner?.name === partnerName
          && (symbol ? String(asset.symbol || '').toUpperCase() === symbol.toUpperCase() : !asset.symbol)
          && (asset.network || null) === (leg.network || null)
        : String(asset.symbol || '').toUpperCase() === String(symbol || '').toUpperCase()
          && (asset.network || null) === (leg.network || null));
      if (!match) throw new Error('Actif introuvable dans le catalogue CORIS : ' + leg.displayLabel);
      return match.id;
    };

    const parentPatch: Record<string, unknown> = {};
    if (patch.available?.amount !== undefined) parentPatch.available_amount = patch.available.amount;
    if (patch.terms !== undefined) {
      parentPatch.terms = patch.terms;
      parentPatch.description = patch.terms;
    }
    if (Object.keys(parentPatch).length > 0) {
      const { error } = await supabase.from('offers').update({
        ...parentPatch, updated_at: new Date().toISOString(),
      }).eq('id', offerId).eq('owner_id', actorUserId);
      if (error) {
        console.error('Modification de l’annonce impossible:', error.message);
        return;
      }
    }

    if (patch.wantedOptions) {
      const wantedRows = patch.wantedOptions.map((option) => ({
        offer_id: offerId, wanted_asset: resolveAssetId(option), wanted_amount: option.amount,
      }));
      const { error: deleteError } = await supabase.from('offer_wanted_options').delete().eq('offer_id', offerId);
      if (deleteError) {
        console.error('Impossible de remplacer les options recherchées:', deleteError.message);
        return;
      }
      const { error: insertError } = await supabase.from('offer_wanted_options').insert(wantedRows);
      if (insertError) {
        console.error('Impossible d’enregistrer les options recherchées:', insertError.message);
        return;
      }
    }

    if (patch.paymentMethods) {
      const { error: deleteError } = await supabase.from('offer_transfer_methods').delete().eq('offer_id', offerId);
      if (deleteError) {
        console.error('Impossible de remplacer les moyens de transfert:', deleteError.message);
        return;
      }
      const methodRows = patch.paymentMethods.map((method) => ({
        offer_id: offerId, method_name: method, private_details: null,
      }));
      if (methodRows.length > 0) {
        const { error: insertError } = await supabase.from('offer_transfer_methods').insert(methodRows);
        if (insertError) {
          console.error('Impossible d’enregistrer les moyens de transfert:', insertError.message);
          return;
        }
      }
    }
    await loadMarketplaceOffers();
  };

  const handleDeleteOffer = async (offerId: string) => {
    if (!supabase || !actorUserId) return;
    const target = offers.find((o) => o.id === offerId);
    if (!target || !canDeleteOffer(target, transactions, actorUserId).allowed) return;
    const { error } = await supabase.from('offers').delete()
      .eq('id', offerId).eq('owner_id', actorUserId);
    if (error) {
      console.error('Suppression de l’annonce impossible:', error.message);
      return;
    }
    await loadMarketplaceOffers();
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
  };

  const handleSendMessage = async (convId: string, content: string) => {
    if (!actorUserId || !supabase || !content.trim()) return;
    const { error } = await supabase.rpc('send_conversation_message', {
      p_conversation_id: convId,
      p_content: content.trim(),
    });
    if (error) {
      console.error('Envoi du message impossible:', error.message);
      return;
    }
    await loadConversations();
  };

  const handleTestEmail = async (): Promise<{ ok: boolean; message: string }> => {
    if (!supabase) return { ok: false, message: 'Connexion Supabase indisponible.' };
    const { data, error } = await supabase.functions.invoke('test-email', { method: 'POST' });
    if (error) {
      console.error('Test e-mail CORIS impossible:', error.message);
      return { ok: false, message: 'Échec du test : ' + error.message };
    }
    if (!data?.success) return { ok: false, message: data?.error || 'Resend n’a pas accepté le message.' };
    return { ok: true, message: 'E-mail accepté par Resend. Consultez la boîte de réception de ' + (currentUser?.email || 'votre compte') + ' (et les courriers indésirables).' };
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
            <>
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
            {offersLoading && <p className="text-xs text-slate-400">Chargement des annonces du marché…</p>}
            {offersLoadError && <p role="alert" className="text-xs text-rose-300">{offersLoadError}</p>}
            </>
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
                onLogout={handleLogout}
                onTestEmail={handleTestEmail}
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
