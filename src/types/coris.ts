export type ModuleId =
  | 'dashboard'
  | 'marketplace'
  | 'publish'
  | 'my-offers'
  | 'transactions'
  | 'messaging'
  | 'account'
  | 'menu'
  | 'intermediaries';

export type LanguageCode = 'fr' | 'en';

export type OfferSide = 'buy' | 'sell';

export type AssetType = 'Reactor' | 'MLC' | 'Devise externe';

export type ExchangeAssetCategory =
  | 'Reactor'
  | 'MLC'
  | 'Partner'
  | 'USDT'
  | 'USDC'
  | 'Fiat';

export type CryptoNetwork = 'TRC20' | 'BEP20';

export type ExternalCurrency =
  | 'XOF'
  | 'XAF'
  | 'EUR'
  | 'USD'
  | 'MAD'
  | 'CAD'
  | 'USDT (TRC20)'
  | 'USDT (BEP20)'
  | 'USDC (BEP20)';

export type TransactionMode = 'p2p_direct' | 'escrow_optional';

export type OfferStatus = 'active' | 'paused' | 'closed';

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'grandfathered';

export type UserRole = 'member' | 'intermediary' | 'admin';

export type ContactPrivacy = 'internal_only' | 'accepted_transaction_only';

export type TransactionStatus =
  | 'initiated'
  | 'awaiting_escrow_requirements'
  | 'awaiting_payment'
  | 'proof_declared'
  | 'awaiting_counterparty_confirmation'
  | 'completed'
  | 'cancelled';

export type ExchangeRequestStatus =
  | 'pending'
  | 'accepted'
  | 'rejected'
  | 'cancelled';

export interface ExchangeRequest {
  id: string;
  offerId: string;
  offerOwnerId: string;
  offerOwnerName: string;
  requesterId: string;
  requesterName: string;
  requesterCountry: string;
  selectedOptionId: string;
  selectedOptionLabel: string;
  selectedOptionAmount: number;
  selectedOptionUnit: string;
  proposedPaymentMethod: string;
  message?: string;
  status: ExchangeRequestStatus;
  transactionId?: string;
  decisionReason?: string;
  createdAt: string;
  updatedAt: string;
  acceptedAt?: string;
  rejectedAt?: string;
  cancelledAt?: string;
  isDemo?: boolean;
}

export interface UserProfile {
  id: string;
  authUserId?: string;
  fullName: string;
  handle: string;
  email: string;
  phone: string;
  isAnonymous?: boolean;
  country: string;
  city: string;
  role: UserRole;
  verificationStatus: VerificationStatus;
  kycLevel: 'Non vérifié (déclaratif)' | 'En attente';
  joinedAt: string;
  completedExchanges: number;
  preferredLanguage: LanguageCode;
  contactPrivacy: ContactPrivacy;
  bio: string;
  avatarUrl?: string;
  avatarTone?: 'gold' | 'teal' | 'indigo' | 'emerald';
  isDemo?: boolean;
}

export interface PublicMemberSummary {
  id: string;
  fullName: string;
  handle: string;
  country: string;
  avatarUrl?: string;
  avatarTone?: UserProfile['avatarTone'];
  contactPrivacy: ContactPrivacy;
}

export interface OfferAssetLeg {
  category: ExchangeAssetCategory;
  assetType: AssetType;
  amount: number;
  unit: string;
  network?: CryptoNetwork;
  displayLabel: string;
  partnerId?: string;
  logoPath?: string;
  confirmedSymbol?: string | null;
}

export interface WantedOption extends OfferAssetLeg {
  id: string;
}

export interface Offer {
  id: string;
  authorId: string;
  ownerId?: string;
  authorName: string;
  authorCountry: string;
  authorVerified: boolean;
  authorCompletedCount: number;
  assetType: AssetType;
  assetLabel: string;
  available: OfferAssetLeg;
  wantedOptions: WantedOption[];
  country: string;
  paymentMethods: string[];
  transactionMode: TransactionMode;
  preferredIntermediaryId?: string;
  escrowConsentConfirmed?: boolean;
  escrowOptionalNote?: string;
  terms: string;
  contactDisplay: string;
  /** Le propriétaire autorise explicitement WhatsApp pour cette annonce. */
  whatsappContactEnabled?: boolean;
  status: OfferStatus;
  createdAt: string;
  expiresAt?: string;
  validUntil?: string;
  requestsCount: number;
  isDemo?: boolean;
}

