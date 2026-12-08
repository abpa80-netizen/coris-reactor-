import {
  EXTERNAL_ASSETS_CATALOG,
  PARTNERS_CATALOG,
  getPartnerById,
} from '../data/partnersCatalog';
import type {
  CryptoNetwork,
  Offer,
  OfferAssetLeg,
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

  const filtered = allOffers.filter((offer) => {
    if (offer.status !== 'active') return false;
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

/**
 * Calcule le nombre réel d'échanges confirmés comme réussis (`status === 'completed'`)
 * pour un membre donné. Exclut les opérations annulées, en attente ou contestées.
 * Conçu pour être relié directement à une requête Supabase agrégée ultérieurement.
 */
export function getConfirmedCompletedExchangesCount(
  memberName: string,
  transactions: Transaction[]
): number {
  if (!memberName || !transactions.length) return 0;
  return transactions.filter(
    (tx) =>
      tx.status === 'completed' &&
      tx.buyerConfirmedReceipt === true &&
      tx.sellerConfirmedReceipt === true &&
      (tx.buyerName === memberName || tx.sellerName === memberName)
  ).length;
}

export function formatCompletedExchangesLabel(count: number): string {
  if (count <= 0) return '0 échange réussi';
  if (count === 1) return '1 échange réussi';
  return `${count} échanges réussis`;
}

/**
 * Retourne les coordonnées de contact accessibles selon les règles de confidentialité
 * de l'auteur de l'annonce et le statut de vérification du membre connecté.
 */
export function resolveAccessibleContactDisplay(
  offer: Offer,
  members: UserProfile[],
  viewer?: UserProfile
): string {
  const author = members.find(
    (m) => m.id === offer.authorId || m.fullName === offer.authorName
  );
  if (!author) return offer.contactDisplay;

  switch (author.contactPrivacy) {
    case 'internal_only':
      return `Messagerie interne (${author.handle})`;
    case 'verified_members':
      if (viewer?.id) {
        return `Messagerie interne (${author.handle}) · ${author.phone}`;
      }
      return `Messagerie interne (${author.handle}) · Téléphone visible aux membres actifs`;
    case 'phone_visible':
      return `Messagerie interne (${author.handle}) · ${author.phone}`;
  }
}

