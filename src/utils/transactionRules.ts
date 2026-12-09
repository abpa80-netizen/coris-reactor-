import type {
  ExchangeRequest,
  Intermediary,
  Offer,
  Transaction,
  TransactionStatus,
  TransferProof,
  UserProfile,
  WantedOption,
} from '../types/coris';

export type TransactionParty = 'buyer' | 'seller';
export type TransactionParticipantRole = 'offer_owner' | 'requester';

export const ACTIVE_TRANSACTION_STATUSES: ReadonlyArray<TransactionStatus> = [
  'initiated',
  'awaiting_escrow_requirements',
  'awaiting_payment',
  'proof_declared',
  'awaiting_counterparty_confirmation',
];

export function normalizeActingUserId(
  actingUserId?: string | null
): string | null {
  if (typeof actingUserId !== 'string') return null;
  const trimmed = actingUserId.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Résout l'identifiant d'acteur effectif d'une session :
 * - En production / futur branchement Supabase Auth : privilégie `authUserId` (UUID réel).
 * - En mode démonstration locale explicite (`isDemo === true`) : utilise `user.id`.
 * - Sans session valide (visiteur anonyme ou compte non authentifié hors démo) : retourne `null`.
 */
export function resolveActorUserId(
  user?: Pick<UserProfile, 'id' | 'authUserId' | 'isDemo'> | null
): string | null {
  if (!user) return null;
  const authId = normalizeActingUserId(user.authUserId);
  if (authId) return authId;
  if (user.isDemo === true) {
    return normalizeActingUserId(user.id);
  }
  return null;
}

export function isActiveTransactionStatus(status: TransactionStatus): boolean {
  return ACTIVE_TRANSACTION_STATUSES.includes(status);
}

export function isOfferExpired(
  offer: Pick<Offer, 'expiresAt' | 'validUntil'>,
  nowMs = Date.now()
): boolean {
  const raw = (offer.expiresAt || offer.validUntil || '').trim();
  if (!raw) return false;
  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
  const parsed = Date.parse(normalized);
  if (Number.isNaN(parsed)) return true;
  return parsed <= nowMs;
}

export function getOfferOwnerId(
  offer: Pick<Offer, 'ownerId' | 'authorId'>
): string {
  return (offer.ownerId || offer.authorId || '').trim();
}

export function isOfferOwnedByUser(
  offer: Pick<Offer, 'ownerId' | 'authorId'>,
  actingUserId: string
): boolean {
  const uid = normalizeActingUserId(actingUserId);
  if (!uid) return false;
  const ownerId = normalizeActingUserId(getOfferOwnerId(offer));
  return Boolean(ownerId && ownerId === uid);
}

export function getTransactionOfferOwnerId(
  tx: Pick<Transaction, 'offerOwnerId' | 'ownerId'>
): string | undefined {
  return normalizeActingUserId(tx.offerOwnerId || tx.ownerId) || undefined;
}

export function getTransactionRequesterId(
  tx: Pick<Transaction, 'requesterId'>
): string | undefined {
  return normalizeActingUserId(tx.requesterId) || undefined;
}

/**
 * Identifie le rôle neutre et immuable d'un utilisateur dans une transaction
 * exclusivement à partir de `offerOwnerId` et `requesterId`.
 * Refuse tout identifiant vide, tout repli sur `currentUserSide` ou les noms,
 * et toute transaction corrompue où `offerOwnerId === requesterId`.
 */
export function getParticipantRoleInTransaction(
  tx: Pick<Transaction, 'offerOwnerId' | 'ownerId' | 'requesterId'>,
  actingUserId: string
): TransactionParticipantRole | null {
  const uid = normalizeActingUserId(actingUserId);
  if (!uid) return null;

  const offerOwnerId = normalizeActingUserId(getTransactionOfferOwnerId(tx));
  const requesterId = normalizeActingUserId(getTransactionRequesterId(tx));
  if (!offerOwnerId || !requesterId) return null;
  if (offerOwnerId === requesterId) return null;

  if (uid === offerOwnerId) return 'offer_owner';
  if (uid === requesterId) return 'requester';
  return null;
}

export function isTransactionParticipant(
  tx: Pick<Transaction, 'offerOwnerId' | 'ownerId' | 'requesterId'>,
  actingUserId: string
): boolean {
  return getParticipantRoleInTransaction(tx, actingUserId) !== null;
}

/**
 * Détermine l'emplacement de stockage (`buyer` ou `seller`) correspondant au
 * participant authentifié uniquement via ses identifiants immuables (`offerOwnerId` / `requesterId`).
 * Aucun repli sur `currentUserSide`, le nom ou une position d'interface n'est autorisé.
 */
export function getAuthorizedPartyForTransaction(
  tx: Pick<
    Transaction,
    'offerOwnerId' | 'ownerId' | 'requesterId' | 'buyerId' | 'sellerId'
  >,
  actingUserId: string
): TransactionParty | null {
  const uid = normalizeActingUserId(actingUserId);
  if (!uid) return null;

  const role = getParticipantRoleInTransaction(tx, uid);
  if (!role) return null;

  if (role === 'requester') {
    return tx.sellerId === uid && tx.buyerId !== uid ? 'seller' : 'buyer';
  }
  return tx.buyerId === uid && tx.sellerId !== uid ? 'buyer' : 'seller';
}

export interface EscrowEvaluation {
  isOptionalEscrow: boolean;
  buyerConsented: boolean;
  sellerConsented: boolean;
  hasDesignatedIntermediary: boolean;
  intermediaryIsActive: boolean;
  intermediaryCoversCountry: boolean;
  intermediaryDeclaredAuthorized: boolean;
  intermediarySourceVerified: boolean;
  intermediaryLegallyAuthorized: boolean;
  isActivated: boolean;
  blockingReasons: string[];
}

export interface RuleCheckResult {
  allowed: boolean;
  reason?: string;
}

export type CompletionCheck = RuleCheckResult;

function getNeutralPartyLabels(tx: Pick<Transaction, 'offerOwnerId' | 'requesterId' | 'buyerId' | 'sellerId'>): {
  buyerSlotLabel: string;
  sellerSlotLabel: string;
} {
  const buyerSlotLabel =
    tx.requesterId && tx.buyerId && tx.requesterId === tx.buyerId
      ? 'Demandeur'
      : tx.offerOwnerId && tx.buyerId && tx.offerOwnerId === tx.buyerId
        ? 'Propriétaire de l’annonce'
        : 'Partie A';
  const sellerSlotLabel =
    tx.offerOwnerId && tx.sellerId && tx.offerOwnerId === tx.sellerId
      ? 'Propriétaire de l’annonce'
      : tx.requesterId && tx.sellerId && tx.requesterId === tx.sellerId
        ? 'Demandeur'
        : 'Partie B';
  return { buyerSlotLabel, sellerSlotLabel };
}

export interface IntermediaryEscrowEligibility {
  hasIntermediary: boolean;
  isActive: boolean;
  coversCountry: boolean;
  declaredAuthorized: boolean;
  sourceVerified: boolean;
  hasAuthReference: boolean;
  eligible: boolean;
}

/**
 * Évalue si un intermédiaire est réellement éligible pour le séquestre facultatif dans un pays donné.
 * Distingue explicitement une habilitation simplement déclarée (`legalCustodyAuthorized` / `demo_declared_only`)
 * d'une habilitation réellement vérifiée par une source autorisée (`legalAuthorizationVerified === true`,
 * référence non vide, et source non limitée à une simple déclaration de démonstration).
 */
export function evaluateIntermediaryForEscrow(
  intermediary: Intermediary | undefined,
  country: string
): IntermediaryEscrowEligibility {
  if (!intermediary) {
    return {
      hasIntermediary: false,
      isActive: false,
      coversCountry: false,
      declaredAuthorized: false,
      sourceVerified: false,
      hasAuthReference: false,
      eligible: false,
    };
  }

  const isActive = intermediary.active === true;
  const coversCountry =
    intermediary.country === country ||
    intermediary.coveredCountries.includes(country);
  const declaredAuthorized = intermediary.legalCustodyAuthorized === true;
  const hasAuthReference = Boolean(intermediary.legalAuthReference?.trim());
  const sourceNotDemoOnly =
    intermediary.legalAuthorizationSource !== 'demo_declared_only' &&
    intermediary.legalAuthorizationSource !== 'unverified';
  const sourceMatchesVerified =
    intermediary.legalAuthorizationSource === 'official_registry_verified' ||
    (intermediary.legalAuthorizationSource === undefined &&
      intermediary.isDemo === false);
  const sourceVerified =
    intermediary.legalAuthorizationVerified === true &&
    hasAuthReference &&
    sourceNotDemoOnly &&
    sourceMatchesVerified;

  const eligible =
    isActive && coversCountry && declaredAuthorized && sourceVerified;

  return {
    hasIntermediary: true,
    isActive,
    coversCountry,
    declaredAuthorized,
    sourceVerified,
    hasAuthReference,
    eligible,
  };
}

export function findEligibleEscrowIntermediary(
  intermediaries: Intermediary[],
  country: string
): Intermediary | undefined {
  return intermediaries.find(
    (item) => evaluateIntermediaryForEscrow(item, country).eligible
  );
}

/**
 * Évalue strictement si un séquestre facultatif peut être considéré comme activé.
 */
export function evaluateEscrowActivation(
  tx: Transaction,
  intermediaries: Intermediary[]
): EscrowEvaluation {
  const isOptionalEscrow = tx.mode === 'escrow_optional';
  const buyerConsented = Boolean(tx.buyerEscrowAccepted);
  const sellerConsented = Boolean(tx.sellerEscrowAccepted);

  if (!isOptionalEscrow) {
    return {
      isOptionalEscrow: false,
      buyerConsented: false,
      sellerConsented: false,
      hasDesignatedIntermediary: false,
      intermediaryIsActive: false,
      intermediaryCoversCountry: false,
      intermediaryDeclaredAuthorized: false,
      intermediarySourceVerified: false,
      intermediaryLegallyAuthorized: false,
      isActivated: false,
      blockingReasons: [],
    };
  }

  const intermediary = tx.intermediaryId
    ? intermediaries.find((item) => item.id === tx.intermediaryId)
    : undefined;

  const eligibility = evaluateIntermediaryForEscrow(intermediary, tx.country);
  const hasDesignatedIntermediary = eligibility.hasIntermediary;
  const intermediaryIsActive = eligibility.isActive;
  const intermediaryCoversCountry = eligibility.coversCountry;
  const intermediaryDeclaredAuthorized = eligibility.declaredAuthorized;
  const intermediarySourceVerified = eligibility.sourceVerified;
  const intermediaryLegallyAuthorized =
    intermediaryDeclaredAuthorized && intermediarySourceVerified;

  const { buyerSlotLabel, sellerSlotLabel } = getNeutralPartyLabels(tx);
  const blockingReasons: string[] = [];
  if (!buyerConsented) {
    blockingReasons.push(`Consentement explicite requis : ${buyerSlotLabel}.`);
  }
  if (!sellerConsented) {
    blockingReasons.push(`Consentement explicite requis : ${sellerSlotLabel}.`);
  }
  if (!hasDesignatedIntermediary) {
    blockingReasons.push(`Aucun intermédiaire désigné pour ${tx.country}.`);
  } else {
    if (!intermediaryIsActive) {
      blockingReasons.push('L’intermédiaire désigné est actuellement inactif.');
    }
    if (!intermediaryCoversCountry) {
      blockingReasons.push(
        `L’intermédiaire désigné ne couvre pas le pays concerné (${tx.country}).`
      );
    }
    if (!intermediaryDeclaredAuthorized || !intermediarySourceVerified) {
      blockingReasons.push(
        `Aucune habilitation légale officielle vérifiée par une source autorisée pour cet intermédiaire dans le pays (${tx.country}).`
      );
    }
  }

  const isActivated =
    buyerConsented &&
    sellerConsented &&
    eligibility.eligible;

  return {
    isOptionalEscrow: true,
    buyerConsented,
    sellerConsented,
    hasDesignatedIntermediary,
    intermediaryIsActive,
    intermediaryCoversCountry,
    intermediaryDeclaredAuthorized,
    intermediarySourceVerified,
    intermediaryLegallyAuthorized,
    isActivated,
    blockingReasons,
  };
}

/**
 * Vérifie si une transaction peut légalement et métier passer au statut `completed`.
 */
export function canTransitionToCompleted(
  tx: Transaction,
  intermediaries: Intermediary[]
): CompletionCheck {
  if (tx.status === 'cancelled') {
    return {
      allowed: false,
      reason: 'Une transaction annulée ne peut pas être marquée comme terminée.',
    };
  }

  const offerOwnerId = getTransactionOfferOwnerId(tx);
  const requesterId = getTransactionRequesterId(tx);
  if (!offerOwnerId || !requesterId || offerOwnerId === requesterId) {
    return {
      allowed: false,
      reason:
        'Transaction invalide : les deux participants (Propriétaire de l’annonce et Demandeur) doivent être distincts.',
    };
  }

  if (tx.mode === 'escrow_optional') {
    const escrow = evaluateEscrowActivation(tx, intermediaries);
    if (!escrow.isActivated) {
      return {
        allowed: false,
        reason:
          'Le séquestre facultatif est en attente : les consentements explicites du Propriétaire de l’annonce et du Demandeur ainsi qu’un intermédiaire légalement habilité dans le pays sont requis.',
      };
    }
  }

  const { buyerSlotLabel, sellerSlotLabel } = getNeutralPartyLabels(tx);

  if (!tx.buyerConfirmedReceipt && !tx.sellerConfirmedReceipt) {
    return {
      allowed: false,
      reason:
        'Les confirmations distinctes des deux participants (Propriétaire de l’annonce et Demandeur) sont requises.',
    };
  }

  if (!tx.buyerConfirmedReceipt) {
    return {
      allowed: false,
      reason: `La confirmation de réception (${buyerSlotLabel}) reste obligatoire avant la clôture.`,
    };
  }

  if (!tx.sellerConfirmedReceipt) {
    return {
      allowed: false,
      reason: `La confirmation de réception (${sellerSlotLabel}) reste obligatoire avant la clôture.`,
    };
  }

  return { allowed: true };
}

/**
 * Enregistre une preuve purement déclarative (ou un TXID saisi manuellement).
 * Exige obligatoirement un `actingUserId` participant et rejette toute incohérence d'identifiant.
 */
export function applyDeclarativeProof(
  tx: Transaction,
  proofInput: Omit<TransferProof, 'isDeclarativeOnly' | 'verified'>,
  intermediaries: Intermediary[],
  actingUserId: string,
  nowLabel = 'À l’instant'
): Transaction {
  if (tx.status === 'completed' || tx.status === 'cancelled') {
    return tx;
  }

  const uid = normalizeActingUserId(actingUserId);
  if (!uid || !isTransactionParticipant(tx, uid)) {
    return tx;
  }

  if (proofInput.declaredByUserId !== undefined) {
    const declaredId = normalizeActingUserId(proofInput.declaredByUserId);
    if (!declaredId || declaredId !== uid) {
      return tx;
    }
  }

  const escrowPending =
    tx.mode === 'escrow_optional' &&
    !evaluateEscrowActivation(tx, intermediaries).isActivated;

  if (escrowPending) {
    return tx;
  }

  const sanitizedProof: TransferProof = {
    ...proofInput,
    declaredByUserId: uid,
    isDeclarativeOnly: true,
    verified: false,
  };

  const updatedSteps = tx.steps.map((step, idx) =>
    idx === tx.steps.length - 2 && !step.completed
      ? { ...step, completed: true, timestamp: nowLabel }
      : step
  );

  const nextStatus =
    tx.status === 'awaiting_counterparty_confirmation'
      ? 'awaiting_counterparty_confirmation'
      : 'proof_declared';

  return {
    ...tx,
    status: nextStatus,
    proofs: [...tx.proofs, sanitizedProof],
    steps: updatedSteps,
    updatedAt: nowLabel,
  };
}

/**
 * Enregistre le consentement explicite d'une seule partie pour le séquestre facultatif.
 */
export function grantPartyEscrowConsent(
  tx: Transaction,
  party: TransactionParty,
  intermediaries: Intermediary[],
  actingUserId: string,
  nowLabel = 'À l’instant'
): Transaction {
  const uid = normalizeActingUserId(actingUserId);
  if (!uid) return tx;

  const authorizedParty = getAuthorizedPartyForTransaction(tx, uid);
  if (
    tx.mode !== 'escrow_optional' ||
    tx.status === 'completed' ||
    tx.status === 'cancelled' ||
    !authorizedParty ||
    party !== authorizedParty
  ) {
    return tx;
  }

  const nextTx: Transaction =
    party === 'buyer'
      ? {
          ...tx,
          buyerEscrowAccepted: true,
          buyerEscrowAcceptedAt: tx.buyerEscrowAcceptedAt || nowLabel,
          updatedAt: nowLabel,
        }
      : {
          ...tx,
          sellerEscrowAccepted: true,
          sellerEscrowAcceptedAt: tx.sellerEscrowAcceptedAt || nowLabel,
          updatedAt: nowLabel,
        };

  const evaluation = evaluateEscrowActivation(nextTx, intermediaries);

  return {
    ...nextTx,
    intermediaryHasCustodyAuth: evaluation.intermediaryLegallyAuthorized,
    status: evaluation.isActivated
      ? nextTx.status === 'awaiting_escrow_requirements'
        ? 'awaiting_payment'
        : nextTx.status
      : 'awaiting_escrow_requirements',
  };
}

/**
 * Enregistre la confirmation de réception d'UNE seule partie.
 */
export function confirmPartyReceipt(
  tx: Transaction,
  party: TransactionParty,
  intermediaries: Intermediary[],
  actingUserId: string,
  nowLabel = 'À l’instant'
): Transaction {
  const uid = normalizeActingUserId(actingUserId);
  if (!uid) return tx;

  const authorizedParty = getAuthorizedPartyForTransaction(tx, uid);
  if (
    tx.status === 'cancelled' ||
    tx.status === 'completed' ||
    !authorizedParty ||
    party !== authorizedParty
  ) {
    return tx;
  }

  if (tx.mode === 'escrow_optional') {
    const escrow = evaluateEscrowActivation(tx, intermediaries);
    if (!escrow.isActivated) {
      return tx;
    }
  }

  const nextTx: Transaction =
    party === 'buyer'
      ? {
          ...tx,
          buyerConfirmedReceipt: true,
          buyerConfirmedAt: tx.buyerConfirmedAt || nowLabel,
          updatedAt: nowLabel,
        }
      : {
          ...tx,
          sellerConfirmedReceipt: true,
          sellerConfirmedAt: tx.sellerConfirmedAt || nowLabel,
          updatedAt: nowLabel,
        };

  const completion = canTransitionToCompleted(nextTx, intermediaries);

  if (completion.allowed) {
    return {
      ...nextTx,
      status: 'completed',
      steps: nextTx.steps.map((step) => ({
        ...step,
        completed: true,
        timestamp: step.timestamp || nowLabel,
      })),
    };
  }

  return {
    ...nextTx,
    status: 'awaiting_counterparty_confirmation',
  };
}

/**
 * Règle d'annulation mutuelle :
 * - Exige un `actingUserId` valide et participant distinct.
 * - Une transaction `completed` ne peut jamais être annulée.
 * - Un participant (`offerOwnerId` ou `requesterId`) demande l'annulation.
 * - L'annulation définitive (`cancelled`) exige la confirmation de l'autre participant.
 */
export function canCancelTransaction(
  tx: Transaction,
  actingUserId: string
): RuleCheckResult {
  const uid = normalizeActingUserId(actingUserId);
  if (!uid) {
    return {
      allowed: false,
      reason: 'Identifiant utilisateur requis pour cette action.',
    };
  }
  if (tx.status === 'completed') {
    return {
      allowed: false,
      reason: 'Une transaction terminée (completed) ne peut jamais être annulée.',
    };
  }
  if (tx.status === 'cancelled') {
    return {
      allowed: false,
      reason: 'Cette transaction est déjà annulée.',
    };
  }
  const offerOwnerId = getTransactionOfferOwnerId(tx);
  const requesterId = getTransactionRequesterId(tx);
  if (!offerOwnerId || !requesterId || offerOwnerId === requesterId) {
    return {
      allowed: false,
      reason:
        'Transaction invalide : les identifiants du propriétaire et du demandeur doivent être distincts.',
    };
  }
  if (!isTransactionParticipant(tx, uid)) {
    return {
      allowed: false,
      reason:
        'Seuls les participants de la transaction peuvent demander ou confirmer son annulation.',
    };
  }
  return { allowed: true };
}

export function requestOrConfirmTransactionCancellation(
  tx: Transaction,
  actingUserId: string,
  reason?: string,
  nowLabel = 'À l’instant'
): Transaction {
  const uid = normalizeActingUserId(actingUserId);
  if (!uid) return tx;

  const check = canCancelTransaction(tx, uid);
  if (!check.allowed) {
    return tx;
  }

  const role = getParticipantRoleInTransaction(tx, uid);
  if (!role) {
    return tx;
  }

  // Empêche une même personne de soumettre ou confirmer deux fois l'annulation
  if (role === 'offer_owner' && tx.offerOwnerCancelRequested) {
    return tx;
  }
  if (role === 'requester' && tx.requesterCancelRequested) {
    return tx;
  }
  if (tx.cancellationRequestedByUserId && tx.cancellationRequestedByUserId === uid) {
    return tx;
  }

  const nextOwnerRequested =
    Boolean(tx.offerOwnerCancelRequested) || role === 'offer_owner';
  const nextRequesterRequested =
    Boolean(tx.requesterCancelRequested) || role === 'requester';

  const bothConfirmed = nextOwnerRequested && nextRequesterRequested;
  const trimmedReason = reason?.trim();

  return {
    ...tx,
    offerOwnerCancelRequested: nextOwnerRequested,
    offerOwnerCancelRequestedAt:
      role === 'offer_owner'
        ? tx.offerOwnerCancelRequestedAt || nowLabel
        : tx.offerOwnerCancelRequestedAt,
    requesterCancelRequested: nextRequesterRequested,
    requesterCancelRequestedAt:
      role === 'requester'
        ? tx.requesterCancelRequestedAt || nowLabel
        : tx.requesterCancelRequestedAt,
    cancellationRequestedByUserId: tx.cancellationRequestedByUserId || uid,
    cancellationConfirmedByUserId: bothConfirmed
      ? uid
      : tx.cancellationConfirmedByUserId,
    cancellationReason: trimmedReason || tx.cancellationReason,
    cancelledAt: bothConfirmed ? nowLabel : tx.cancelledAt,
    status: bothConfirmed ? 'cancelled' : tx.status,
    updatedAt: nowLabel,
  };
}

/**
 * Règles du cycle de vie des annonces :
 * - Seul le propriétaire authentifié peut réactiver son annonce.
 * - Une annonce liée à une transaction `completed` reste fermée (`closed`).
 * - Une annonce liée à une transaction active ne peut pas être réactivée.
 * - Une annonce expirée ne peut pas être réactivée.
 * - Après annulation confirmée (`cancelled`), l'annonce peut être réactivée par son propriétaire si elle est toujours valide.
 */
export function canReactivateOffer(
  offer: Offer,
  transactions: Transaction[],
  actingUserId: string,
  nowMs = Date.now()
): RuleCheckResult {
  const uid = normalizeActingUserId(actingUserId);
  if (!uid || !isOfferOwnedByUser(offer, uid)) {
    return {
      allowed: false,
      reason: 'Seul le propriétaire de l’annonce peut modifier son statut.',
    };
  }

  const linkedTxs = transactions.filter((tx) => tx.offerId === offer.id);
  if (linkedTxs.some((tx) => tx.status === 'completed')) {
    return {
      allowed: false,
      reason:
        'Cette annonce est liée à une transaction terminée et reste définitivement clôturée.',
    };
  }
  if (offer.status === 'closed') {
    return {
      allowed: false,
      reason: 'Une annonce clôturée ne peut pas être réactivée.',
    };
  }
  if (linkedTxs.some((tx) => isActiveTransactionStatus(tx.status))) {
    return {
      allowed: false,
      reason:
        'Impossible de réactiver l’annonce : une transaction active est actuellement en cours.',
    };
  }
  if (isOfferExpired(offer, nowMs)) {
    return {
      allowed: false,
      reason: 'Impossible de réactiver une annonce expirée.',
    };
  }

  return { allowed: true };
}

export function canUpdateOffer(
  offer: Offer,
  transactions: Transaction[],
  actingUserId: string
): RuleCheckResult {
  const uid = normalizeActingUserId(actingUserId);
  if (!uid || !isOfferOwnedByUser(offer, uid)) {
    return {
      allowed: false,
      reason: 'Seul le propriétaire de l’annonce peut la modifier.',
    };
  }
  if (offer.status === 'closed') {
    return {
      allowed: false,
      reason: 'Une annonce clôturée ne peut plus être modifiée.',
    };
  }
  const linkedTxs = transactions.filter((tx) => tx.offerId === offer.id);
  if (linkedTxs.some((tx) => isActiveTransactionStatus(tx.status))) {
    return {
      allowed: false,
      reason:
        'Impossible de modifier une annonce liée à une transaction active.',
    };
  }
  if (linkedTxs.some((tx) => tx.status === 'completed')) {
    return {
      allowed: false,
      reason:
        'Une annonce liée à une transaction terminée ne peut plus être modifiée.',
    };
  }
  return { allowed: true };
}

export function canDeleteOffer(
  offer: Offer,
  transactions: Transaction[],
  actingUserId: string
): RuleCheckResult {
  const uid = normalizeActingUserId(actingUserId);
  if (!uid || !isOfferOwnedByUser(offer, uid)) {
    return {
      allowed: false,
      reason: 'Seul le propriétaire de l’annonce peut la retirer.',
    };
  }
  const linkedTxs = transactions.filter((tx) => tx.offerId === offer.id);
  if (linkedTxs.some((tx) => isActiveTransactionStatus(tx.status))) {
    return {
      allowed: false,
      reason:
        'Impossible de retirer une annonce liée à une transaction active.',
    };
  }
  if (linkedTxs.some((tx) => tx.status === 'completed')) {
    return {
      allowed: false,
      reason:
        'Une annonce liée à une transaction terminée est archivée comme clôturée.',
    };
  }
  return { allowed: true };
}

export function applyCompletedTransactionToOffers(
  offers: Offer[],
  tx: Transaction
): Offer[] {
  if (tx.status !== 'completed') return offers;
  return offers.map((offer) =>
    offer.id === tx.offerId ? { ...offer, status: 'closed', requestsCount: 0 } : offer
  );
}

export function syncOffersPendingRequestsCount(
  offers: Offer[],
  requests: ExchangeRequest[]
): Offer[] {
  const pendingCountsByOfferId: Record<string, number> = {};
  for (const req of requests) {
    if (req.status === 'pending') {
      pendingCountsByOfferId[req.offerId] =
        (pendingCountsByOfferId[req.offerId] || 0) + 1;
    }
  }
  return offers.map((offer) => ({
    ...offer,
    requestsCount: pendingCountsByOfferId[offer.id] || 0,
  }));
}

function isWantedOptionMatchingOffer(
  offer: Offer,
  selectedOption: WantedOption
): boolean {
  const matched = offer.wantedOptions.find(
    (opt) => opt.id === selectedOption.id
  );
  if (!matched) return false;
  if (!(selectedOption.amount > 0) || matched.amount !== selectedOption.amount) {
    return false;
  }
  if (matched.category !== selectedOption.category) return false;
  if (matched.assetType !== selectedOption.assetType) return false;
  if (matched.unit !== selectedOption.unit) return false;
  if ((matched.network || '') !== (selectedOption.network || '')) return false;
  if ((matched.partnerId || '') !== (selectedOption.partnerId || '')) return false;
  return true;
}

export function isPaymentMethodAllowedForOffer(
  offer: Pick<Offer, 'paymentMethods'>,
  proposedPaymentMethod?: string | null
): boolean {
  if (typeof proposedPaymentMethod !== 'string') return false;
  const normalized = proposedPaymentMethod.trim();
  if (!normalized) return false;
  return offer.paymentMethods.some((method) => method.trim() === normalized);
}

/**
 * Règles des demandes d'échange (`ExchangeRequest`) :
 * - Seul un utilisateur doté d'un identifiant valide peut soumettre une demande.
 * - L'annonce doit être active, non expirée, sans transaction active et sans transaction `completed`.
 * - L'option choisie doit exister dans `offer.wantedOptions` et correspondre exactement (actif, quantité, réseau).
 * - Le moyen de paiement proposé doit obligatoirement appartenir à `offer.paymentMethods`.
 * - Une demande `pending` ne crée aucune transaction et n'ouvre aucun accès aux données privées.
 */
export function canCreateExchangeRequest(
  offer: Offer,
  requesterId: string,
  existingRequests: ExchangeRequest[],
  transactions: Transaction[],
  selectedOption?: WantedOption,
  nowMs = Date.now(),
  proposedPaymentMethod?: string
): RuleCheckResult {
  const uid = normalizeActingUserId(requesterId);
  if (!uid) {
    return {
      allowed: false,
      reason: 'Une session membre valide est requise pour soumettre une demande.',
    };
  }
  if (offer.status !== 'active') {
    return {
      allowed: false,
      reason: 'Cette annonce n’est pas active et n’accepte pas de demande.',
    };
  }
  if (isOfferExpired(offer, nowMs)) {
    return {
      allowed: false,
      reason: 'Cette annonce est expirée et n’accepte plus de demande.',
    };
  }

  const linkedTxs = transactions.filter((tx) => tx.offerId === offer.id);
  if (linkedTxs.some((tx) => tx.status === 'completed')) {
    return {
      allowed: false,
      reason:
        'Cette annonce est liée à une transaction terminée et ne peut plus recevoir de demande.',
    };
  }
  if (linkedTxs.some((tx) => isActiveTransactionStatus(tx.status))) {
    return {
      allowed: false,
      reason:
        'Cette annonce est déjà engagée dans une transaction active et n’accepte pas de demande.',
    };
  }

  const offerOwnerId = normalizeActingUserId(getOfferOwnerId(offer));
  if (!offerOwnerId || offerOwnerId === uid) {
    return {
      allowed: false,
      reason: 'Vous ne pouvez pas envoyer une demande sur votre propre annonce.',
    };
  }

  const hasPending = existingRequests.some(
    (req) =>
      req.offerId === offer.id &&
      req.requesterId === uid &&
      req.status === 'pending'
  );
  if (hasPending) {
    return {
      allowed: false,
      reason: 'Vous avez déjà une demande en attente sur cette annonce.',
    };
  }

  if (selectedOption && !isWantedOptionMatchingOffer(offer, selectedOption)) {
    return {
      allowed: false,
      reason:
        'L’option sélectionnée (actif, quantité ou réseau) ne correspond pas à cette annonce.',
    };
  }

  if (
    proposedPaymentMethod !== undefined &&
    !isPaymentMethodAllowedForOffer(offer, proposedPaymentMethod)
  ) {
    return {
      allowed: false,
      reason:
        'Le moyen de transfert proposé doit figurer parmi ceux acceptés sur l’annonce.',
    };
  }

  return { allowed: true };
}

export interface CreateExchangeRequestInput {
  offer: Offer;
  requesterId: string;
  requesterName: string;
  requesterCountry: string;
  selectedOption: WantedOption;
  proposedPaymentMethod: string;
  message?: string;
  existingRequests: ExchangeRequest[];
  transactions: Transaction[];
  nowLabel?: string;
  nowMs?: number;
  requestId?: string;
}

export function createExchangeRequest(
  input: CreateExchangeRequestInput
): { ok: true; request: ExchangeRequest } | { ok: false; reason: string } {
  const check = canCreateExchangeRequest(
    input.offer,
    input.requesterId,
    input.existingRequests,
    input.transactions,
    input.selectedOption,
    input.nowMs
  );
  if (!check.allowed) {
    return {
      ok: false,
      reason: check.reason || 'Demande impossible sur cette annonce.',
    };
  }

  const matchedOption = input.offer.wantedOptions.find(
    (opt) => opt.id === input.selectedOption.id
  );
  if (!matchedOption) {
    return {
      ok: false,
      reason: 'L’option sélectionnée n’appartient pas à cette annonce.',
    };
  }

  const rawPaymentMethod =
    typeof input.proposedPaymentMethod === 'string'
      ? input.proposedPaymentMethod.trim()
      : '';
  if (!rawPaymentMethod) {
    return {
      ok: false,
      reason:
        'Veuillez sélectionner un moyen de transfert valide parmi ceux proposés sur l’annonce.',
    };
  }
  const matchedPaymentMethod = input.offer.paymentMethods.find(
    (method) => method.trim() === rawPaymentMethod
  );
  if (!matchedPaymentMethod) {
    return {
      ok: false,
      reason:
        'Le moyen de transfert proposé n’appartient pas aux moyens acceptés sur cette annonce.',
    };
  }

  const uid = normalizeActingUserId(input.requesterId)!;
  const now = input.nowLabel || 'À l’instant';
  const offerOwnerId = getOfferOwnerId(input.offer);

  const request: ExchangeRequest = {
    id: input.requestId || `req-${Date.now()}`,
    offerId: input.offer.id,
    offerOwnerId,
    offerOwnerName: input.offer.authorName,
    requesterId: uid,
    requesterName: input.requesterName,
    requesterCountry: input.requesterCountry,
    selectedOptionId: matchedOption.id,
    selectedOptionLabel: `${matchedOption.amount} ${matchedOption.displayLabel}`,
    selectedOptionAmount: matchedOption.amount,
    selectedOptionUnit: matchedOption.unit,
    proposedPaymentMethod: matchedPaymentMethod,
    message: input.message?.trim() || undefined,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
    isDemo: input.offer.isDemo,
  };

  return { ok: true, request };
}

export interface AcceptExchangeRequestInput {
  request: ExchangeRequest;
  offer: Offer;
  allRequests: ExchangeRequest[];
  transactions: Transaction[];
  actingUserId: string;
  intermediary?: Intermediary;
  nowLabel?: string;
  nowMs?: number;
  transactionId?: string;
  reference?: string;
}

export type AcceptExchangeRequestResult =
  | {
      ok: true;
      acceptedRequest: ExchangeRequest;
      updatedRequests: ExchangeRequest[];
      updatedOffer: Offer;
      createdTransaction: Transaction;
    }
  | {
      ok: false;
      reason: string;
    };

/**
 * Accepte une demande `pending` (propriétaire de l'annonce uniquement) :
 * - Vérifie que l'annonce est active, non expirée et sans transaction active/terminée.
 * - Suspend immédiatement l'annonce (`paused`) et met son compteur de demandes en attente à 0.
 * - Crée une transaction officielle avec les identifiants neutres `offerOwnerId` et `requesterId`.
 * - Refuse automatiquement les autres demandes `pending` concurrentes sur la même annonce.
 */
export function acceptExchangeRequest(
  input: AcceptExchangeRequestInput
): AcceptExchangeRequestResult {
  const { request, offer, allRequests, transactions } = input;
  const uid = normalizeActingUserId(input.actingUserId);
  const offerOwnerId = normalizeActingUserId(getOfferOwnerId(offer));
  const requesterId = normalizeActingUserId(request.requesterId);

  if (!uid || !offerOwnerId || !requesterId) {
    return {
      ok: false,
      reason: 'Identifiants membres requis pour accepter cette demande.',
    };
  }
  if (request.status !== 'pending') {
    return {
      ok: false,
      reason: 'Seule une demande en attente peut être acceptée.',
    };
  }
  if (request.offerId !== offer.id) {
    return {
      ok: false,
      reason: 'La demande ne correspond pas à cette annonce.',
    };
  }
  if (uid !== request.offerOwnerId || !isOfferOwnedByUser(offer, uid)) {
    return {
      ok: false,
      reason: 'Seul le propriétaire de l’annonce peut accepter une demande.',
    };
  }
  if (uid === requesterId || offerOwnerId === requesterId) {
    return {
      ok: false,
      reason: 'Le propriétaire ne peut pas accepter sa propre demande.',
    };
  }
  if (offer.status !== 'active') {
    return {
      ok: false,
      reason: 'L’annonce doit être active pour accepter une demande.',
    };
  }
  if (isOfferExpired(offer, input.nowMs)) {
    return {
      ok: false,
      reason: 'Impossible d’accepter une demande sur une annonce expirée.',
    };
  }
  const linkedTxs = transactions.filter((tx) => tx.offerId === offer.id);
  if (linkedTxs.some((tx) => tx.status === 'completed')) {
    return {
      ok: false,
      reason: 'Cette annonce est déjà liée à une transaction terminée.',
    };
  }
  if (linkedTxs.some((tx) => isActiveTransactionStatus(tx.status))) {
    return {
      ok: false,
      reason: 'Une transaction active existe déjà pour cette annonce.',
    };
  }
  if (!offer.wantedOptions.some((opt) => opt.id === request.selectedOptionId)) {
    return {
      ok: false,
      reason: 'L’option de la demande ne correspond plus à cette annonce.',
    };
  }

  const now = input.nowLabel || 'À l’instant';
  const txId = input.transactionId || `tx-${Date.now()}`;
  const reference =
    input.reference ||
    `CR-2026-${String(Math.floor(1000 + Math.random() * 9000))}`;

  const isEscrow = offer.transactionMode === 'escrow_optional';
  const eligibleIntermediary =
    isEscrow &&
    input.intermediary &&
    evaluateIntermediaryForEscrow(input.intermediary, offer.country).eligible
      ? input.intermediary
      : undefined;

  const initialStatus: TransactionStatus = isEscrow
    ? 'awaiting_escrow_requirements'
    : 'initiated';

  const steps = isEscrow
    ? [
        { label: 'Demande d’échange acceptée', completed: true, timestamp: now },
        {
          label: `Séquestre facultatif en attente (consentements du Propriétaire de l’annonce et du Demandeur + habilitation légale vérifiée dans ${offer.country} requis)`,
          completed: false,
        },
        { label: 'Transfert externe et déclaration indicative', completed: false },
        { label: 'Confirmations mutuelles (2/2)', completed: false },
      ]
    : [
        { label: 'Demande d’échange acceptée', completed: true, timestamp: now },
        { label: 'Transfert externe en attente de déclaration', completed: false },
        { label: 'Confirmations mutuelles (2/2)', completed: false },
      ];

  const createdTransaction: Transaction = {
    id: txId,
    reference,
    offerId: offer.id,
    requestId: request.id,
    offerOwnerId,
    requesterId,
    ownerId: offerOwnerId,
    buyerId: requesterId,
    sellerId: offerOwnerId,
    assetType: offer.assetType,
    assetAmount: offer.available.amount,
    assetLabel: offer.assetLabel,
    counterValue: request.selectedOptionAmount,
    counterCurrency: request.selectedOptionUnit,
    country: offer.country,
    buyerName: request.requesterName,
    sellerName: offer.authorName,
    currentUserSide: 'buy',
    mode: offer.transactionMode,
    buyerEscrowAccepted: false,
    sellerEscrowAccepted: false,
    buyerConfirmedReceipt: false,
    sellerConfirmedReceipt: false,
    offerOwnerCancelRequested: false,
    requesterCancelRequested: false,
    intermediaryId: eligibleIntermediary?.id,
    intermediaryName: eligibleIntermediary?.fullName,
    intermediaryHasCustodyAuth: false,
    paymentMethod: request.proposedPaymentMethod,
    status: initialStatus,
    steps,
    proofs: [],
    createdAt: now,
    updatedAt: now,
    isDemo: offer.isDemo,
  };

  const acceptedRequest: ExchangeRequest = {
    ...request,
    status: 'accepted',
    transactionId: txId,
    acceptedAt: now,
    updatedAt: now,
  };

  const updatedRequests = allRequests.map((item) => {
    if (item.id === request.id) return acceptedRequest;
    if (item.offerId === offer.id && item.status === 'pending') {
      return {
        ...item,
        status: 'rejected' as const,
        rejectedAt: now,
        updatedAt: now,
        decisionReason:
          'Annonce suspendue suite à l’acceptation d’une autre demande.',
      };
    }
    return item;
  });

  const updatedOffer: Offer = {
    ...offer,
    status: 'paused',
    requestsCount: 0,
  };

  return {
    ok: true,
    acceptedRequest,
    updatedRequests,
    updatedOffer,
    createdTransaction,
  };
}

export function rejectExchangeRequest(
  request: ExchangeRequest,
  actingUserId: string,
  reason?: string,
  nowLabel = 'À l’instant'
): ExchangeRequest {
  const uid = normalizeActingUserId(actingUserId);
  if (!uid || request.status !== 'pending' || uid !== request.offerOwnerId) {
    return request;
  }
  return {
    ...request,
    status: 'rejected',
    decisionReason: reason?.trim() || request.decisionReason,
    rejectedAt: nowLabel,
    updatedAt: nowLabel,
  };
}

export function cancelExchangeRequest(
  request: ExchangeRequest,
  actingUserId: string,
  nowLabel = 'À l’instant'
): ExchangeRequest {
  const uid = normalizeActingUserId(actingUserId);
  if (!uid || request.status !== 'pending' || uid !== request.requesterId) {
    return request;
  }
  return {
    ...request,
    status: 'cancelled',
    cancelledAt: nowLabel,
    updatedAt: nowLabel,
  };
}
