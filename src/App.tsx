import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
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
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { usePushNotifications } from './hooks/usePushNotifications';
import { cleanupPushOnLogout } from './utils/pushNotifications';
import { supabase } from './lib/supabase';
import { formatNumber, PROTECTED_OFFER_CONTACT_DISPLAY } from './data/demoData';
import { PARTNERS_CATALOG } from './data/partnersCatalog';
import { useTranslation } from './i18n/useTranslation';
import {
  createCoalescedAsyncRunner,
  mapDatabaseNotificationRow,
  mergePersistedNotifications,
  sortConversationsByNewest,
  type DatabaseNotificationRow,
} from './utils/realtimeHelpers';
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
    available, wantedOptions, country: row.country, paymentMethods: (row.transferMethods || []).map((method: any) => method.method_name).filter(Boolean),
    transactionMode: row.mode === 'optional_escrow' ? 'escrow_optional' : 'p2p_direct',
    preferredIntermediaryId: row.preferred_intermediary_id || undefined,
    terms: row.terms || row.description || '', contactDisplay: PROTECTED_OFFER_CONTACT_DISPLAY,
    whatsappContactEnabled: row.whatsapp_contact_enabled === true,
    status: row.status === 'active' ? 'active' : row.status === 'paused' ? 'paused' : 'closed',
    createdAt: row.created_at, expiresAt: row.expires_at || undefined,
    validUntil: row.expires_at || undefined, requestsCount: 0, isDemo: false,
  };
}

const IS_DEV = Boolean(import.meta.env?.DEV);

const OFFER_SELECT_COLUMNS =
  'id, owner_id, available_amount, country, city, mode, description, terms, status, whatsapp_contact_enabled, preferred_intermediary_id, created_at, expires_at, ' +
  'available:assets!offers_available_asset_fkey(id, partner_id, symbol, name, asset_type, category, network, partner:partners!assets_partner_id_fkey(name)), ' +
  'wantedOptions:offer_wanted_options!offer_wanted_options_offer_id_fkey(id, wanted_amount, asset:assets!offer_wanted_options_wanted_asset_fkey(id, partner_id, symbol, name, asset_type, category, network, partner:partners!assets_partner_id_fkey(name)))';

