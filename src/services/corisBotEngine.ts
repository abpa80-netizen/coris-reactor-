import { formatNumber } from '../data/demoData';
import { getLegFilterKey, parseOfferTimestamp } from '../utils/marketplaceQuery';
import { isOfferExpired } from '../utils/transactionRules';
import type {
  CryptoNetwork,
  Offer,
  OfferAssetLeg,
  WantedOption,
} from '../types/coris';

/**
 * Abstraction de source d'annonces pour CORIS BOT.
 * Permet de lire aujourd'hui les offres locales de démonstration et de brancher
 * ultérieurement une requête Supabase (`offers` + `wanted_options`) sans changer le moteur.
 */
export interface CorisBotOffersRepository {
  source: 'demo_local' | 'supabase';
  getActiveOffers: () => Promise<Offer[]> | Offer[];
}

export function createLocalOffersRepository(offers: Offer[]): CorisBotOffersRepository {
  return {
    source: 'demo_local',
    getActiveOffers: () =>
      offers.filter((o) => o.status === 'active' && !isOfferExpired(o)),
  };
}

export interface ParsedAssetSpec {
  assetKey: string;
  label: string;
  amount?: number;
  network?: CryptoNetwork;
}

export interface ParsedP2PSearchQuery {
  isSearchIntent: boolean;
  userHas: ParsedAssetSpec | null;
  userWants: ParsedAssetSpec | null;
  rawText: string;
}

export type MatchKind = 'exact' | 'partial';

export interface CorisBotOfferMatch {
  offer: Offer;
  matchKind: MatchKind;
  matchedOption?: WantedOption;
  reason: string;
}

export interface CorisBotSearchResult {
  query: ParsedP2PSearchQuery;
  exactMatches: CorisBotOfferMatch[];
  partialMatches: CorisBotOfferMatch[];
  sameDirectionCount: number;
  otherNetworkNotice?: string;
}

export interface CorisBotReply {
  mode: 'conversational' | 'search' | 'hybrid';
  text: string;
  searchResult?: CorisBotSearchResult;
  followUpSuggestions?: string[];
  dataSource: 'demo_local' | 'supabase';
  aiMode: 'local_deterministic' | 'server_ai';
}

interface AssetAliasDef {
  assetKey: string;
  label: string;
  patterns: RegExp[];
  supportsNetwork?: boolean;
}

const ASSET_ALIASES: AssetAliasDef[] = [
  {
    assetKey: 'partner:partner-reactor',
    label: 'REACTOR (RCT)',
    patterns: [/\breactor\b/i, /\brct\b/i],
  },
  {
    assetKey: 'partner:partner-mlc',
    label: 'MLC',
    patterns: [/\bmlc\b/i],
  },
  {
    assetKey: 'partner:partner-dilan-im-mirror',
    label: 'DILAN MIRROR (DM)',
    patterns: [/\bdilan(?:\s+im)?(?:\s+mirror)?\b/i, /\bdm\b/i],
  },
  {
    assetKey: 'partner:partner-micron-global',
    label: 'MICRON GLOBAL (MG)',
    patterns: [/\bmicron(?:\s+global)?\b/i, /\bmg\b/i],
  },
  {
    assetKey: 'partner:partner-solargroup',
    label: 'SOLARGROUP (SG)',
    patterns: [/\bsolar\s*group\b/i, /\bsg\b/i],
  },
  {
    assetKey: 'partner:partner-rina-ai',
    label: 'RINA AI (R-AI)',
    patterns: [/\brina(?:\s+ai)?\b/i, /\br-ai\b/i],
  },
  {
    assetKey: 'partner:partner-unicorn-brothers',
    label: 'UNICORN BROTHERS (UB)',
    patterns: [/\bunicorn(?:\s+brothers)?\b/i, /\bub\b/i],
  },
  {
    assetKey: 'partner:partner-science-citizen-glamp',
    label: 'SCIENCE CITIZEN GLAMP (SCG)',
    patterns: [/\bscience\s+citizen(?:\s+glamp)?\b/i, /\bscg\b/i, /\bglamp\b/i],
  },
  {
    assetKey: 'USDT',
    label: 'USDT',
    patterns: [/\busdt\b/i, /\btether\b/i],
    supportsNetwork: true,
  },
  {
    assetKey: 'USDC',
    label: 'USDC',
    patterns: [/\busdc\b/i],
    supportsNetwork: true,
  },
  {
    assetKey: 'XOF',
    label: 'XOF',
    patterns: [/\bxof\b/i, /\buemoa\b/i, /\bfcfa\b/i, /\bcfa\b/i],
  },
  {
    assetKey: 'XAF',
    label: 'XAF',
    patterns: [/\bxaf\b/i, /\bcemac\b/i],
  },
  {
    assetKey: 'EUR',
    label: 'EUR',
    patterns: [/\beur\b/i, /\beuros?\b/i, /€/],
  },
  {
    assetKey: 'USD',
    label: 'USD',
    patterns: [/\busd\b/i, /\bdollars?\b/i],
  },
  {
    assetKey: 'MAD',
    label: 'MAD',
    patterns: [/\bmad\b/i, /\bdirhams?\b/i],
  },
];

