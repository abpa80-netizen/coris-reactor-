import { PROTECTED_OFFER_CONTACT_DISPLAY } from '../data/demoData';
import {
  EXTERNAL_ASSETS_CATALOG,
  PARTNERS_CATALOG,
  getPartnerById,
} from '../data/partnersCatalog';
import { isOfferExpired } from './transactionRules';
import type {
  CompletedExchangesCountIndex,
  CryptoNetwork,
  Offer,
  OfferAssetLeg,
  PublicMemberSummary,
  Transaction,
  TransactionMode,
  UserProfile,
} from '../types/coris';

export type DateRangeFilter = 'all' | 'today' | '7d' | '30d';
export type DateSortOrder = 'newest' | 'oldest';

export interface MarketplaceQueryParams {
  search: string;
  availableAssetKey: string; // 'all' | 'partner:...' | 'USDT' | 'USDC' | 'XOF' ...
  wantedAssetKey: string; // 'all' | 'partner:...' | 'USDT' | 'USDC' | 'XOF' ...
  country: string;
  mode: 'all' | TransactionMode;
  network: 'all' | CryptoNetwork;
  dateRange: DateRangeFilter;
  sortOrder: DateSortOrder;
  favoritesOnly: boolean;
  favoriteOfferIds: string[];
}

export interface MarketplacePageResult {
  items: Offer[];
  totalCount: number;
  hasMore: boolean;
}

export const MARKETPLACE_PAGE_SIZE = 6;

const REFERENCE_NOW_MS = new Date('2026-12-07T23:59:59').getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

export function parseOfferTimestamp(createdAt: string): number {
  if (!createdAt || createdAt.toLowerCase().includes('instant')) {
    return Date.now();
  }
  const isoCandidate = createdAt.replace(' ', 'T');
  const parsed = Date.parse(isoCandidate);
  return Number.isNaN(parsed) ? REFERENCE_NOW_MS - 30 * DAY_MS : parsed;
}

export function getLegFilterKey(leg: OfferAssetLeg): string {
  if (leg.partnerId) return `partner:${leg.partnerId}`;
  if (leg.category === 'Reactor') return 'partner:partner-reactor';
  if (leg.category === 'MLC') return 'partner:partner-mlc';
  if (leg.category === 'USDT') return 'USDT';
  if (leg.category === 'USDC') return 'USDC';
  return leg.unit;
}

export function getAssetFilterOptions(): Array<{ value: string; label: string }> {
  return [
    ...PARTNERS_CATALOG.map((p) => ({
      value: `partner:${p.id}`,
      label:
        p.exchangeableAsset.status === 'configured' && p.exchangeableAsset.symbol
          ? `${p.officialName} (${p.exchangeableAsset.symbol})`
          : p.officialName,
    })),
    ...EXTERNAL_ASSETS_CATALOG.map((ext) => ({
      value: ext.code,
      label: ext.subtitle ? `${ext.name} · ${ext.subtitle}` : ext.name,
    })),
  ];
}

function legMatchesSearch(leg: OfferAssetLeg, q: string): boolean {
  const partner = getPartnerById(
    leg.partnerId ||
      (leg.category === 'Reactor'
        ? 'partner-reactor'
        : leg.category === 'MLC'
          ? 'partner-mlc'
          : undefined)
  );
  const fields = [
    leg.displayLabel,
    leg.unit,
    leg.network || '',
    leg.confirmedSymbol || '',
    partner?.officialName || '',
    partner?.exchangeableAsset.symbol || '',
  ];
  return fields.some((f) => f.toLowerCase().includes(q));
}

