import type {
  DisputeStatus,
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
    case 'awaiting_seller_escrow_consent':
      return { label: 'Accord vendeur séquestre requis', tone: 'warning' };
    case 'awaiting_payment':
      return { label: 'En attente de transfert externe', tone: 'warning' };
    case 'proof_declared':
      return { label: 'Preuve déclarative soumise', tone: 'gold' };
    case 'completed':
      return { label: 'Terminée et confirmée', tone: 'success' };
    case 'disputed':
      return { label: 'En litige', tone: 'danger' };
    case 'cancelled':
      return { label: 'Annulée', tone: 'neutral' };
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
      return { label: 'Profil vérifié', tone: 'success' };
    case 'pending':
      return { label: 'Vérification en cours', tone: 'warning' };
    case 'unverified':
      return { label: 'Non vérifié', tone: 'danger' };
  }
}

export function getDisputeStatusMeta(status: DisputeStatus): {
  label: string;
  tone: SemanticTone;
} {
  switch (status) {
    case 'open':
      return { label: 'Ouvert', tone: 'danger' };
    case 'under_review':
      return { label: 'En cours d’examen', tone: 'warning' };
    case 'resolved_buyer':
      return { label: 'Décision : Acheteur', tone: 'success' };
    case 'resolved_seller':
      return { label: 'Décision : Vendeur', tone: 'success' };
    case 'closed':
      return { label: 'Dossier clôturé', tone: 'neutral' };
  }
}

export function getTransactionModeLabel(mode: TransactionMode): string {
  return mode === 'escrow_optional' ? 'Séquestre facultatif' : 'P2P direct';
}