function normalizeSpaces(input: string): string {
  return input.replace(/\u00a0|\u202f/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseFrenchNumberToken(raw: string): number | undefined {
  const cleaned = raw
    .replace(/\u00a0|\u202f/g, '')
    .replace(/\s+/g, '')
    .replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

function detectNetworkNearIndex(
  text: string,
  startIdx: number,
  endIdx: number
): CryptoNetwork | undefined {
  const windowSlice = text.slice(
    Math.max(0, startIdx - 12),
    Math.min(text.length, endIdx + 24)
  );
  if (/\btrc[-\s]?20\b/i.test(windowSlice)) return 'TRC20';
  if (/\bbep[-\s]?20\b/i.test(windowSlice)) return 'BEP20';
  return undefined;
}

interface AssetMention extends ParsedAssetSpec {
  index: number;
  endIndex: number;
}

function extractAssetMentions(clause: string): AssetMention[] {
  const mentions: AssetMention[] = [];

  for (const def of ASSET_ALIASES) {
    for (const pat of def.patterns) {
      const flags = pat.flags.includes('g') ? pat.flags : `${pat.flags}g`;
      const regex = new RegExp(pat.source, flags);
      let match: RegExpExecArray | null;
      while ((match = regex.exec(clause)) !== null) {
        const idx = match.index;
        const endIdx = idx + match[0].length;
        // Avoid overlapping matches (e.g., USD inside USDT/USDC)
        const overlaps = mentions.some(
          (m) => !(endIdx <= m.index || idx >= m.endIndex)
        );
        if (overlaps) continue;

        // Look for an amount immediately before the asset name
        const beforeText = clause.slice(Math.max(0, idx - 26), idx);
        const amountMatch = beforeText.match(
          /(\d+(?:[\s\u00a0\u202f]\d{3})*(?:[.,]\d+)?)\s*(?:unités?\s*(?:de\s*)?)?$/i
        );
        const amount = amountMatch
          ? parseFrenchNumberToken(amountMatch[1])
          : undefined;

        const network = def.supportsNetwork
          ? detectNetworkNearIndex(clause, idx, endIdx)
          : undefined;

        mentions.push({
          assetKey: def.assetKey,
          label: network ? `${def.label} (${network})` : def.label,
          amount,
          network,
          index: idx,
          endIndex: endIdx,
        });
      }
    }
  }

  return mentions.sort((a, b) => a.index - b.index);
}

/**
 * Analyse une requête utilisateur en français pour extraire l'actif détenu (`userHas`)
 * et l'actif recherché (`userWants`), sans confondre les directions ni inventer d'informations.
 */
export function parseP2PSearchQuery(rawInput: string): ParsedP2PSearchQuery {
  const text = normalizeSpaces(rawInput);
  const lower = text.toLowerCase();

  // Check explicit conversational/educational questions first when there is no search verb
  const hasConversationalQuestionMarker =
    /^(comment|pourquoi|qu['’]est[-\s]ce|c['’]est quoi|explique|quelle est|diff[ée]rence|r[èe]gle|s[ée]curit[ée]|prudence|qui|o[ùu]|est[-\s]ce)/i.test(
      lower
    );

  const hasGovernanceNonCustodyTopic =
    /\b(kyc|v[ée]rification\s+d['’]identit[ée]|litiges?|arbitrages?|m[ée]diations?|r[ée]clamations?)\b/i.test(
      lower
    );

  const hasSearchVerb =
    /\b(trouve|recherche|cherche|poss[èe]de|dispose|vends?|ach[èe]te|[ée]change|propose|proposant|accepte|acceptant|veulent|annonces?|correspondances?|qui a|qui veut)\b/i.test(
      lower
    );

  const allMentions = extractAssetMentions(text);

  if (
    allMentions.length === 0 ||
    ((hasConversationalQuestionMarker || hasGovernanceNonCustodyTopic) &&
      !/\b(trouve|annonces?|correspondances?)\b/i.test(lower))
  ) {
    return {
      isSearchIntent: false,
      userHas: null,
      userWants: null,
      rawText: text,
    };
  }

  if (!hasSearchVerb && allMentions.length === 1 && text.includes('?')) {
    return {
      isSearchIntent: false,
      userHas: null,
      userWants: null,
      rawText: text,
    };
  }

  // Handle "membres qui recherchent du X" / "qui accepte X" -> X is what the member HAS to offer
  const whoWantsMatch = text.match(
    /(?:membres?\s+qui\s+(?:recherchent?|veulent|demandent|acceptent)|qui\s+(?:recherche|veut|demande|accepte))\s+([^.;!?]+)/i
  );

  // Split by "contre" / "en échange de" / "pour obtenir" / "et je recherche"
  const contreMatch = text.match(
    /^(.*?)\b(?:contre|en\s+[ée]change\s+de|pour\s+obtenir|pour\s+avoir)\b(.*)$/i
  );

  let userHas: ParsedAssetSpec | null = null;
  let userWants: ParsedAssetSpec | null = null;

  if (contreMatch) {
    const left = contreMatch[1].trim();
    const right = contreMatch[2].trim();
    const leftMentions = extractAssetMentions(left);
    const rightMentions = extractAssetMentions(right);

    const leftIsUserHas = /\b(je\s+(?:poss[èe]de|dispose|ai|vends)|j['’]ai)\b/i.test(
      left
    );
    const leftIsUserWants =
      /\b(je\s+(?:cherche|recherche|veux|souhaite)|proposant|offrant)\b/i.test(
        left
      );

    if (leftIsUserHas && !leftIsUserWants) {
      userHas = leftMentions[0] || null;
      userWants = rightMentions[0] || null;
    } else {
      // Default for "Je cherche X contre Y" or "annonces proposant X contre Y"
      userWants = leftMentions[0] || null;
      userHas = rightMentions[0] || null;
    }
  } else if (whoWantsMatch && !/\bje\s+(?:cherche|recherche)\b/i.test(lower)) {
    // e.g. "Je possède 100 MLC, trouve les membres qui recherchent du MLC."
    const beforeWhoWants = text.slice(0, whoWantsMatch.index || 0);
    const beforeMentions = extractAssetMentions(beforeWhoWants);
    const targetMentions = extractAssetMentions(whoWantsMatch[1]);

    const targetSpec = targetMentions[0] || null;
    const beforeSpec = beforeMentions[0] || null;

    if (beforeSpec && targetSpec && beforeSpec.assetKey === targetSpec.assetKey) {
      userHas = {
        ...beforeSpec,
        network: beforeSpec.network || targetSpec.network,
      };
    } else {
      userHas = targetSpec || beforeSpec;
      if (
        beforeSpec &&
        targetSpec &&
        beforeSpec.assetKey !== targetSpec.assetKey
      ) {
        userWants = beforeSpec;
      }
    }
  } else {
    // Split on conjunctions like "et je cherche", "et je dispose"
    const clauses = text
      .split(/\s*(?:,|;|\bet\b|\bmais\b)\s*/i)
      .map((c) => c.trim())
      .filter(Boolean);

    for (const clause of clauses) {
      const mentions = extractAssetMentions(clause);
      if (mentions.length === 0) continue;

      if (
        /\b(poss[èe]de|dispose|j['’]ai|je\s+ai|je\s+vends|donne)\b/i.test(clause)
      ) {
        if (!userHas) userHas = mentions[0];
      } else if (
        /\b(cherche|recherche|veux|souhaite|proposant|propose|ach[èe]te)\b/i.test(
          clause
        )
      ) {
        if (!userWants) userWants = mentions[0];
      } else if (!userWants) {
        userWants = mentions[0];
      } else if (!userHas && mentions[0].assetKey !== userWants.assetKey) {
        userHas = mentions[0];
      }
    }
  }

  return {
    isSearchIntent: Boolean(userHas || userWants),
    userHas,
    userWants,
    rawText: text,
  };
}

function legMatchesAssetKey(leg: OfferAssetLeg, spec: ParsedAssetSpec): boolean {
  return getLegFilterKey(leg) === spec.assetKey;
}

function legMatchesSpec(leg: OfferAssetLeg, spec: ParsedAssetSpec): boolean {
  if (!legMatchesAssetKey(leg, spec)) return false;
  // Strict blockchain network isolation: never confuse TRC20 and BEP20
  if (spec.network && leg.network !== spec.network) return false;
  return true;
}

/**
 * Moteur déterministe de recherche de correspondances P2P.
 * - Compare l'actif disponible et les options recherchées dans les deux sens.
 * - Traite chaque possibilité `OU` indépendamment sans jamais les additionner.
 * - Distingue strictement correspondances exactes et partielles (quantités et réseaux).
 */
export function searchP2POffers(
  activeOffers: Offer[],
  query: ParsedP2PSearchQuery
): CorisBotSearchResult {
  const exactMatches: CorisBotOfferMatch[] = [];
  const partialMatches: CorisBotOfferMatch[] = [];
  let sameDirectionCount = 0;

  const { userHas, userWants } = query;

  // Check if network exclusion occurs (e.g. asked BEP20 while TRC20 offers exist)
  const networkSpecs = [userHas, userWants].filter(
    (s): s is ParsedAssetSpec => Boolean(s?.network)
  );
  let excludedOtherNetworkCount = 0;
  const excludedNetworks = new Set<string>();

  const nowMs = Date.now();
  for (const offer of activeOffers) {
    if (offer.status !== 'active' || isOfferExpired(offer, nowMs)) continue;

    // Detect if this offer would match assetKey without network restriction
    for (const spec of networkSpecs) {
      const availAssetOnly = legMatchesAssetKey(offer.available, spec);
      const availNetMismatch =
        availAssetOnly && offer.available.network && offer.available.network !== spec.network;
      const wantedNetMismatch = offer.wantedOptions.some(
        (opt) =>
          legMatchesAssetKey(opt, spec) &&
          opt.network &&
          opt.network !== spec.network
      );
      if (availNetMismatch) {
        excludedOtherNetworkCount += 1;
        if (offer.available.network) excludedNetworks.add(offer.available.network);
      } else if (wantedNetMismatch) {
        excludedOtherNetworkCount += 1;
        offer.wantedOptions.forEach((opt) => {
          if (legMatchesAssetKey(opt, spec) && opt.network && opt.network !== spec.network) {
            excludedNetworks.add(opt.network);
          }
        });
      }
    }

    // CASE 1: Both userHas AND userWants are provided
    if (userHas && userWants) {
      const availableMatchesWants = legMatchesSpec(offer.available, userWants);
      const matchingWantedOptions = offer.wantedOptions.filter((opt) =>
        legMatchesSpec(opt, userHas)
      );

      // Detect same-direction offers (NOT a counterparty)
      const sameDirection =
        legMatchesSpec(offer.available, userHas) &&
        offer.wantedOptions.some((opt) => legMatchesSpec(opt, userWants));
      if (sameDirection) {
        sameDirectionCount += 1;
      }

      if (availableMatchesWants && matchingWantedOptions.length > 0) {
        // Two-way counterparty match: check quantities carefully
        const availableShortfall =
          userWants.amount !== undefined &&
          offer.available.amount < userWants.amount;

        // Best matching option against userHas.amount (each OU option evaluated independently)
        let chosenOpt = matchingWantedOptions[0];
        if (userHas.amount !== undefined) {
          const affordableOpt = matchingWantedOptions.find(
            (opt) => opt.amount <= userHas.amount!
          );
          if (affordableOpt) {
            chosenOpt = affordableOpt;
          }
        }
        const userHasShortfall =
          userHas.amount !== undefined && chosenOpt.amount > userHas.amount;

        if (!availableShortfall && !userHasShortfall) {
          exactMatches.push({
            offer,
            matchKind: 'exact',
            matchedOption: chosenOpt,
            reason: `Propose ${formatNumber(offer.available.amount)} ${offer.available.displayLabel} contre ${formatNumber(chosenOpt.amount)} ${chosenOpt.displayLabel}.`,
          });
        } else {
          const shortfallReasons: string[] = [];
          if (availableShortfall && userWants.amount !== undefined) {
            shortfallReasons.push(
              `propose ${formatNumber(offer.available.amount)} ${offer.available.displayLabel} (inférieur aux ${formatNumber(userWants.amount)} recherchés)`
            );
          }
          if (userHasShortfall && userHas.amount !== undefined) {
            shortfallReasons.push(
              `demande ${formatNumber(chosenOpt.amount)} ${chosenOpt.displayLabel} (supérieur à vos ${formatNumber(userHas.amount)})`
            );
          }
          partialMatches.push({
            offer,
            matchKind: 'partial',
            matchedOption: chosenOpt,
            reason: `Mêmes actifs dans les deux sens, mais ${shortfallReasons.join(' et ')}.`,
          });
        }
        continue;
      }

      // One-way partial: proposes what user wants, asks for another asset
      if (availableMatchesWants) {
        const availEnough =
          userWants.amount === undefined ||
          offer.available.amount >= userWants.amount;
        const otherOptionsText = offer.wantedOptions
          .map((o) => `${formatNumber(o.amount)} ${o.displayLabel}`)
          .join(' OU ');
        partialMatches.push({
          offer,
          matchKind: 'partial',
          reason: availEnough
            ? `Propose ${formatNumber(offer.available.amount)} ${offer.available.displayLabel}, mais recherche d’autres actifs (${otherOptionsText}).`
            : `Propose ${formatNumber(offer.available.amount)} ${offer.available.displayLabel} (quantité inférieure) contre : ${otherOptionsText}.`,
        });
        continue;
      }

      // One-way partial: accepts what user has, proposes a different asset
      if (matchingWantedOptions.length > 0 && !sameDirection) {
        const opt = matchingWantedOptions[0];
        partialMatches.push({
          offer,
          matchKind: 'partial',
          matchedOption: opt,
          reason: `Accepte ${formatNumber(opt.amount)} ${opt.displayLabel}, mais propose ${formatNumber(offer.available.amount)} ${offer.available.displayLabel} au lieu de ${userWants.label}.`,
        });
        continue;
      }

      continue;
    }

    // CASE 2: Only userHas is specified (find offers whose wantedOptions accept userHas)
    if (userHas && !userWants) {
      const matchingWantedOptions = offer.wantedOptions.filter((opt) =>
        legMatchesSpec(opt, userHas)
      );
      if (matchingWantedOptions.length > 0) {
        if (userHas.amount !== undefined) {
          const compatibleOpt = matchingWantedOptions.find(
            (opt) => opt.amount <= userHas.amount!
          );
          if (compatibleOpt) {
            exactMatches.push({
              offer,
              matchKind: 'exact',
              matchedOption: compatibleOpt,
              reason: `Recherche ${formatNumber(compatibleOpt.amount)} ${compatibleOpt.displayLabel} (compatible avec vos ${formatNumber(userHas.amount)} ${userHas.label}).`,
            });
          } else {
            const smallestOpt = [...matchingWantedOptions].sort(
              (a, b) => a.amount - b.amount
            )[0];
            partialMatches.push({
              offer,
              matchKind: 'partial',
              matchedOption: smallestOpt,
              reason: `Recherche ${formatNumber(smallestOpt.amount)} ${smallestOpt.displayLabel}, soit plus que vos ${formatNumber(userHas.amount)} ${userHas.label} disponibles.`,
            });
          }
        } else {
          const opt = matchingWantedOptions[0];
          exactMatches.push({
            offer,
            matchKind: 'exact',
            matchedOption: opt,
            reason: `Recherche ${formatNumber(opt.amount)} ${opt.displayLabel} parmi ses options d’échange.`,
          });
        }
      }
      continue;
    }

    // CASE 3: Only userWants is specified (find offers proposing userWants)
    if (userWants && !userHas) {
      const availableMatchesWants = legMatchesSpec(offer.available, userWants);
      if (availableMatchesWants) {
        if (
          userWants.amount !== undefined &&
          offer.available.amount < userWants.amount
        ) {
          partialMatches.push({
            offer,
            matchKind: 'partial',
            reason: `Propose ${formatNumber(offer.available.amount)} ${offer.available.displayLabel} disponibles (inférieur aux ${formatNumber(userWants.amount)} recherchés).`,
          });
        } else {
          exactMatches.push({
            offer,
            matchKind: 'exact',
            reason: `Propose ${formatNumber(offer.available.amount)} ${offer.available.displayLabel} disponibles.`,
          });
        }
      }
    }
  }

  const sortByNewest = (a: CorisBotOfferMatch, b: CorisBotOfferMatch) =>
    parseOfferTimestamp(b.offer.createdAt) - parseOfferTimestamp(a.offer.createdAt);

  exactMatches.sort(sortByNewest);
  partialMatches.sort(sortByNewest);

  const otherNetworkNotice =
    exactMatches.length === 0 &&
    partialMatches.length === 0 &&
    excludedOtherNetworkCount > 0 &&
    networkSpecs[0]?.network
      ? `Remarque réseau : ${excludedOtherNetworkCount} annonce(s) utilisent ${Array.from(excludedNetworks).join(' / ')}, mais ont été exclues car vous avez précisé le réseau ${networkSpecs[0].network}.`
      : undefined;

  return {
    query,
    exactMatches,
    partialMatches,
    sameDirectionCount,
    otherNetworkNotice,
  };
}

function buildSearchSummaryText(result: CorisBotSearchResult): string {
  const { query, exactMatches, partialMatches, sameDirectionCount, otherNetworkNotice } =
    result;
  const parts: string[] = [];

  if (query.userHas && query.userWants) {
    parts.push(
      `Recherche analysée : vous proposez **${
        query.userHas.amount ? `${formatNumber(query.userHas.amount)} ` : ''
      }${query.userHas.label}** et recherchez **${
        query.userWants.amount ? `${formatNumber(query.userWants.amount)} ` : ''
      }${query.userWants.label}**.`
    );
  } else if (query.userHas) {
    parts.push(
      `Recherche des membres qui souhaitent recevoir **${
        query.userHas.amount ? `${formatNumber(query.userHas.amount)} ` : ''
      }${query.userHas.label}**.`
    );
  } else if (query.userWants) {
    parts.push(
      `Recherche des annonces proposant **${
        query.userWants.amount ? `${formatNumber(query.userWants.amount)} ` : ''
      }${query.userWants.label}**.`
    );
  }

  if (exactMatches.length > 0 && partialMatches.length > 0) {
    parts.push(
      `J’ai trouvé **${exactMatches.length} correspondance${exactMatches.length > 1 ? 's' : ''} exacte${exactMatches.length > 1 ? 's' : ''}** et **${partialMatches.length} correspondance${partialMatches.length > 1 ? 's' : ''} partielle${partialMatches.length > 1 ? 's' : ''}** parmi les annonces actives.`
    );
  } else if (exactMatches.length > 0) {
    parts.push(
      `J’ai trouvé **${exactMatches.length} correspondance${exactMatches.length > 1 ? 's' : ''} exacte${exactMatches.length > 1 ? 's' : ''}** parmi les annonces actives.`
    );
  } else if (partialMatches.length > 0) {
    parts.push(
      `Aucune correspondance exacte sur tous les critères, mais j’ai identifié **${partialMatches.length} correspondance${partialMatches.length > 1 ? 's' : ''} partielle${partialMatches.length > 1 ? 's' : ''}** à consulter.`
    );
  } else {
    parts.push(
      'Aucune annonce active ne correspond actuellement à ces critères exacts sur le Marché P2P.'
    );
  }

  if (sameDirectionCount > 0 && exactMatches.length === 0) {
    parts.push(
      `Note : ${sameDirectionCount} annonce${sameDirectionCount > 1 ? 's' : ''} active${sameDirectionCount > 1 ? 's' : ''} propose${sameDirectionCount > 1 ? 'nt' : ''} déjà le même sens d’échange que vous (non contreparties).`
    );
  }

  if (otherNetworkNotice) {
    parts.push(otherNetworkNotice);
  }

  return parts.join('\n\n');
}

function buildConversationalAnswer(rawInput: string): {
  text: string;
  followUpSuggestions: string[];
} {
  const q = rawInput.toLowerCase();

  // Explicit boundary check: KYC, disputes, arbitration
  if (
    /\b(kyc|v[ée]rification\s+d['’]identit[ée]|litiges?|arbitrages?|m[ée]diations?|r[ée]clamations?)\b/i.test(
      q
    )
  ) {
    return {
      text:
        'CORIS REACTOR est uniquement une plateforme numérique de mise en relation P2P entre membres :\n\n• **Pas de KYC** : CORIS REACTOR ne réalise pas de vérification d’identité (KYC) ni de validation administrative de profil.\n• **Aucun arbitrage de litige** : CORIS REACTOR n’arbitre pas les litiges entre membres et n’intervient pas comme médiateur financier.\n• **Aucune garantie d’échange** : CORIS REACTOR ne reçoit, ne conserve et ne transfère jamais les fonds, et ne garantit pas l’exécution des transactions.\n\nLes échanges se déroulent directement entre membres, hors plateforme. Vérifiez toujours les conditions convenues et la réception effective des fonds sur votre propre compte ou portefeuille avant de confirmer votre réception.',
      followUpSuggestions: [
        'Règles de sécurité et prudence',
        'P2P direct vs séquestre facultatif ?',
      ],
    };
  }

  // Safety boundary check: requests asking BOT to hold funds, send money, guarantee, or confirm payment
  if (
    /\b(confirme[rz]?.*paiement|v[ée]rifie[rz]?.*txid|garde[rz]?.*fonds|envoie[rz]?.*argent|fais.*virement|garanti[st]?)\b/i.test(
      q
    )
  ) {
    return {
      text:
        'CORIS BOT est un assistant de mise en relation uniquement. Ni CORIS REACTOR ni CORIS BOT ne peuvent recevoir, conserver ou transférer des fonds, confirmer automatiquement qu’un paiement a été effectué ou garantir la réussite d’un échange.\n\nLes transactions sont convenues et exécutées directement entre les membres, hors plateforme. Vérifiez toujours la réception réelle sur votre compte ou portefeuille externe avant de confirmer un échange.',
      followUpSuggestions: [
        'Règles de sécurité et prudence',
        'Différence entre P2P direct et séquestre facultatif ?',
      ],
    };
  }

  // TRC20 vs BEP20 networks
  if (/\b(trc20|bep20|r[ée]seau|blockchain)\b/i.test(q)) {
    return {
      text:
        'Sur CORIS REACTOR, les réseaux blockchain sont strictement distingués :\n\n• **TRC20** (réseau TRON) : utilisé notamment pour **USDT (TRC20)**.\n• **BEP20** (BNB Smart Chain) : utilisé notamment pour **USDT (BEP20)** et **USDC (BEP20)**.\n\nNe confondez jamais USDT TRC20 et USDT BEP20 : un envoi sur le mauvais réseau peut entraîner la perte définitive des fonds. Vérifiez toujours le réseau exact indiqué dans l’annonce avant tout transfert hors plateforme.',
      followUpSuggestions: [
        'Je cherche 1 800 USDT TRC20 contre XAF',
        'Quels sont les actifs disponibles ?',
      ],
    };
  }

  // P2P direct vs séquestre facultatif
  if (/\b(s[ée]questre|escrow|interm[ée]diaire|p2p direct)\b/i.test(q)) {
    return {
      text:
        'CORIS REACTOR propose deux modes de coordination :\n\n• **P2P direct** : vous échangez directement avec le membre intéressé et exécutez l’opération entre vous, hors plateforme.\n• **Séquestre facultatif** : option strictement facultative qui exige le consentement explicite et distinct du Propriétaire de l’annonce et du Demandeur, ainsi qu’un intermédiaire légalement habilité dans le pays concerné. Tant que ces conditions ne sont pas réunies, le séquestre reste en attente et n’est pas activé.\n\nImportant : CORIS REACTOR ne reçoit, ne conserve et ne transfère jamais les fonds.',
      followUpSuggestions: [
        'Quelles sont les étapes de mise en relation ?',
        'Règles de sécurité et prudence',
      ],
    };
  }

  // Publishing an offer
  if (/\b(publier|cr[ée]er une annonce|nouvelle annonce|possibilit[ée]s|option)\b/i.test(q)) {
    return {
      text:
        'Pour publier une annonce sur CORIS REACTOR :\n\n1. Appuyez sur le bouton central **+ Publier**.\n2. Choisissez le mode (**P2P direct** ou **Séquestre facultatif**).\n3. Renseignez l’unique section **Ce que j’ai disponible** (actif, quantité, réseau si USDT/USDC).\n4. Ajoutez une ou plusieurs possibilités indépendantes (**OU**) dans **Ce que je recherche en échange** grâce au bouton **« + Ajouter une autre possibilité »**.\n5. Indiquez le pays, les moyens de transfert externes acceptés et publiez.',
      followUpSuggestions: [
        'Quels sont les actifs disponibles ?',
        'Quelles sont les étapes de mise en relation ?',
      ],
    };
  }

  // Assets overview
  if (/\b(actifs?|reactor|rct|mlc|usdt|usdc|devises?|xof|xaf|partenaires?)\b/i.test(q)) {
    return {
      text:
        'Les annonces P2P de CORIS REACTOR couvrent plusieurs catégories d’actifs :\n\n• **Unités de l’écosystème** : **REACTOR (RCT)**, **MLC**, **MICRON GLOBAL (MG)**, **UNICORN BROTHERS (UB)**, **SCIENCE CITIZEN GLAMP (SCG)**, **RINA AI (R-AI)**, **SOLARGROUP (SG)** et **DILAN MIRROR (DM)**.\n• **Partenaires référencés** : \n• **Cryptomonnaies stables** : **USDT (TRC20)**, **USDT (BEP20)** et **USDC (BEP20)**.\n• **Devises fiat** : **XOF**, **XAF**, **EUR**, **USD**, **MAD**, etc.\n\nVous pouvez me demander de rechercher des annonces sur chacun de ces actifs !',
      followUpSuggestions: [
        'Je possède 10 MLC, trouve des annonces',
        'Différence entre TRC20 et BEP20 ?',
      ],
    };
  }

  // Security & safety rules
  if (/\b(s[ée]curit[ée]|prudence|risque|arnaque|conseil|responsabilit[ée]|r[èe]gle)\b/i.test(q)) {
    return {
      text:
        'Règles de sécurité et de prudence sur CORIS REACTOR :\n\n• CORIS REACTOR est uniquement une plateforme de mise en relation : elle ne détient jamais de fonds et ne garantit pas les échanges.\n• Vérifiez toujours l’identité du destinataire, le montant exact et le réseau (**TRC20** vs **BEP20**) avant d’envoyer.\n• Une preuve ou un TXID déclaré reste purement déclaratif et n’est jamais vérifié automatiquement.\n• Ne confirmez votre réception qu’après avoir constaté les fonds sur votre propre compte ou portefeuille : la clôture exige la confirmation mutuelle du Propriétaire de l’annonce et du Demandeur.',
      followUpSuggestions: [
        'P2P direct vs séquestre facultatif ?',
        'Comment fonctionne CORIS REACTOR ?',
      ],
    };
  }

  // Steps of P2P coordination
  if (/\b([ée]tapes?|mise en relation|contacter|fonctionne|c['’]est quoi coris)\b/i.test(q)) {
    return {
      text:
        'CORIS REACTOR facilite la mise en relation P2P en 5 étapes simples :\n\n1. Parcourez le **Marché P2P** ou demandez à **CORIS BOT** une recherche ciblée.\n2. Ouvrez une annonce via **« Voir l’annonce »** pour consulter toutes les possibilités **OU**.\n3. Cliquez sur **« Contacter le membre »** pour ouvrir la messagerie interne.\n4. Convenez des modalités et exécutez l’échange directement hors plateforme (ou via séquestre facultatif uniquement si les deux parties consentent et qu’un intermédiaire légalement habilité dans le pays est confirmé).\n5. Le Propriétaire de l’annonce et le Demandeur doivent chacun confirmer distinctement la réception avant que l’opération ne soit terminée.',
      followUpSuggestions: [
        'Comment publier une annonce ?',
        'Règles de sécurité et prudence',
      ],
    };
  }

  // General fallback
  return {
    text:
      'Je suis **CORIS BOT**, votre assistant P2P sur CORIS REACTOR. Je peux vous aider de deux façons :\n\n• **Questions pratiques** : fonctionnement de CORIS REACTOR, actifs (Reactor, MLC, USDT, USDC, devises), réseaux TRC20/BEP20, P2P direct, séquestre facultatif, publication d’annonce et règles de prudence.\n• **Recherche d’annonces P2P** : décrivez ce que vous avez et ce que vous recherchez (ex. : *« Je possède 10 MLC, trouve des annonces »* ou *« Je cherche 1 800 USDT TRC20 contre XAF »*).',
    followUpSuggestions: [
      'Je possède 100 MLC, trouve les membres qui recherchent du MLC',
      'Je cherche 1 800 USDT TRC20 contre XAF',
      'Comment fonctionne CORIS REACTOR ?',
      'Différence entre TRC20 et BEP20 ?',
    ],
  };
}

/**
 * Point d'entrée principal de CORIS BOT.
 * Combine le moteur déterministe de recherche P2P (sur le repository fourni)
 * et l'assistant conversationnel pédagogique en français.
 */
export async function processCorisBotMessage(
  userText: string,
  repository: CorisBotOffersRepository
): Promise<CorisBotReply> {
  const activeOffers = await repository.getActiveOffers();
  const parsed = parseP2PSearchQuery(userText);

  if (parsed.isSearchIntent) {
    const searchResult = searchP2POffers(activeOffers, parsed);
    return {
      mode: 'search',
      text: buildSearchSummaryText(searchResult),
      searchResult,
      dataSource: repository.source,
      aiMode: 'local_deterministic',
    };
  }

  const conversational = buildConversationalAnswer(userText);
  return {
    mode: 'conversational',
    text: conversational.text,
    followUpSuggestions: conversational.followUpSuggestions,
    dataSource: repository.source,
    aiMode: 'local_deterministic',
  };
}