export function queryMarketplaceOffers(
  allOffers: Offer[],
  params: MarketplaceQueryParams,
  visibleLimit: number
): MarketplacePageResult {
  const q = params.search.trim().toLowerCase();
  const favSet = new Set(params.favoriteOfferIds);
  const nowAnchor = Math.max(Date.now(), REFERENCE_NOW_MS);

  const nowMs = Date.now();
  const filtered = allOffers.filter((offer) => {
    if (offer.status !== 'active' || isOfferExpired(offer, nowMs)) return false;
    if (params.favoritesOnly && !favSet.has(offer.id)) return false;
    if (params.country !== 'Tous les pays' && offer.country !== params.country) {
      return false;
    }
    if (params.mode !== 'all' && offer.transactionMode !== params.mode) {
      return false;
    }
    if (
      params.availableAssetKey !== 'all' &&
      getLegFilterKey(offer.available) !== params.availableAssetKey
    ) {
      return false;
    }
    if (
      params.wantedAssetKey !== 'all' &&
      !offer.wantedOptions.some(
        (opt) => getLegFilterKey(opt) === params.wantedAssetKey
      )
    ) {
      return false;
    }
    if (params.network !== 'all') {
      const hasNetwork =
        offer.available.network === params.network ||
        offer.wantedOptions.some((opt) => opt.network === params.network);
      if (!hasNetwork) return false;
    }
    if (params.dateRange !== 'all') {
      const ts = parseOfferTimestamp(offer.createdAt);
      const isInstant = offer.createdAt.toLowerCase().includes('instant');
      if (params.dateRange === 'today') {
        const isTodayDate =
          isInstant || offer.createdAt.startsWith('2026-12-07');
        if (!isTodayDate) return false;
      } else if (params.dateRange === '7d') {
        if (nowAnchor - ts > 7 * DAY_MS) return false;
      } else if (params.dateRange === '30d') {
        if (nowAnchor - ts > 30 * DAY_MS) return false;
      }
    }
    if (q) {
      const matchesMeta =
        offer.id.toLowerCase().includes(q) ||
        offer.authorName.toLowerCase().includes(q) ||
        offer.country.toLowerCase().includes(q);
      const matchesAvailable = legMatchesSearch(offer.available, q);
      const matchesWanted = offer.wantedOptions.some((opt) =>
        legMatchesSearch(opt, q)
      );
      if (!matchesMeta && !matchesAvailable && !matchesWanted) {
        return false;
      }
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const diff = parseOfferTimestamp(b.createdAt) - parseOfferTimestamp(a.createdAt);
    return params.sortOrder === 'newest' ? diff : -diff;
  });

  const items = sorted.slice(0, visibleLimit);
  return {
    items,
    totalCount: sorted.length,
    hasMore: visibleLimit < sorted.length,
  };
}

function getTransactionStableParticipantIds(tx: Transaction): string[] {
  const ids = new Set<string>();
  const candidates = [
    tx.offerOwnerId,
    tx.requesterId,
    tx.ownerId,
    tx.buyerId,
    tx.sellerId,
  ];
  for (const id of candidates) {
    if (typeof id === 'string') {
      const trimmed = id.trim();
      if (trimmed) ids.add(trimmed);
    }
  }
  return Array.from(ids);
}

function isConfirmedCompletedTransaction(tx: Transaction): boolean {
  return (
    tx.status === 'completed' &&
    tx.buyerConfirmedReceipt === true &&
    tx.sellerConfirmedReceipt === true
  );
}

/**
 * Calcule le nombre réel d'échanges confirmés comme réussis (`status === 'completed'` 2/2).
 * - Lorsqu'un identifiant stable (`memberId`) est fourni, la comparaison s'effectue
 *   exclusivement par identifiant stable (jamais par nom, même si un homonyme existe).
 * - Les transactions portant des identifiants stables ne sont jamais comptabilisées par nom.
 * - Le repli par nom (`legacyName`) ne s'applique qu'en l'absence totale d'identifiant stable
 *   sur le membre ET sur la transaction héritée.
 */
export function getConfirmedCompletedExchangesCount(
  memberId: string | undefined,
  transactions: Transaction[],
  legacyName?: string
): number {
  if (!transactions.length) return 0;
  const normalizedMemberId = memberId?.trim();
  const normalizedLegacyName = legacyName?.trim();

  if (!normalizedMemberId && !normalizedLegacyName) return 0;

  return transactions.filter((tx) => {
    if (!isConfirmedCompletedTransaction(tx)) {
      return false;
    }

    const participantIds = getTransactionStableParticipantIds(tx);
    if (participantIds.length > 0) {
      return normalizedMemberId
        ? participantIds.includes(normalizedMemberId)
        : false;
    }

    // Repli strictement réservé aux anciennes données dépourvues de tout identifiant stable
    if (normalizedMemberId) {
      return false;
    }
    return (
      tx.buyerName === normalizedLegacyName ||
      tx.sellerName === normalizedLegacyName
    );
  }).length;
}

export function toPublicMemberSummary(member: UserProfile): PublicMemberSummary {
  return {
    id: member.id,
    fullName: member.fullName,
    handle: member.handle,
    country: member.country,
    avatarUrl: member.avatarUrl,
    avatarTone: member.avatarTone,
    contactPrivacy:
      member.contactPrivacy === 'internal_only'
        ? 'internal_only'
        : 'accepted_transaction_only',
  };
}

/**
 * Agrège séparément les compteurs d'échanges confirmés (2/2) :
 * - `byUserId` : identifiants stables uniquement (UUID / IDs immuables).
 * - `legacyByName` : uniquement pour les anciennes transactions sans aucun ID stable.
 * Aucun identifiant ni nom ne partage jamais le même dictionnaire.
 */
export function buildCompletedExchangesCountMap(
  transactions: Transaction[]
): CompletedExchangesCountIndex {
  const byUserId: Record<string, number> = {};
  const legacyByName: Record<string, number> = {};

  for (const tx of transactions) {
    if (!isConfirmedCompletedTransaction(tx)) {
      continue;
    }

    const participantIds = getTransactionStableParticipantIds(tx);
    if (participantIds.length > 0) {
      for (const pid of participantIds) {
        byUserId[pid] = (byUserId[pid] || 0) + 1;
      }
      continue;
    }

    // Repli strictement réservé aux anciennes transactions sans aucun ID stable
    const buyerName = tx.buyerName?.trim();
    const sellerName = tx.sellerName?.trim();
    if (buyerName) {
      legacyByName[buyerName] = (legacyByName[buyerName] || 0) + 1;
    }
    if (sellerName && sellerName !== buyerName) {
      legacyByName[sellerName] = (legacyByName[sellerName] || 0) + 1;
    }
  }

  return { byUserId, legacyByName };
}

export function getCompletedExchangesCountFromMap(
  memberId: string | undefined,
  countsIndex?: CompletedExchangesCountIndex,
  legacyName?: string
): number {
  if (!countsIndex) return 0;
  const normalizedMemberId = memberId?.trim();
  if (normalizedMemberId) {
    return countsIndex.byUserId[normalizedMemberId] || 0;
  }
  const normalizedLegacyName = legacyName?.trim();
  if (normalizedLegacyName) {
    return countsIndex.legacyByName[normalizedLegacyName] || 0;
  }
  return 0;
}

export function formatCompletedExchangesLabel(count: number): string {
  if (count <= 0) return '0 échange réussi';
  if (count === 1) return '1 échange réussi';
  return `${count} échanges réussis`;
}

/**
 * Retourne exclusivement un affichage protégé orientant vers la messagerie interne CORIS.
 * Aucun numéro de téléphone, courriel, IBAN ou coordonnée privée n'est jamais exposé
 * dans le Marché, quel que soit le réglage de confidentialité du membre.
 */
export function resolveAccessibleContactDisplay(
  offer: Offer,
  members: PublicMemberSummary[] = [],
  _viewer?: Pick<PublicMemberSummary, 'id' | 'handle'>
): string {
  const author = members.find(
    (m) =>
      m.id === offer.ownerId ||
      m.id === offer.authorId ||
      m.fullName === offer.authorName
  );
  if (author?.contactPrivacy === 'internal_only') {
    return `Messagerie interne CORIS (${author.handle}) · Coordonnées privées non partagées`;
  }
  return PROTECTED_OFFER_CONTACT_DISPLAY;
}
