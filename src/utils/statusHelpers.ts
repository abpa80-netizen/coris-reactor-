import type {
  ExchangeRequestStatus,
  OfferStatus,
  TransactionMode,
  TransactionStatus,
  VerificationStatus,
} from '../types/coris';
import type { SemanticTone } from '../components/ui/StatusBadge';

export function getTransactionStatusMeta(status: TransactionStatus): {
  label: string;
  tone: SemanticTone;
} {
  switch (status) {
    case 'initiated':
      return { label: 'Initiée', tone: 'navy' };
    case 'awaiting_escrow_requirements':
      return { label: 'Séquestre en attente (conditions requises)', tone: 'warning' };
    case 'awaiting_payment':
      return { label: 'En attente de transfert externe', tone: 'warning' };
    case 'proof_declared':
      return { label: 'Preuve déclarative soumise (non vérifiée)', tone: 'gold' };
    case 'awaiting_counterparty_confirmation':
      return { label: 'Confirmation mutuelle en attente (1/2)', tone: 'gold' };
    case 'completed':
      return { label: 'Terminée et confirmée (2/2)', tone: 'success' };
    case 'cancelled':
      return { label: 'Annulée', tone: 'neutral' };
  }
}

export function getExchangeRequestStatusMeta(status: ExchangeRequestStatus): {
  label: string;
  tone: SemanticTone;
} {
  switch (status) {
    case 'pending':
      return { label: 'En attente de décision', tone: 'warning' };
    case 'accepted':
      return { label: 'Acceptée (transaction créée)', tone: 'success' };
    case 'rejected':
      return { label: 'Refusée', tone: 'neutral' };
    case 'cancelled':
      return { label: 'Retirée par le demandeur', tone: 'neutral' };
  }
}

export function getOfferStatusMeta(status: OfferStatus): {
  label: string;
  tone: SemanticTone;
} {
  switch (status) {
    case 'active':
      return { label: 'Active', tone: 'success' };
    case 'paused':
      return { label: 'Suspendue', tone: 'warning' };
    case 'closed':
      return { label: 'Clôturée', tone: 'neutral' };
  }
}

export function getVerificationMeta(status: VerificationStatus): {
  label: string;
  tone: SemanticTone;
} {
  switch (status) {
    case 'verified':
      return { label: 'Profil déclaratif', tone: 'navy' };
    case 'pending':
      return { label: 'Profil déclaratif', tone: 'navy' };
    case 'unverified':
      return { label: 'Profil déclaratif (non vérifié KYC)', tone: 'neutral' };
  }
}

export function getTransactionModeLabel(mode: TransactionMode): string {
  return mode === 'escrow_optional' ? 'Séquestre facultatif' : 'P2P direct';
}