export interface TransferProof {
  id: string;
  declaredByUserId?: string;
  declaredBy: string;
  networkOrChannel: string;
  amountLabel: string;
  recipientLabel: string;
  txid?: string;
  note?: string;
  declaredAt: string;
  isDeclarativeOnly: true;
  verified: false;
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
  requestId?: string;
  /** Identifiant neutre et immuable du propriétaire de l'annonce */
  offerOwnerId?: string;
  /** Identifiant neutre et immuable du membre ayant soumis la demande */
  requesterId?: string;
  /** Alias hérité du propriétaire de l'annonce */
  ownerId?: string;
  /** Identifiant de compatibilité associé au libellé d'affichage `buyerName` */
  buyerId?: string;
  /** Identifiant de compatibilité associé au libellé d'affichage `sellerName` */
  sellerId?: string;
  assetType: AssetType;
  assetAmount: number;
  assetLabel: string;
  counterValue: number;
  counterCurrency: ExternalCurrency | string;
  country: string;
  buyerName: string;
  sellerName: string;
  currentUserSide: OfferSide;
  mode: TransactionMode;
  buyerEscrowAccepted: boolean;
  buyerEscrowAcceptedAt?: string;
  sellerEscrowAccepted: boolean;
  sellerEscrowAcceptedAt?: string;
  buyerConfirmedReceipt: boolean;
  buyerConfirmedAt?: string;
  sellerConfirmedReceipt: boolean;
  sellerConfirmedAt?: string;
  offerOwnerCancelRequested?: boolean;
  offerOwnerCancelRequestedAt?: string;
  requesterCancelRequested?: boolean;
  requesterCancelRequestedAt?: string;
  cancellationRequestedByUserId?: string;
  cancellationConfirmedByUserId?: string;
  cancellationReason?: string;
  cancelledAt?: string;
  intermediaryId?: string;
  intermediaryName?: string;
  intermediaryHasCustodyAuth?: boolean;
  paymentMethod: string;
  status: TransactionStatus;
  steps: TransactionStep[];
  proofs: TransferProof[];
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface CompletedExchangesCountIndex {
  byUserId: Record<string, number>;
  legacyByName: Record<string, number>;
}

export type LegalAuthorizationSource =
  | 'unverified'
  | 'demo_declared_only'
  | 'official_registry_verified';

export interface Intermediary {
  id: string;
  fullName: string;
  organization?: string;
  country: string;
  city: string;
  coveredCountries: string[];
  active: boolean;
  moderatorStatus?: string;
  /** Habilitation légale déclarée (jamais suffisante seule pour activer un séquestre) */
  legalCustodyAuthorized: boolean;
  /** Vérification effective par une source officielle autorisée */
  legalAuthorizationVerified: boolean;
  /** Distingue explicitement une déclaration de démonstration d'une vérification officielle */
  legalAuthorizationSource?: LegalAuthorizationSource;
  hasLegalAuthReference?: boolean;
  commissionType?: string;
  commissionValue?: number | null;
  commissionCurrency?: string;
  roleScopeDescription: string;
  languages: string[];
  completedCoordinations: number;
  isDemo: boolean;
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
  peerId?: string;
  peerName: string;
  peerCountry: string;
  peerVerified: boolean;
  offerId?: string;
  relatedReference?: string;
  unreadCount: number;
  lastMessageAt: string;
  messages: ChatMessage[];
  isDemo: false;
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

export type PartnerValidationStatus = 'validated' | 'pending_review';

export type PartnerAssetBindingStatus = 'configured' | 'pending';

export type PartnerLogoSurfaceTone = 'dark' | 'light' | 'brand-blue' | 'ice';

export interface PartnerLogoPresentation {
  surfaceTone: PartnerLogoSurfaceTone;
  surfaceClass: string;
  paddingClass: string;
  hasTransparency: boolean;
}

export interface PartnerExchangeableAsset {
  status: PartnerAssetBindingStatus;
  symbol: string | null;
  displayLabel: string;
}

export interface PartnerCatalogEntry {
  id: string;
  slug: string;
  officialName: string;
  originalFilename: string;
  logoPath: string;
  presentation: PartnerLogoPresentation;
  description?: string;
  validationStatus: PartnerValidationStatus;
  exchangeableAsset: PartnerExchangeableAsset;
  readyForForms: boolean;
}

