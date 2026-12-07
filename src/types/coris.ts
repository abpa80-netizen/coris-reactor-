export type ModuleId =
  | 'dashboard'
  | 'marketplace'
  | 'publish'
  | 'my-offers'
  | 'transactions'
  | 'messaging'
  | 'profile'
  | 'intermediaries'
  | 'disputes'
  | 'admin';

export type LanguageCode = 'fr' | 'en';

export type OfferSide = 'buy' | 'sell';

export type AssetType = 'Reactor' | 'MLC' | 'Devise externe';

export type ExternalCurrency = 'XOF' | 'XAF' | 'EUR' | 'USD' | 'CAD' | 'USDT (TRC20)' | 'USDT (BEP20)' | 'USDC (BEP20)';

export type TransactionMode = 'p2p_direct' | 'escrow_optional';

export type OfferStatus = 'active' | 'paused' | 'closed';

export type VerificationStatus = 'unverified' | 'pending' | 'verified';

export type UserRole = 'member' | 'intermediary' | 'admin';

export type TransactionStatus =
  | 'initiated'
  | 'awaiting_seller_escrow_consent'
  | 'awaiting_payment'
  | 'proof_declared'
  | 'completed'
  | 'disputed'
  | 'cancelled';

export interface UserProfile {
  id: string;
  fullName: string;
  handle: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  role: UserRole;
  verificationStatus: VerificationStatus;
  kycLevel: 'Niveau 1 — Identité' | 'Niveau 2 — Complet' | 'En attente';
  joinedAt: string;
  completedExchanges: number;
  preferredLanguage: LanguageCode;
  bio: string;
  isDemo: true;
}

export interface Offer {
  id: string;
  authorId: string;
  authorName: string;
  authorCountry: string;
  authorVerified: boolean;
  authorCompletedCount: number;
  side: OfferSide;
  assetType: AssetType;
  assetLabel: string;
  amount: number;
  unitPrice: number;
  settlementCurrency: ExternalCurrency;
  minAmount: number;
  maxAmount: number;
  country: string;
  paymentMethods: string[];
  transactionMode: TransactionMode;
  escrowOptionalNote?: string;
  terms: string;
  status: OfferStatus;
  createdAt: string;
  requestsCount: number;
  isDemo: true;
}

export interface TransferProof {
  id: string;
  declaredBy: string;
  networkOrChannel: string;
  amountLabel: string;
  recipientLabel: string;
  txid?: string;
  note?: string;
  declaredAt: string;
  isDeclarativeOnly: true;
}

export interface TransactionStep {
  label: string;
  completed: boolean;
  timestamp?: string;
}

export interface Transaction {
  id: string;
  reference: string;
  offerId: string;
  assetType: AssetType;
  assetAmount: number;
  assetLabel: string;
  counterValue: number;
  counterCurrency: ExternalCurrency;
  country: string;
  buyerName: string;
  sellerName: string;
  currentUserSide: OfferSide;
  mode: TransactionMode;
  sellerEscrowAccepted: boolean;
  intermediaryId?: string;
  intermediaryName?: string;
  intermediaryHasCustodyAuth?: boolean;
  paymentMethod: string;
  status: TransactionStatus;
  steps: TransactionStep[];
  proofs: TransferProof[];
  createdAt: string;
  updatedAt: string;
  isDemo: true;
}

export interface Intermediary {
  id: string;
  fullName: string;
  organization?: string;
  country: string;
  city: string;
  coveredCountries: string[];
  active: boolean;
  kycVerified: boolean;
  legalCustodyAuthorized: boolean;
  legalAuthReference?: string;
  roleScopeDescription: string;
  languages: string[];
  completedCoordinations: number;
  isDemo: true;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  isCurrentUser: boolean;
  content: string;
  sentAt: string;
}

export interface Conversation {
  id: string;
  peerName: string;
  peerCountry: string;
  peerVerified: boolean;
  relatedReference?: string;
  unreadCount: number;
  lastMessageAt: string;
  messages: ChatMessage[];
  isDemo: true;
}

export type DisputeStatus = 'open' | 'under_review' | 'resolved_buyer' | 'resolved_seller' | 'closed';

export interface Dispute {
  id: string;
  reference: string;
  transactionReference: string;
  openedBy: string;
  reason: string;
  description: string;
  evidenceItems: string[];
  status: DisputeStatus;
  decisionSummary?: string;
  openedAt: string;
  updatedAt: string;
  isDemo: true;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  category: 'Membre' | 'Offre' | 'Transaction' | 'Intermédiaire' | 'Litige' | 'Paramètre';
  timestamp: string;
  detail: string;
  isDemo: true;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  targetModule: ModuleId;
}

export interface PlatformSettings {
  platformName: string;
  escrowRequiresExplicitSellerConsent: boolean;
  allowExternalOnChainAutoCheck: false;
  supportedCryptoNetworks: string[];
  defaultLanguage: LanguageCode;
  maintenanceMode: boolean;
}