export default function App() {
  const { t } = useTranslation();
  const [activeModule, setActiveModule] = useState<ModuleId>('marketplace');
  const [, setLogoutBannerVisible] = useState(false);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [logoutInProgress, setLogoutInProgress] = useState(false);
  const logoutPromiseRef = useRef<Promise<void> | null>(null);

  // L'identité membre provient exclusivement de Supabase Auth.
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  // Aucune donnée fictive n'est injectée dans les espaces membres.
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [myOwnedOffers, setMyOwnedOffers] = useState<Offer[]>([]);
  const [offersLoading, setOffersLoading] = useState(true);
  const [offersLoadError, setOffersLoadError] = useState('');
  const [exchangeRequests, setExchangeRequests] = useState<ExchangeRequest[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [intermediaries, setIntermediaries] = useState<Intermediary[]>([]);
  const [intermediariesLoading, setIntermediariesLoading] = useState(true);
  const [intermediariesError, setIntermediariesError] = useState('');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Annuaire public : uniquement les colonnes publiques de la table intermediaries.
  // Les coordonnées et notes de intermediary_admin_details ne sont jamais chargées ici.
  useEffect(() => {
    if (!supabase) {
      setIntermediariesLoading(false);
      setIntermediariesError('Connexion à la base de données indisponible.');
      return;
    }
    let cancelled = false;
    void (async () => {
      const { data, error } = await supabase
        .from('intermediaries')
        .select('id, display_name, country, description, is_active, legal_custody_authorized, legal_authorization_verified, legal_auth_reference_present, commission_type, commission_value, commission_currency, adminDetails:intermediary_admin_details(moderator_status)')
        .limit(200);
      if (cancelled) return;
      if (error) {
        console.error('Chargement de l’annuaire public des modérateurs impossible:', error.message);
        setIntermediaries([]);
        setIntermediariesError('Impossible de charger les modérateurs pour le moment.');
      } else {
        setIntermediaries((data ?? []).map((row: any) => ({
          id: row.id,
          fullName: row.display_name,
          country: row.country,
          city: '',
          coveredCountries: row.country ? [row.country] : [],
          active: row.is_active === true,
          moderatorStatus: (Array.isArray(row.adminDetails) ? row.adminDetails[0]?.moderator_status : row.adminDetails?.moderator_status) || undefined,
          legalCustodyAuthorized: row.legal_custody_authorized === true,
          legalAuthorizationVerified: row.legal_authorization_verified === true,
          hasLegalAuthReference: row.legal_auth_reference_present === true,
          commissionType: row.commission_type || undefined,
          commissionValue: row.commission_value == null ? null : Number(row.commission_value),
          commissionCurrency: row.commission_currency || undefined,
          roleScopeDescription: row.description || 'Modérateur de coordination CORIS REACTOR.',
          languages: [],
          completedCoordinations: 0,
          isDemo: false,
        })));
        setIntermediariesError('');
      }
      setIntermediariesLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!supabase) {
      setSessionLoading(false);
      return;
    }
    const client = supabase;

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
        if (session.access_token) {
          try {
            await client.realtime.setAuth(session.access_token);
          } catch (realtimeAuthError) {
            if (IS_DEV) {
              console.warn('[CORIS Realtime] Impossible de synchroniser le jeton Auth Realtime:', realtimeAuthError);
            }
          }
        }

        const { data, error } = await client
          .from('profiles')
          .select('id, display_name, country, city, role, completed_exchanges, contact_privacy, avatar_url, created_at')
          .eq('id', session.user.id)
          .maybeSingle();

        if (!active || taskId !== latestSessionTask) return;
        void client.from('profiles')
          .update({ last_seen_at: new Date().toISOString() })
          .eq('id', session.user.id);

        if (error) {
          // Une erreur de lecture du profil ne doit pas annuler une session Auth valide.
          console.error('Impossible de charger le profil membre:', error.message);
        }

        let privateContact: { phone?: string; verification_status?: string | null } | null = null;
        const privateContactResult = await client
          .from('private_contacts')
          .select('phone, verification_status')
          .eq('user_id', session.user.id)
          .maybeSingle();
        if (privateContactResult.error) {
          // Compatibilité avec le projet Supabase avant exécution de la migration OTP.
          const fallbackContact = await client
            .from('private_contacts')
            .select('phone')
            .eq('user_id', session.user.id)
            .maybeSingle();
          privateContact = fallbackContact.data;
        } else {
          privateContact = privateContactResult.data;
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
          phone: privateContact?.phone || '',
          isAnonymous: Boolean(session.user.is_anonymous),
          country: data?.country || (typeof session.user.user_metadata?.country === 'string' ? session.user.user_metadata.country : ''),
          city: data?.city || '',
          role: data?.role === 'admin' ? 'admin' : data?.role === 'intermediary' ? 'intermediary' : 'member',
          verificationStatus: privateContact?.verification_status === 'verified' ? 'verified' : privateContact?.verification_status === 'grandfathered' ? 'grandfathered' : privateContact?.verification_status === 'pending' ? 'pending' : 'unverified',
          avatarUrl: data?.avatar_url || undefined,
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

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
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

  useEffect(() => {
    if (!supabase) return;
    let lastActivityWrite = 0;
    const markMemberActivity = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastActivityWrite < 60_000) return;
      lastActivityWrite = now;
      void supabase.auth.getSession().then(({ data }) => {
        const userId = data.session?.user?.id;
        if (!userId) return;
        void supabase.from('profiles')
          .update({ last_seen_at: new Date(now).toISOString() })
          .eq('id', userId);
      });
    };
    window.addEventListener('pointerdown', markMemberActivity, { passive: true });
    window.addEventListener('keydown', markMemberActivity);
    window.addEventListener('focus', markMemberActivity);
    document.addEventListener('visibilitychange', markMemberActivity);
    return () => {
      window.removeEventListener('pointerdown', markMemberActivity);
      window.removeEventListener('keydown', markMemberActivity);
      window.removeEventListener('focus', markMemberActivity);
      document.removeEventListener('visibilitychange', markMemberActivity);
    };
  }, []);

  const marketplaceLoadSeqRef = useRef(0);
  const marketplaceChannelTeardownRef = useRef<Promise<unknown>>(Promise.resolve());

  // Le marché charge les annonces réelles enregistrées dans Supabase.
  const loadMarketplaceOffers = useCallback(async () => {
    if (!supabase) { setOffersLoadError('Connexion à la base de données indisponible.'); setOffersLoading(false); return; }
    const seq = ++marketplaceLoadSeqRef.current;
    // Le marché public ne doit dépendre ni du compte connecté ni d'un filtre OR multiple.
    // La politique RLS offers_visible_or_owner_read masque déjà les annonces expirées.
    const { data, error } = await supabase
      .from('offers')
      .select(OFFER_SELECT_COLUMNS)
      .eq('status', 'active')
      .eq('whatsapp_contact_enabled', true)
      .order('created_at', { ascending: false });
    if (seq !== marketplaceLoadSeqRef.current) return;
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
      if (seq !== marketplaceLoadSeqRef.current) return;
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
  }, []);

  const reloadMarketplaceOffers = useMemo(
    () => createCoalescedAsyncRunner(loadMarketplaceOffers),
    [loadMarketplaceOffers]
  );

  useEffect(() => {
    void reloadMarketplaceOffers();
    if (!supabase) return;
    const client = supabase;
    let disposed = false;
    let activeChannel: RealtimeChannel | null = null;

    void (async () => {
      await marketplaceChannelTeardownRef.current;
      if (disposed) return;

      const lingering = client.getChannels().filter(
        (ch) => ch.topic === 'realtime:coris-marketplace-live'
      );
      if (lingering.length > 0) {
        await Promise.all(lingering.map((ch) => client.removeChannel(ch)));
      }
      if (disposed) return;

      const channel = client.channel('coris-marketplace-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'offers' }, (payload) => {
          if (IS_DEV) {
            console.debug('[CORIS Realtime][offers]', payload.eventType, (payload.new as any)?.id || (payload.old as any)?.id || '');
          }
          void reloadMarketplaceOffers();
        })
        .subscribe((status, error) => {
          if (disposed) return;
          if (IS_DEV) {
            console.info('[CORIS Realtime][offers] Statut canal coris-marketplace-live:', status, error?.message || '');
          }
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.error('Canal Realtime marché CORIS indisponible:', status, error?.message || '');
          }
        });

      activeChannel = channel;
    })();

    return () => {
      disposed = true;
      if (activeChannel) {
        const ch = activeChannel;
        activeChannel = null;
        marketplaceChannelTeardownRef.current = client.removeChannel(ch).catch((err) => {
          if (IS_DEV) console.warn('[CORIS Realtime] Nettoyage canal marché:', err);
        });
      }
    };
  }, [reloadMarketplaceOffers]);

  // Après une connexion réussie, relire explicitement la session et construire l'identité membre.
  // Cela évite de dépendre uniquement de l'événement SIGNED_IN pour mettre à jour l'interface.
  const handleAuthenticated = async () => {
    if (!supabase) return;
    if (logoutPromiseRef.current) {
      await logoutPromiseRef.current;
    }
    setSessionLoading(true);
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    const session = sessionData.session;
    if (sessionError || !session) {
      console.error('Session Supabase indisponible après connexion:', sessionError?.message);
      setSessionLoading(false);
      return;
    }

    if (session.access_token) {
      try {
        await supabase.realtime.setAuth(session.access_token);
      } catch (realtimeAuthError) {
        if (IS_DEV) {
          console.warn('[CORIS Realtime] Impossible de synchroniser le jeton Auth après connexion:', realtimeAuthError);
        }
      }
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, country, city, role, completed_exchanges, contact_privacy, avatar_url, created_at')
      .eq('id', session.user.id)
      .maybeSingle();
    if (error) {
      console.error('Profil membre indisponible après connexion:', error.message);
    }

    let privateContact: { phone?: string; verification_status?: string | null } | null = null;
    const privateContactResult = await supabase
      .from('private_contacts')
      .select('phone, verification_status')
      .eq('user_id', session.user.id)
      .maybeSingle();
    if (privateContactResult.error) {
      // Compatibilité avec le projet Supabase avant exécution de la migration OTP.
      const fallbackContact = await supabase
        .from('private_contacts')
        .select('phone')
        .eq('user_id', session.user.id)
        .maybeSingle();
      privateContact = fallbackContact.data;
    } else {
      privateContact = privateContactResult.data;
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
      phone: privateContact?.phone || '',
      isAnonymous: Boolean(session.user.is_anonymous),
      country: data?.country || (typeof session.user.user_metadata?.country === 'string' ? session.user.user_metadata.country : ''),
      city: data?.city || '',
      role: data?.role === 'admin' ? 'admin' : data?.role === 'intermediary' ? 'intermediary' : 'member',
      verificationStatus: privateContact?.verification_status === 'verified' ? 'verified' : privateContact?.verification_status === 'grandfathered' ? 'grandfathered' : privateContact?.verification_status === 'pending' ? 'pending' : 'unverified',
          avatarUrl: data?.avatar_url || undefined,
      kycLevel: 'Non vérifié (déclaratif)',
      joinedAt: createdAt.toLocaleDateString('fr-FR'),
      completedExchanges: data?.completed_exchanges || 0,
      preferredLanguage: 'fr',
      contactPrivacy: data?.contact_privacy === 'internal_only' ? 'internal_only' : 'accepted_transaction_only',
      bio: '',
      isDemo: false,
    });
    setSessionLoading(false);
    setActiveModule('marketplace');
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
  const pushState = usePushNotifications({ actorUserId, supabase });

  // Références synchronisées à chaque rendu pour éviter toute fermeture obsolète (stale closure)
  // dans les chargeurs asynchrones et les callbacks Realtime.
  const actorUserIdRef = useRef<string | null>(actorUserId);
  actorUserIdRef.current = actorUserId;

  const currentUserRef = useRef<UserProfile | null>(currentUser);
  currentUserRef.current = currentUser;

  const offersRef = useRef<Offer[]>(offers);
  offersRef.current = offers;

  // Charge toutes les annonces du membre indépendamment des filtres du marché public.
  const myOffersLoadSeqRef = useRef(0);
  const loadMyOwnedOffers = useCallback(async () => {
    const targetUserId = actorUserIdRef.current;
    if (!supabase || !targetUserId) {
      setMyOwnedOffers([]);
      return;
    }
    const seq = ++myOffersLoadSeqRef.current;
    const { data, error } = await supabase
      .from('offers')
      .select(OFFER_SELECT_COLUMNS)
      .eq('owner_id', targetUserId)
      .order('created_at', { ascending: false });
    if (seq !== myOffersLoadSeqRef.current || actorUserIdRef.current !== targetUserId) return;
    if (error) {
      console.error('Chargement de l’historique personnel impossible:', error.message);
      return;
    }
    const rows = data || [];
    const offerIds = rows.map((row: any) => row.id);
    let transferMethods: any[] = [];
    if (offerIds.length > 0) {
      const { data: methodRows, error: methodsError } = await supabase
        .from('offer_transfer_methods')
        .select('offer_id, method_name')
        .in('offer_id', offerIds);
      if (seq !== myOffersLoadSeqRef.current || actorUserIdRef.current !== targetUserId) return;
      if (methodsError) {
        console.warn('Moyens de transfert des annonces indisponibles:', methodsError.message);
      } else {
        transferMethods = methodRows || [];
      }
    }
    const methodsByOffer = new Map<string, string[]>();
    for (const method of transferMethods) {
      const existing = methodsByOffer.get(method.offer_id) || [];
      existing.push(method.method_name);
      methodsByOffer.set(method.offer_id, existing);
    }
    const member = currentUserRef.current;
    setMyOwnedOffers(rows.map((row: any) => mapDatabaseOffer({
      ...row,
      owner: {
        display_name: member?.fullName || 'Vous',
        country: member?.country || row.country,
        completed_exchanges: member?.completedExchanges || 0,
      },
      transferMethods: (methodsByOffer.get(row.id) || []).map((method_name) => ({ method_name })),
    })));
  }, []);

  useEffect(() => {
    void loadMyOwnedOffers();
  }, [actorUserId, loadMyOwnedOffers]);

  const memberOffers = useMemo(() => {
    const merged = new Map(offers.map((offer) => [offer.id, offer]));
    for (const offer of myOwnedOffers) merged.set(offer.id, offer);
    return Array.from(merged.values());
  }, [offers, myOwnedOffers]);

  const requestsLoadSeqRef = useRef(0);
  const conversationsLoadSeqRef = useRef(0);
  const notificationsLoadSeqRef = useRef(0);
  const privateChannelTeardownRef = useRef<Promise<unknown>>(Promise.resolve());
  const prevActorIdRef = useRef<string | null>(null);
  const lastSyncedOffersRef = useRef<Offer[]>(offers);

  const loadExchangeRequests = useCallback(async () => {
    const targetUserId = actorUserIdRef.current;
    if (!supabase || !targetUserId) {
      setExchangeRequests([]);
      return;
    }
    const seq = ++requestsLoadSeqRef.current;
    const { data, error } = await supabase
      .from('exchange_requests')
      .select('id, offer_id, wanted_option_id, requester_id, message, proposed_payment_method, status, created_at, updated_at')
      .order('created_at', { ascending: false });
    if (seq !== requestsLoadSeqRef.current || actorUserIdRef.current !== targetUserId) return;
    if (error) {
      console.error('Chargement des demandes impossible:', error.message);
      return;
    }

    const rows = data || [];
    const offerMap = new Map(offersRef.current.map((item) => [item.id, item]));
    const missingOfferIds = Array.from(
      new Set(
        rows
          .map((row: any) => row.offer_id)
          .filter((offerId: string | null | undefined): offerId is string =>
            Boolean(offerId && !offerMap.has(offerId))
          )
      )
    );

    if (missingOfferIds.length > 0) {
      const { data: missingOffersData, error: missingOffersError } = await supabase
        .from('offers')
        .select(OFFER_SELECT_COLUMNS)
        .in('id', missingOfferIds);
      if (seq !== requestsLoadSeqRef.current || actorUserIdRef.current !== targetUserId) return;
      if (missingOffersError) {
        if (IS_DEV) {
          console.warn('[CORIS Realtime] Chargement complémentaire des annonces liées impossible:', missingOffersError.message);
        }
      } else if (missingOffersData && missingOffersData.length > 0) {
        const missingOwnerIds = Array.from(
          new Set(missingOffersData.map((row: any) => row.owner_id).filter(Boolean))
        );
        const { data: missingOwnersData } = missingOwnerIds.length
          ? await supabase
              .from('public_member_profiles')
              .select('id, display_name, country, completed_exchanges')
              .in('id', missingOwnerIds)
          : { data: [] };
        if (seq !== requestsLoadSeqRef.current || actorUserIdRef.current !== targetUserId) return;
        const missingOwnerMap = new Map(
          (missingOwnersData || []).map((owner: any) => [owner.id, owner])
        );
        for (const rawOffer of missingOffersData as any[]) {
          const mappedOffer = mapDatabaseOffer({
            ...rawOffer,
            owner: missingOwnerMap.get(rawOffer.owner_id) || null,
          });
          offerMap.set(mappedOffer.id, mappedOffer);
        }
      }
    }

    const memberIds = Array.from(new Set(rows.map((r: any) => r.requester_id).filter(Boolean)));
    const { data: publicRows, error: publicError } = memberIds.length
      ? await supabase.from('public_member_profiles').select('id, display_name, country').in('id', memberIds)
      : { data: [], error: null };
    if (seq !== requestsLoadSeqRef.current || actorUserIdRef.current !== targetUserId) return;
    if (publicError) console.error('Profils des demandeurs indisponibles:', publicError.message);

    const publicMap = new Map((publicRows || []).map((p: any) => [p.id, p]));
    const mapped: ExchangeRequest[] = rows.flatMap((row: any) => {
      const offer = offerMap.get(row.offer_id);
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
    if (IS_DEV) {
      console.debug('[CORIS Realtime] Demandes d’échange chargées:', mapped.length);
    }
  }, []);

  const loadConversations = useCallback(async () => {
    const targetUserId = actorUserIdRef.current;
    if (!supabase || !targetUserId) {
      setConversations([]);
      return;
    }
    const seq = ++conversationsLoadSeqRef.current;
    const { data: ownMemberships, error: membershipError } = await supabase
      .from('conversation_members').select('conversation_id').eq('user_id', targetUserId);
    if (seq !== conversationsLoadSeqRef.current || actorUserIdRef.current !== targetUserId) return;
    if (membershipError) {
      console.error('Chargement des conversations impossible:', membershipError.message);
      return;
    }
    const conversationIds = Array.from(new Set((ownMemberships || []).map((m: any) => m.conversation_id)));
    if (!conversationIds.length) {
      setConversations([]);
      setActiveConversationId('');
      return;
    }

    const [{ data: conversationRows, error: conversationsError }, { data: memberRows, error: membersError }, { data: messageRows, error: messagesError }] = await Promise.all([
      supabase.from('conversations').select('id, offer_id, transaction_id, created_at').in('id', conversationIds),
      supabase.from('conversation_members').select('conversation_id, user_id').in('conversation_id', conversationIds),
      supabase.from('messages').select('id, conversation_id, sender_id, content, created_at').in('conversation_id', conversationIds).order('created_at', { ascending: true }),
    ]);
    if (seq !== conversationsLoadSeqRef.current || actorUserIdRef.current !== targetUserId) return;
    if (conversationsError || membersError || messagesError) {
      console.error('Lecture des conversations/messages impossible:', conversationsError?.message || membersError?.message || messagesError?.message);
      return;
    }
    const peerIds = Array.from(new Set((memberRows || []).map((m: any) => m.user_id).filter((id: string) => id !== targetUserId)));
    const { data: profiles, error: profilesError } = peerIds.length
      ? await supabase.from('public_member_profiles').select('id, display_name, country').in('id', peerIds)
      : { data: [], error: null };
    if (seq !== conversationsLoadSeqRef.current || actorUserIdRef.current !== targetUserId) return;
    if (profilesError) console.error('Profils publics des correspondants indisponibles:', profilesError.message);

    const profileMap = new Map((profiles || []).map((p: any) => [p.id, p]));
    const currentOffers = offersRef.current;
    const currentFullName = currentUserRef.current?.fullName || 'Vous';

    const sortableConversations = (conversationRows || []).map((conv: any) => {
      const peer = (memberRows || []).find((m: any) => m.conversation_id === conv.id && m.user_id !== targetUserId);
      const peerProfile = peer ? profileMap.get(peer.user_id) as any : null;
      const msgs = (messageRows || []).filter((m: any) => m.conversation_id === conv.id);
      const relatedOffer = currentOffers.find((o) => o.id === conv.offer_id);
      const latestIso = msgs.length ? msgs[msgs.length - 1].created_at : conv.created_at;
      const sortTimestampMs = Date.parse(latestIso) || 0;
      const conversation: Conversation = {
        id: conv.id,
        peerId: peer?.user_id,
        peerName: peerProfile?.display_name || relatedOffer?.authorName || 'Membre CORIS',
        peerCountry: peerProfile?.country || relatedOffer?.country || '',
        peerVerified: false,
        offerId: conv.offer_id || undefined,
        relatedReference: relatedOffer
          ? relatedOffer.id.slice(0, 8).toUpperCase()
          : conv.offer_id
            ? String(conv.offer_id).slice(0, 8).toUpperCase()
            : undefined,
        unreadCount: 0,
        lastMessageAt: new Date(latestIso).toLocaleString('fr-FR'),
        messages: msgs.map((m: any) => ({
          id: m.id,
          senderName: m.sender_id === targetUserId ? currentFullName : (peerProfile?.display_name || 'Membre CORIS'),
          isCurrentUser: m.sender_id === targetUserId,
          content: m.content,
          sentAt: new Date(m.created_at).toLocaleString('fr-FR'),
        })),
        isDemo: false,
      };
      return { conversation, sortTimestampMs };
    });

    const mapped = sortConversationsByNewest(sortableConversations);
    setConversations(mapped);
    setActiveConversationId((prev) =>
      prev && !mapped.some((c) => c.id === prev) ? '' : prev
    );
    if (IS_DEV) {
      console.debug('[CORIS Realtime] Conversations chargées:', mapped.length);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    const targetUserId = actorUserIdRef.current;
    if (!supabase || !targetUserId) {
      setNotifications([]);
      return;
    }
    const seq = ++notificationsLoadSeqRef.current;
    const { data, error } = await supabase
      .from('notifications')
      .select('id, title, body, notification_type, related_id, read_at, created_at')
      .eq('user_id', targetUserId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (seq !== notificationsLoadSeqRef.current || actorUserIdRef.current !== targetUserId) return;
    if (error) {
      console.error('Chargement des notifications impossible:', error.message);
      return;
    }
    const persisted = ((data || []) as DatabaseNotificationRow[]).map(
      mapDatabaseNotificationRow
    );
    setNotifications((previous) =>
      mergePersistedNotifications(persisted, previous)
    );
    if (IS_DEV) {
      console.debug(
        '[CORIS Realtime] Notifications chargées:',
        persisted.length,
        'non lues:',
        persisted.filter((n) => !n.read).length
      );
    }
  }, []);

  const reloadExchangeRequests = useMemo(
    () => createCoalescedAsyncRunner(loadExchangeRequests),
    [loadExchangeRequests]
  );
  const reloadConversations = useMemo(
    () => createCoalescedAsyncRunner(loadConversations),
    [loadConversations]
  );
  const reloadNotifications = useMemo(
    () => createCoalescedAsyncRunner(loadNotifications),
    [loadNotifications]
  );

  const loadersRef = useRef({
    reloadExchangeRequests,
    reloadConversations,
    reloadNotifications,
  });
  loadersRef.current = {
    reloadExchangeRequests,
    reloadConversations,
    reloadNotifications,
  };

  // 1. Chargement initial à la connexion + nettoyage lors de la déconnexion / changement de compte
  useEffect(() => {
    const prevActorId = prevActorIdRef.current;
    if (!actorUserId) {
      prevActorIdRef.current = null;
      lastSyncedOffersRef.current = offersRef.current;
      setExchangeRequests([]);
      setConversations([]);
      setNotifications([]);
      setActiveConversationId('');
      return;
    }

    if (prevActorId && prevActorId !== actorUserId) {
      setExchangeRequests([]);
      setConversations([]);
      setNotifications([]);
      setActiveConversationId('');
    }
    prevActorIdRef.current = actorUserId;
    lastSyncedOffersRef.current = offersRef.current;

    if (IS_DEV) {
      console.info('[CORIS Realtime] Chargement initial des notifications, demandes et conversations pour', actorUserId);
    }
    void loadersRef.current.reloadNotifications();
    void loadersRef.current.reloadExchangeRequests();
    void loadersRef.current.reloadConversations();
  }, [actorUserId]);

  // Navigation directe lors de l'ouverture depuis une notification Web Push
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const applyTargetModule = (candidate: string | null | undefined) => {
      if (
        candidate === 'dashboard' ||
        candidate === 'my-offers' ||
        candidate === 'transactions' ||
        candidate === 'menu'
      ) {
        if (candidate === 'menu') {
          setMenuRequestedSubView('notifications');
        }
        setActiveModule(candidate);
      }
    };

    const params = new URLSearchParams(window.location.search);
    const initialModule = params.get('module');
    if (initialModule) {
      applyTargetModule(initialModule);
      params.delete('module');
      const remaining = params.toString();
      const nextUrl = remaining
        ? `${window.location.pathname}?${remaining}`
        : window.location.pathname;
      window.history.replaceState({}, '', nextUrl);
    }

    if (!('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'CORIS_PUSH_NAVIGATE') {
        applyTargetModule(event.data?.module);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, []);

  // 2. Resynchronisation des libellés liés aux annonces uniquement lorsque la liste des annonces change
  // (sans jamais recharger les notifications ni recréer les abonnements Realtime)
  useEffect(() => {
    if (!actorUserId) return;
    if (lastSyncedOffersRef.current === offers) return;
    lastSyncedOffersRef.current = offers;
    void loadersRef.current.reloadExchangeRequests();
    void loadersRef.current.reloadConversations();
  }, [actorUserId, offers]);

  // 3. Abonnement Realtime privé stabilisé sur [actorUserId] uniquement
  useEffect(() => {
    if (!supabase || !actorUserId) return;
    const client = supabase;
    const subscribedUserId = actorUserId;
    const channelTopicName = 'coris-member-private-activity-' + subscribedUserId;
    let disposed = false;
    let activeChannel: RealtimeChannel | null = null;

    void (async () => {
      await privateChannelTeardownRef.current;
      if (disposed || actorUserIdRef.current !== subscribedUserId) return;

      const lingeringPrivateChannels = client.getChannels().filter((ch) =>
        ch.topic.startsWith('realtime:coris-member-private-activity-')
      );
      if (lingeringPrivateChannels.length > 0) {
        if (IS_DEV) {
          console.info('[CORIS Realtime] Nettoyage de canaux privés résiduels:', lingeringPrivateChannels.length);
        }
        await Promise.all(lingeringPrivateChannels.map((ch) => client.removeChannel(ch)));
      }
      if (disposed || actorUserIdRef.current !== subscribedUserId) return;

      const { data: sessionData } = await client.auth.getSession();
      if (sessionData.session?.access_token) {
        try {
          await client.realtime.setAuth(sessionData.session.access_token);
        } catch (realtimeAuthError) {
          if (IS_DEV) {
            console.warn('[CORIS Realtime] Échec setAuth avant souscription:', realtimeAuthError);
          }
        }
      }
      if (disposed || actorUserIdRef.current !== subscribedUserId) return;

      if (IS_DEV) {
        console.info('[CORIS Realtime] Souscription au canal privé:', channelTopicName);
      }

      const channel = client.channel(channelTopicName)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'exchange_requests' }, (payload) => {
          if (disposed || actorUserIdRef.current !== subscribedUserId) return;
          if (IS_DEV) {
            console.debug('[CORIS Realtime][exchange_requests]', payload.eventType, (payload.new as any)?.id || (payload.old as any)?.id || '');
          }
          void loadersRef.current.reloadExchangeRequests();
          void loadersRef.current.reloadNotifications();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (payload) => {
          if (disposed || actorUserIdRef.current !== subscribedUserId) return;
          if (IS_DEV) {
            console.debug('[CORIS Realtime][messages]', payload.eventType, (payload.new as any)?.id || (payload.old as any)?.id || '');
          }
          void loadersRef.current.reloadConversations();
          void loadersRef.current.reloadNotifications();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_members' }, (payload) => {
          if (disposed || actorUserIdRef.current !== subscribedUserId) return;
          if (IS_DEV) {
            console.debug('[CORIS Realtime][conversation_members]', payload.eventType, (payload.new as any)?.conversation_id || (payload.old as any)?.conversation_id || '');
          }
          void loadersRef.current.reloadConversations();
          void loadersRef.current.reloadNotifications();
        })
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: 'user_id=eq.' + subscribedUserId,
          },
          (payload) => {
            if (disposed || actorUserIdRef.current !== subscribedUserId) return;
            if (IS_DEV) {
              console.debug('[CORIS Realtime][notifications]', payload.eventType, (payload.new as any)?.id || (payload.old as any)?.id || '');
            }
            void loadersRef.current.reloadNotifications();
          }
        )
        .subscribe((status, error) => {
          if (disposed) return;
          if (IS_DEV) {
            console.info('[CORIS Realtime] Statut canal privé:', channelTopicName, status, error?.message || '');
          }
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            console.error('Canal Realtime CORIS indisponible:', status, error?.message || '');
          }
        });

      activeChannel = channel;
    })();

    return () => {
      disposed = true;
      if (IS_DEV) {
        console.info('[CORIS Realtime] Désabonnement propre du canal privé:', channelTopicName);
      }
      if (activeChannel) {
        const ch = activeChannel;
        activeChannel = null;
        privateChannelTeardownRef.current = client.removeChannel(ch).catch((err) => {
          if (IS_DEV) {
            console.warn('[CORIS Realtime] Erreur lors du retrait du canal privé:', err);
          }
        });
      }
    };
  }, [actorUserId]);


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
    if (module === 'messaging') {
      setActiveModule('marketplace');
      return;
    }
    if (!currentUser && ['publish', 'my-offers', 'transactions', 'menu'].includes(module)) {
      setActiveModule('account');
      return;
    }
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

  const handleLogout = async () => {
    if (logoutPromiseRef.current) {
      await logoutPromiseRef.current;
      return;
    }

    const client = supabase;
    setLogoutInProgress(true);
    setExchangeRequests([]);
    setConversations([]);
    setNotifications([]);
    setActiveConversationId('');
    setFavoritesMode(false);
    setSelectedOfferId(null);
    setPreselectedMode(null);
    setSelectedTxId(null);
    setLogoutBannerVisible(false);

    const runWithTimeout = async (
      operation: Promise<unknown>,
      timeoutMs: number
    ) => {
      let timerId: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          operation,
          new Promise<void>((resolve) => {
            timerId = setTimeout(resolve, timeoutMs);
          }),
        ]);
      } finally {
        if (timerId !== undefined) {
          clearTimeout(timerId);
        }
      }
    };

    const logoutTask = (async () => {
      try {
        await runWithTimeout(cleanupPushOnLogout(client), 2500);
        if (client) {
          let signedOutCleanly = false;
          try {
            await runWithTimeout(
              client.auth.signOut().then(() => {
                signedOutCleanly = true;
              }),
              2500
            );
          } catch {
            signedOutCleanly = false;
          }
          if (!signedOutCleanly) {
            await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
          }
        }
      } finally {
        setCurrentUser(null);
        setActiveModule('marketplace');
        setLogoutInProgress(false);
        logoutPromiseRef.current = null;
      }
    })();

    logoutPromiseRef.current = logoutTask;
    await logoutTask;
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
    await reloadExchangeRequests();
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
    await reloadExchangeRequests();
    await reloadConversations();
    return { ok: true, transactionId: transactionId as string };
  };

  const handleRejectExchangeRequest = async (requestId: string, reason?: string) => {
    if (!actorUserId || !supabase) return;
    const { error } = await supabase.rpc('respond_exchange_request', {
      p_request_id: requestId, p_decision: 'rejected', p_reason: reason || null,
    });
    if (error) { console.error('Refus de la demande impossible:', error.message); return; }
    await reloadExchangeRequests();
  };

  const handleCancelExchangeRequest = async (requestId: string) => {
    if (!actorUserId || !supabase) return;
    const { error } = await supabase.rpc('respond_exchange_request', {
      p_request_id: requestId, p_decision: 'cancelled', p_reason: null,
    });
    if (error) { console.error('Annulation de la demande impossible:', error.message); return; }
    await reloadExchangeRequests();
  };

  const handleCreateOffer = async (newOffer: Offer): Promise<void> => {
    if (!supabase || !currentUser?.authUserId) {
      throw new Error('Votre session membre Supabase est indisponible. Reconnectez-vous puis réessayez.');
    }

    const { data: whatsappContact, error: whatsappContactError } = await supabase
      .from('private_contacts')
      .select('phone, whatsapp_contact_consent')
      .eq('user_id', currentUser.authUserId)
      .maybeSingle();
    if (whatsappContactError) throw new Error('Impossible de vérifier votre autorisation WhatsApp : ' + whatsappContactError.message);
    const privatePhone = String(whatsappContact?.phone || '').trim();
    if (whatsappContact?.whatsapp_contact_consent !== true || !/^\+[1-9]\d{7,14}$/.test(privatePhone)) {
      throw new Error('Pour publier une annonce sur le marché, votre compte doit disposer d’un numéro WhatsApp et de votre autorisation de contact enregistrée à l’inscription.');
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
        preferred_intermediary_id: newOffer.preferredIntermediaryId || null,
        description: newOffer.terms,
        terms: newOffer.terms,
        whatsapp_contact_enabled: true,
        status: 'active',
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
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
    await Promise.all([reloadMarketplaceOffers(), loadMyOwnedOffers()]);
  };

  const handleToggleOfferStatus = async (offerId: string) => {
    if (!supabase || !actorUserId) return;
    const target = offers.find((o) => o.id === offerId) || myOwnedOffers.find((o) => o.id === offerId);
    if (!target || !isOfferOwnedByUser(target, actorUserId)) return;
    if (target.status !== 'active') {
      const reactivation = canReactivateOffer(target, transactions, actorUserId);
      if (!reactivation.allowed) {
        console.warn('Réactivation refusée:', reactivation.reason);
        window.alert(reactivation.reason || 'Cette annonce ne peut pas être réactivée pour le moment.');
        return;
      }
    }
    const nextStatus = target.status === 'active' ? 'paused' : 'active';
    const { data: updatedRows, error } = await supabase.from('offers')
      .update({
        status: nextStatus,
        updated_at: new Date().toISOString(),
        ...(nextStatus === 'active'
          ? { expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() }
          : {}),
      })
      .eq('id', offerId)
      .eq('owner_id', actorUserId)
      .select('id, status');
    if (error || !updatedRows?.length) {
      const message = error?.message || 'Aucune annonce correspondante n’a été mise à jour. Vérifiez votre session et vos droits.';
      console.error('Modification du statut de l’annonce impossible:', message);
      window.alert('Impossible de modifier cette annonce : ' + message);
      return;
    }
    await Promise.all([reloadMarketplaceOffers(), loadMyOwnedOffers()]);
  };

  const handleUpdateOffer = async (offerId: string, patch: Partial<Offer>) => {
    if (!supabase || !actorUserId) return;
    const target = offers.find((o) => o.id === offerId) || myOwnedOffers.find((o) => o.id === offerId);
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
    await reloadMarketplaceOffers();
  };

  const handleDeleteOffer = async (offerId: string) => {
    if (!supabase || !actorUserId) return;
    const target = offers.find((o) => o.id === offerId) || myOwnedOffers.find((o) => o.id === offerId);
    if (!target || !canDeleteOffer(target, transactions, actorUserId).allowed) return;
    const { error } = await supabase.from('offers')
      .update({ status: 'closed', updated_at: new Date().toISOString() })
      .eq('id', offerId).eq('owner_id', actorUserId);
    if (error) {
      console.error('Suppression de l’annonce impossible:', error.message);
      return;
    }
    await reloadMarketplaceOffers();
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
    await reloadConversations();
  };

  const handleContactWhatsApp = useCallback(async (offerId: string): Promise<{ ok: boolean; url?: string; message?: string }> => {
    if (!supabase) return { ok: false, message: 'Connexion Supabase indisponible.' };
    const { data, error } = await supabase.functions.invoke('offer-whatsapp-contact', {
      body: { offerId },
    });
    if (error) {
      console.error('Ouverture du contact WhatsApp impossible:', error.message);
      return { ok: false, message: 'Impossible d’ouvrir WhatsApp pour cette annonce. Réessayez plus tard.' };
    }
    if (typeof data?.whatsappUrl !== 'string' || !data.whatsappUrl.startsWith('https://wa.me/')) {
      return { ok: false, message: data?.error || 'Le contact WhatsApp n’est pas disponible pour cette annonce.' };
    }
    return { ok: true, url: data.whatsappUrl };
  }, []);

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

  if (sessionLoading || logoutInProgress) {
    return (
      <div className="min-h-screen flex items-center justify-center coris-ambient-bg text-sm text-slate-300">
        {logoutInProgress
          ? 'Fermeture de votre session CORIS REACTOR…'
          : 'Chargement de votre session CORIS REACTOR…'}
      </div>
    );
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
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeModule={activeModule}
          moduleTitle={moduleTitle}
          currentUser={currentUser}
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
              onContactWhatsApp={handleContactWhatsApp}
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
              intermediaries={intermediaries}
              intermediariesLoading={intermediariesLoading}
              onCreateOffer={handleCreateOffer}
              onGoToMarketplace={() => handleNavigateModule('marketplace')}
              onGoToMyOffers={() => handleNavigateModule('my-offers')}
              onActivateDemoSession={handleActivateDemoSession}
            />
          )}

          {activeModule === 'my-offers' && (
            <MyOffersPage
              offers={memberOffers}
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
              pushState={pushState}
              isAuthenticated={Boolean(actorUserId)}
            />
          )}

          {activeModule === 'intermediaries' && (
            <IntermediariesPage intermediaries={intermediaries} loading={intermediariesLoading} error={intermediariesError} />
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

      <OfflineIndicator />
    </div>
  );
}
