import type {
  Intermediary,
  Transaction,
  TransferProof,
} from '../types/coris';

export type TransactionParty = 'buyer' | 'seller';

export function getAuthorizedPartyForTransaction(
  tx: Pick<Transaction, 'currentUserSide'>
): TransactionParty {
  return tx.currentUserSide === 'buy' ? 'buyer' : 'seller';
}

export interface EscrowEvaluation {
  isOptionalEscrow: boolean;
  buyerConsented: boolean;
  sellerConsented: boolean;
  hasDesignatedIntermediary: boolean;
  intermediaryIsActive: boolean;
  intermediaryCoversCountry: boolean;
  intermediaryLegallyAuthorized: boolean;
  isActivated: boolean;
  blockingReasons: string[];
}

export interface CompletionCheck {
  allowed: boolean;
  reason?: string;
}

/**
 * Évalue strictement si un séquestre facultatif peut être considéré comme activé.
 * Exigences cumulatives obligatoires :
 * 1. Le mode de la transaction doit être `escrow_optional`.
 * 2. Consentement explicite et distinct de l'acheteur (`buyerEscrowAccepted`).
 * 3. Consentement explicite et distinct du vendeur (`sellerEscrowAccepted`).
 * 4. Un intermédiaire actif couvrant le pays concerné ET disposant d'une
 *    habilitation légale officiellement vérifiée (`legalCustodyAuthorized` +
 *    `legalAuthorizationVerified` + `legalAuthReference` non vide).
 *    Un simple profil vérifié ou un bouton d'administration ne suffit jamais.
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
      intermediaryLegallyAuthorized: false,
      isActivated: false,
      blockingReasons: [],
    };
  }

  const intermediary = tx.intermediaryId
    ? intermediaries.find((item) => item.id === tx.intermediaryId)
    : undefined;

  const hasDesignatedIntermediary = Boolean(intermediary);
  const intermediaryIsActive = Boolean(intermediary?.active);
  const intermediaryCoversCountry = Boolean(
    intermediary &&
      (intermediary.country === tx.country ||
        intermediary.coveredCountries.includes(tx.country))
  );
  const intermediaryLegallyAuthorized = Boolean(
    intermediary &&
      intermediary.legalCustodyAuthorized === true &&
      intermediary.legalAuthorizationVerified === true &&
      Boolean(intermediary.legalAuthReference?.trim())
  );

  const blockingReasons: string[] = [];
  if (!buyerConsented) {
    blockingReasons.push('Consentement explicite de l’acheteur requis.');
  }
  if (!sellerConsented) {
    blockingReasons.push('Consentement explicite du vendeur requis.');
  }
  if (!hasDesignatedIntermediary) {
    blockingReasons.push(
      `Aucun intermédiaire désigné pour ${tx.country}.`
    );
  } else {
    if (!intermediaryIsActive) {
      blockingReasons.push('L’intermédiaire désigné est actuellement inactif.');
    }
    if (!intermediaryCoversCountry) {
      blockingReasons.push(
        `L’intermédiaire désigné ne couvre pas le pays concerné (${tx.country}).`
      );
    }
    if (!intermediaryLegallyAuthorized) {
      blockingReasons.push(
        `Aucune habilitation légale officielle vérifiée pour cet intermédiaire dans le pays (${tx.country}).`
      );
    }
  }

  const isActivated =
    buyerConsented &&
    sellerConsented &&
    hasDesignatedIntermediary &&
    intermediaryIsActive &&
    intermediaryCoversCountry &&
    intermediaryLegallyAuthorized;

  return {
    isOptionalEscrow: true,
    buyerConsented,
    sellerConsented,
    hasDesignatedIntermediary,
    intermediaryIsActive,
    intermediaryCoversCountry,
    intermediaryLegallyAuthorized,
    isActivated,
    blockingReasons,
  };
}

/**
 * Vérifie si une transaction peut légalement et métier passer au statut `completed`.
 * Un seul membre ne peut jamais faire passer une transaction à `completed`.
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

  if (tx.mode === 'escrow_optional') {
    const escrow = evaluateEscrowActivation(tx, intermediaries);
    if (!escrow.isActivated) {
      return {
        allowed: false,
        reason:
          'Le séquestre facultatif est en attente : les deux consentements explicites et un intermédiaire légalement habilité dans le pays sont requis.',
      };
    }
  }

  if (!tx.buyerConfirmedReceipt && !tx.sellerConfirmedReceipt) {
    return {
      allowed: false,
      reason:
        'Les confirmations distinctes de l’acheteur et du vendeur sont requises.',
    };
  }

  if (!tx.buyerConfirmedReceipt) {
    return {
      allowed: false,
      reason:
        'La confirmation de réception de l’acheteur reste obligatoire avant la clôture.',
    };
  }

  if (!tx.sellerConfirmedReceipt) {
    return {
      allowed: false,
      reason:
        'La confirmation de réception du vendeur reste obligatoire avant la clôture.',
    };
  }

  return { allowed: true };
}

/**
 * Enregistre une preuve purement déclarative (ou un TXID saisi manuellement).
 * Ne vérifie jamais automatiquement un transfert externe et ne marque jamais
 * la transaction comme confirmée ou terminée.
 */
export function applyDeclarativeProof(
  tx: Transaction,
  proofInput: Omit<TransferProof, 'isDeclarativeOnly' | 'verified'>,
  intermediaries: Intermediary[],
  nowLabel = 'À l’instant'
): Transaction {
  if (tx.status === 'completed' || tx.status === 'cancelled') {
    return tx;
  }

  const escrowPending =
    tx.mode === 'escrow_optional' &&
    !evaluateEscrowActivation(tx, intermediaries).isActivated;

  if (escrowPending) {
    return tx;
  }

  const sanitizedProof: TransferProof = {
    ...proofInput,
    isDeclarativeOnly: true,
    verified: false,
  };

  const updatedSteps = tx.steps.map((step, idx) =>
    idx === tx.steps.length - 2 && !step.completed
      ? { ...step, completed: true, timestamp: nowLabel }
      : step
  );

  // Une preuve déclarative ou un TXID ne confirme jamais la réception et ne passe jamais à completed.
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
 * Enregistre le consentement explicite d'une seule partie (acheteur OU vendeur)
 * pour le séquestre facultatif. Tant que les deux consentements ET l'habilitation
 * légale dans le pays ne sont pas réunis, le séquestre reste en attente (`awaiting_escrow_requirements`).
 */
export function grantPartyEscrowConsent(
  tx: Transaction,
  party: TransactionParty,
  intermediaries: Intermediary[],
  nowLabel = 'À l’instant'
): Transaction {
  if (
    tx.mode !== 'escrow_optional' ||
    tx.status === 'completed' ||
    tx.status === 'cancelled' ||
    party !== getAuthorizedPartyForTransaction(tx)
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
 * Enregistre la confirmation de réception d'UNE seule partie (`buyer` ou `seller`).
 * - Ne peut jamais valider les deux parties en une seule action.
 * - Ne passe au statut `completed` que lorsque `buyerConfirmedReceipt && sellerConfirmedReceipt`
 *   (et que l'éventuel séquestre facultatif remplit toutes ses conditions).
 */
export function confirmPartyReceipt(
  tx: Transaction,
  party: TransactionParty,
  intermediaries: Intermediary[],
  nowLabel = 'À l’instant'
): Transaction {
  if (
    tx.status === 'cancelled' ||
    tx.status === 'completed' ||
    party !== getAuthorizedPartyForTransaction(tx)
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
