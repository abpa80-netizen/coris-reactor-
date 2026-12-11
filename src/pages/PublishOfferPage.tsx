import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Eye,
  Info,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { AssetVisualBadge } from '../components/offers/AssetVisualBadge';
import {
  AssetVisualSelector,
  getSelectionIdentityKey,
} from '../components/offers/AssetVisualSelector';
import {
  PARTNERS_CATALOG,
  getConfirmedPartnerSymbol,
  getPartnerById,
} from '../data/partnersCatalog';
import {
  PROTECTED_OFFER_CONTACT_DISPLAY,
  SUPPORTED_COUNTRIES,
  formatContactDisplay,
  formatNumber,
  formatWantedOptionsSummary,
} from '../data/demoData';
import {
  CARD_ESCROW_OPTIONAL_IMAGE,
  CARD_P2P_DIRECT_IMAGE,
} from '../utils/assetVisuals';
import type {
  AssetType,
  CryptoNetwork,
  ExchangeAssetCategory,
  Offer,
  OfferAssetLeg,
  TransactionMode,
  UserProfile,
  WantedOption,
} from '../types/coris';

interface PublishOfferPageProps {
  currentUser: UserProfile | null;
  onCreateOffer: (newOffer: Offer) => Promise<void>;
  onGoToMarketplace: () => void;
  onGoToMyOffers: () => void;
  onActivateDemoSession?: () => void;
}

interface LegFormState {
  category: ExchangeAssetCategory;
  partnerId?: string;
  amount: string;
  network: CryptoNetwork;
  fiatCurrency: string;
  customFiat: string;
}

interface WantedLegFormState extends LegFormState {
  id: string;
}

const TRANSFER_PRESETS = [
  'Mobile Money',
  'Virement bancaire',
  'Transfert interne Reactor',
  'Transfert interne MLC',
  'Autre',
];

const inputCls =
  'w-full h-11 sm:h-10 px-3 text-sm bg-[#060E1F] text-white placeholder:text-slate-500 border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]';

function buildAssetLeg(state: LegFormState): OfferAssetLeg {
  const numericAmount = Number(state.amount) || 0;

  const partner = getPartnerById(
    state.partnerId ||
      (state.category === 'Reactor'
        ? 'partner-reactor'
        : state.category === 'MLC'
          ? 'partner-mlc'
          : undefined)
  );

  if (partner) {
    const confirmedSymbol = getConfirmedPartnerSymbol(partner);
    if (partner.id === 'partner-reactor') {
      return {
        category: 'Reactor',
        assetType: 'Reactor',
        amount: numericAmount,
        unit: confirmedSymbol || 'RCT',
        displayLabel: confirmedSymbol
          ? `${partner.officialName} (${confirmedSymbol})`
          : partner.officialName,
        partnerId: partner.id,
        logoPath: partner.logoPath,
        confirmedSymbol,
      };
    }

    if (partner.id === 'partner-mlc') {
      return {
        category: 'MLC',
        assetType: 'MLC',
        amount: numericAmount,
        unit: confirmedSymbol || 'MLC',
        displayLabel: partner.officialName,
        partnerId: partner.id,
        logoPath: partner.logoPath,
        confirmedSymbol,
      };
    }

    return {
      category: 'Partner',
      assetType: 'Devise externe',
      amount: numericAmount,
      unit: confirmedSymbol || 'unités',
      displayLabel: confirmedSymbol
        ? `${partner.officialName} (${confirmedSymbol})`
        : partner.officialName,
      partnerId: partner.id,
      logoPath: partner.logoPath,
      confirmedSymbol,
    };
  }

  if (state.category === 'USDT') {
    return {
      category: 'USDT',
      assetType: 'Devise externe',
      amount: numericAmount,
      unit: 'USDT',
      network: state.network,
      displayLabel: `USDT (${state.network})`,
    };
  }

  if (state.category === 'USDC') {
    return {
      category: 'USDC',
      assetType: 'Devise externe',
      amount: numericAmount,
      unit: 'USDC',
      network: 'BEP20',
      displayLabel: 'USDC (BEP20)',
    };
  }

  const fiatCode =
    state.fiatCurrency === 'Autre'
      ? state.customFiat.trim().toUpperCase() || 'DEVISE'
      : state.fiatCurrency;

  return {
    category: 'Fiat',
    assetType: 'Devise externe',
    amount: numericAmount,
    unit: fiatCode,
    displayLabel: fiatCode,
  };
}

function getPrimaryAssetType(
  available: OfferAssetLeg,
  wantedOptions: WantedOption[]
): AssetType {
  if (available.assetType !== 'Devise externe') return available.assetType;
  const nonExternal = wantedOptions.find((w) => w.assetType !== 'Devise externe');
  if (nonExternal) return nonExternal.assetType;
  return 'Devise externe';
}

function getMobileMoneyHint(country: string): string {
  if (country.includes('Côte d’Ivoire')) return 'Mobile Money (Wave / Orange / MTN CI)';
  if (country.includes('Sénégal')) return 'Mobile Money (Wave / Orange Money SN)';
  if (country.includes('Cameroun')) return 'Mobile Money (MTN / Orange CM)';
  if (country.includes('Maroc')) return 'Virement bancaire / Cash Plus';
  return 'Mobile Money';
}

function getExternalCodeForState(state: LegFormState): string | undefined {
  if (state.category === 'USDT') return 'USDT';
  if (state.category === 'USDC') return 'USDC';
  if (state.category === 'Fiat') {
    return state.fiatCurrency === 'Autre'
      ? state.customFiat.trim().toUpperCase() || 'AUTRE'
      : state.fiatCurrency;
  }
  return undefined;
}

export const PublishOfferPage: React.FC<PublishOfferPageProps> = ({
  currentUser,
  onCreateOffer,
  onGoToMarketplace,
  onGoToMyOffers,
  onActivateDemoSession,
}) => {
  const [selectedMode, setSelectedMode] = useState<TransactionMode | null>(null);

  const [availableLeg, setAvailableLeg] = useState<LegFormState>({
    category: 'Reactor',
    partnerId: 'partner-reactor',
    amount: '10',
    network: 'TRC20',
    fiatCurrency: 'XOF',
    customFiat: '',
  });
  const [availablePickerOpen, setAvailablePickerOpen] = useState(true);

  const [wantedForms, setWantedForms] = useState<WantedLegFormState[]>([
    {
      id: 'opt-init-1',
      category: 'MLC',
      partnerId: 'partner-mlc',
      amount: '10',
      network: 'TRC20',
      fiatCurrency: 'XOF',
      customFiat: '',
    },
  ]);
  const [openWantedPickerId, setOpenWantedPickerId] = useState<string | null>(
    'opt-init-1'
  );

  const [country, setCountry] = useState(currentUser?.country || 'Côte d’Ivoire');
  const [selectedChannels, setSelectedChannels] = useState<string[]>([
    'Transfert interne Reactor',
    'Transfert interne MLC',
  ]);
  const [customChannelNote, setCustomChannelNote] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState(
    'Échange coordonné directement entre membres. Merci d’indiquer l’option qui vous intéresse.'
  );
  const [escrowMutualConsent, setEscrowMutualConsent] = useState(false);
  const [whatsappContactEnabled, setWhatsappContactEnabled] = useState(false);
  const [submittedOffer, setSubmittedOffer] = useState<Offer | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const resolvedAvailable = useMemo(() => buildAssetLeg(availableLeg), [availableLeg]);
  const resolvedWantedOptions: WantedOption[] = useMemo(
    () =>
      wantedForms.map((item) => ({
        id: item.id,
        ...buildAssetLeg(item),
      })),
    [wantedForms]
  );

  const resolvedTransferMethods = useMemo(() => {
    const list = selectedChannels.map((ch) =>
      ch === 'Mobile Money' ? getMobileMoneyHint(country) : ch
    );
    const extra = customChannelNote
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return Array.from(new Set([...list.filter((x) => x !== 'Autre'), ...extra]));
  }, [selectedChannels, customChannelNote, country]);

  const contactDisplay = useMemo(
    () =>
      (currentUser ? formatContactDisplay(currentUser) : '') ||
      PROTECTED_OFFER_CONTACT_DISPLAY,
    [currentUser]
  );

  const handleOpenModeForm = (mode: TransactionMode) => {
    setSelectedMode(mode);
    setSubmittedOffer(null);
    setErrorMsg('');
    setEscrowMutualConsent(false);
  };

  const toggleChannel = (preset: string) => {
    setSelectedChannels((prev) =>
      prev.includes(preset) ? prev.filter((item) => item !== preset) : [...prev, preset]
    );
  };

  const handleSelectAvailableAsset = (patch: Partial<LegFormState>) => {
    setAvailableLeg((prev) => {
      const nextCategory = patch.category ?? prev.category;
      return {
        ...prev,
        ...patch,
        partnerId:
          patch.partnerId !== undefined
            ? patch.partnerId
            : nextCategory === 'Reactor'
              ? 'partner-reactor'
              : nextCategory === 'MLC'
                ? 'partner-mlc'
                : undefined,
        network:
          nextCategory === 'USDC' ? 'BEP20' : patch.network ?? prev.network,
      };
    });
  };

  const handleAddWantedOption = () => {
    const usedKeys = new Set(wantedForms.map((w) => getSelectionIdentityKey(w)));

    const candidateList: Array<Omit<WantedLegFormState, 'id'>> = [
      ...PARTNERS_CATALOG.map((p) => ({
        category: (p.id === 'partner-reactor'
          ? 'Reactor'
          : p.id === 'partner-mlc'
            ? 'MLC'
            : 'Partner') as ExchangeAssetCategory,
        partnerId: p.id,
        amount: '10',
        network: 'TRC20' as CryptoNetwork,
        fiatCurrency: 'XOF',
        customFiat: '',
      })),
      {
        category: 'USDT',
        partnerId: undefined,
        amount: '15',
        network: 'TRC20',
        fiatCurrency: 'XOF',
        customFiat: '',
      },
      {
        category: 'USDT',
        partnerId: undefined,
        amount: '15',
        network: 'BEP20',
        fiatCurrency: 'XOF',
        customFiat: '',
      },
      {
        category: 'USDC',
        partnerId: undefined,
        amount: '15',
        network: 'BEP20',
        fiatCurrency: 'XOF',
        customFiat: '',
      },
      ...(['XOF', 'XAF', 'EUR', 'USD', 'MAD'] as const).map((code) => ({
        category: 'Fiat' as ExchangeAssetCategory,
        partnerId: undefined,
        amount: code === 'XOF' || code === 'XAF' ? '6000' : '15',
        network: 'TRC20' as CryptoNetwork,
        fiatCurrency: code,
        customFiat: '',
      })),
    ];

    const firstUnused =
      candidateList.find((c) => !usedKeys.has(getSelectionIdentityKey(c))) || {
        category: 'Fiat' as ExchangeAssetCategory,
        partnerId: undefined,
        amount: '10',
        network: 'TRC20' as CryptoNetwork,
        fiatCurrency: 'Autre',
        customFiat: '',
      };

    const newId = `opt-form-${Date.now()}-${wantedForms.length + 1}`;
    setWantedForms((prev) => [
      ...prev,
      {
        id: newId,
        ...firstUnused,
      },
    ]);
    setOpenWantedPickerId(newId);
    setErrorMsg('');
  };

  const handleUpdateWantedOption = (
    id: string,
    patch: Partial<WantedLegFormState>
  ) => {
    setErrorMsg('');
    setWantedForms((prev) => {
      const otherKeys = new Set(
        prev.filter((item) => item.id !== id).map((item) => getSelectionIdentityKey(item))
      );

      return prev.map((item) => {
        if (item.id !== id) return item;
        const nextCategory = patch.category ?? item.category;
        const resolvedPartnerId =
          'partnerId' in patch
            ? patch.partnerId
            : patch.category !== undefined
              ? nextCategory === 'Reactor'
                ? 'partner-reactor'
                : nextCategory === 'MLC'
                  ? 'partner-mlc'
                  : undefined
              : item.partnerId;
        const nextState: WantedLegFormState = {
          ...item,
          ...patch,
          partnerId: resolvedPartnerId,
          network:
            nextCategory === 'USDC' ? 'BEP20' : patch.network ?? item.network,
        };

        // Prevent duplicate selection across wanted options
        const nextKey = getSelectionIdentityKey(nextState);
        if (otherKeys.has(nextKey) && patch.customFiat === undefined) {
          return item;
        }
        return nextState;
      });
    });
  };

  const handleRemoveWantedOption = (id: string) => {
    if (wantedForms.length <= 1) return;
    setWantedForms((prev) => prev.filter((item) => item.id !== id));
    if (openWantedPickerId === id) {
      setOpenWantedPickerId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!currentUser) {
      setErrorMsg(
        'Session membre requise pour publier une annonce.'
      );
      return;
    }

    if (!selectedMode) return;

    if (resolvedAvailable.amount <= 0) {
      setErrorMsg('Veuillez saisir une quantité disponible valide supérieure à zéro.');
      return;
    }

    if (
      availableLeg.category === 'Fiat' &&
      availableLeg.fiatCurrency === 'Autre' &&
      !availableLeg.customFiat.trim()
    ) {
      setErrorMsg('Veuillez préciser le code de votre devise disponible (ex. GBP, CHF, GNF).');
      return;
    }

    if (resolvedWantedOptions.length === 0) {
      setErrorMsg('Ajoutez au moins une possibilité d’échange recherchée.');
      return;
    }

    const seenWantedKeys = new Set<string>();
    for (let i = 0; i < resolvedWantedOptions.length; i++) {
      const opt = resolvedWantedOptions[i];
      const raw = wantedForms[i];
      if (opt.amount <= 0) {
        setErrorMsg(
          `Veuillez saisir une quantité valide supérieure à zéro pour l’option ${i + 1}.`
        );
        return;
      }
      if (
        raw.category === 'Fiat' &&
        raw.fiatCurrency === 'Autre' &&
        !raw.customFiat.trim()
      ) {
        setErrorMsg(
          `Veuillez préciser le code de la devise recherchée pour l’option ${i + 1}.`
        );
        return;
      }
      const key = getSelectionIdentityKey(raw);
      if (seenWantedKeys.has(key)) {
        setErrorMsg(
          `L’option ${i + 1} est en doublon avec une autre possibilité recherchée. Choisissez un actif différent.`
        );
        return;
      }
      seenWantedKeys.add(key);
    }

    if (resolvedTransferMethods.length === 0) {
      setErrorMsg('Sélectionnez ou indiquez au moins un moyen de transfert ou de règlement.');
      return;
    }

    if (selectedMode === 'escrow_optional' && !escrowMutualConsent) {
      setErrorMsg(
        'Pour le séquestre facultatif, vous devez confirmer la règle d’accord explicite des deux membres et d’intervention d’un intermédiaire légalement habilité.'
      );
      return;
    }

    const offerId = `off-demo-${Date.now()}`;
    const persistedOptions: WantedOption[] = resolvedWantedOptions.map((opt, idx) => ({
      ...opt,
      id: `${offerId}-opt-${idx + 1}`,
    }));

    const newOffer: Offer = {
      id: offerId,
      authorId: currentUser.id,
      ownerId: currentUser.id,
      authorName: currentUser.fullName,
      authorCountry: currentUser.country,
      authorVerified: false,
      authorCompletedCount: currentUser.completedExchanges,
      assetType: getPrimaryAssetType(resolvedAvailable, persistedOptions),
      assetLabel: `${formatNumber(resolvedAvailable.amount)} ${resolvedAvailable.displayLabel}`,
      available: resolvedAvailable,
      wantedOptions: persistedOptions,
      country,
      paymentMethods: resolvedTransferMethods,
      transactionMode: selectedMode,
      escrowConsentConfirmed: false,
      escrowOptionalNote:
        selectedMode === 'escrow_optional'
          ? 'Séquestre facultatif en attente : nécessite le consentement explicite des deux parties et un intermédiaire légalement habilité dans le pays concerné.'
          : undefined,
      terms:
        additionalInfo.trim() ||
        'Mise en relation entre membres pour faciliter l’échange de crédits internes. Les transferts sont réalisés directement par les participants.',
      contactDisplay,
      whatsappContactEnabled,
      status: 'active',
      createdAt: 'À l’instant (session démo)',
      requestsCount: 0,
      isDemo: true,
    };

    setIsSubmitting(true);
    try {
      await onCreateOffer(newOffer);
      setSubmittedOffer({ ...newOffer, isDemo: false });
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Une erreur est survenue pendant la publication.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="space-y-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2DD4BF] mb-1">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Offres d’échange CORIS REACTOR</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Publier une annonce d’échange
          </h1>
          <p className="text-sm text-slate-300 mt-1 max-w-2xl">
            La publication d’une annonce nécessite une session membre active. En mode visiteur non connecté, vous pouvez consulter les offres du Marché P2P mais pas en publier.
          </p>
        </div>

        <Card title="Session membre requise">
          <div className="space-y-4 text-sm text-slate-200">
            <p className="leading-relaxed">
              Connectez-vous à votre espace membre pour publier une offre. Vous pouvez également consulter les offres déjà disponibles.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {onActivateDemoSession && (
                <Button variant="primary" onClick={onActivateDemoSession}>
                  Se connecter
                </Button>
              )}
              <Button variant="secondary" onClick={onGoToMarketplace}>
                Consulter le Marché P2P
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // STEP 1 — ACCUEIL DE LA RUBRIQUE PUBLIER (2 CARTES VISUELLES)
  if (!selectedMode) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2DD4BF] mb-1">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Offres d’échange CORIS REACTOR</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Publier une annonce d’échange
            </h1>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              Choisissez le mode de coordination adapté à votre offre. Les participants conviennent directement des modalités et réalisent les transferts sur leurs comptes respectifs.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {/* CARTE 1 : P2P DIRECT */}
          <article className="group relative overflow-hidden rounded-2xl border border-[#2DD4BF]/40 hover:border-[#2DD4BF] bg-gradient-to-b from-[#10254B] via-[#0B1B38] to-[#071124] p-5 sm:p-6 shadow-xl shadow-black/35 flex flex-col justify-between gap-5 transition-all duration-200">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-20 w-48 h-48 rounded-full bg-[#2DD4BF]/12 blur-2xl"
            />

            <div className="space-y-4 relative z-10">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#2DD4BF]">
                  <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                  Mode direct
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white mt-0.5">
                  P2P DIRECT
                </h2>
                <p className="text-sm font-medium text-[#5EEAD4]">
                  Échange direct entre membres.
                </p>
              </div>

              <div className="relative h-44 sm:h-52 w-full overflow-hidden rounded-xl border border-white/15 bg-[#060E1F]">
                <img
                  src={CARD_P2P_DIRECT_IMAGE}
                  alt="Deux professionnels africains échangeant des actifs numériques sur smartphones"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#071124]/70 via-transparent to-transparent"
                />
              </div>

              <p className="text-sm text-slate-200 leading-relaxed">
                « Publiez ce que vous avez disponible et ce que vous recherchez. Entrez directement en contact avec les membres intéressés pour organiser votre échange. »
              </p>
            </div>

            <div className="pt-1 relative z-10">
              <Button
                type="button"
                variant="primary"
                size="lg"
                icon={<ArrowLeftRight className="w-4 h-4" />}
                onClick={() => handleOpenModeForm('p2p_direct')}
                className="w-full"
              >
                Publier une annonce P2P
              </Button>
            </div>
          </article>

          {/* CARTE 2 : SÉQUESTRE FACULTATIF */}
          <article className="group relative overflow-hidden rounded-2xl border border-[#D4AF37]/45 hover:border-[#F2D785] bg-gradient-to-b from-[#13264A] via-[#0B1B38] to-[#071124] p-5 sm:p-6 shadow-xl shadow-black/35 flex flex-col justify-between gap-5 transition-all duration-200">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-20 w-48 h-48 rounded-full bg-[#D4AF37]/12 blur-2xl"
            />

            <div className="space-y-4 relative z-10">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#F2D785]">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Encadrement optionnel
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F2D785] mt-0.5">
                  SÉQUESTRE FACULTATIF
                </h2>
                <p className="text-sm font-medium text-slate-200">
                  Échange coordonné avec protection renforcée.
                </p>
              </div>

              <div className="relative h-44 sm:h-52 w-full overflow-hidden rounded-xl border border-white/15 bg-[#060E1F]">
                <img
                  src={CARD_ESCROW_OPTIONAL_IMAGE}
                  alt="Poignée de main, document d'accord et bouclier de protection"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#071124]/70 via-transparent to-transparent"
                />
              </div>

              <p className="text-sm text-slate-200 leading-relaxed">
                « Pour les membres qui souhaitent un encadrement supplémentaire, avec l’accord des deux parties et l’intervention d’un intermédiaire légalement habilité. »
              </p>
            </div>

            <div className="pt-1 relative z-10">
              <Button
                type="button"
                variant="gold"
                size="lg"
                icon={<ShieldCheck className="w-4 h-4" />}
                onClick={() => handleOpenModeForm('escrow_optional')}
                className="w-full"
              >
                Publier avec séquestre
              </Button>
            </div>
          </article>
        </div>
      </div>
    );
  }

  // STEP 2 — FORMULAIRE DYNAMIQUE VISUEL MULTI-OPTIONS
  const availableExternalCode = getExternalCodeForState(availableLeg);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => {
              setSelectedMode(null);
              setSubmittedOffer(null);
              setErrorMsg('');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5EEAD4] hover:text-white mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Changer de mode (P2P direct / Séquestre facultatif)</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-white">
              Nouvelle annonce d’échange
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                selectedMode === 'escrow_optional'
                  ? 'bg-[#D4AF37]/15 border-[#D4AF37]/50 text-[#F2D785]'
                  : 'bg-[#2DD4BF]/15 border-[#2DD4BF]/50 text-[#5EEAD4]'
              }`}
            >
              {selectedMode === 'escrow_optional' ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <ArrowLeftRight className="w-3.5 h-3.5" />
              )}
              {selectedMode === 'escrow_optional' ? 'Séquestre facultatif' : 'P2P direct'}
            </span>
          </div>
          <p className="text-sm text-slate-300 mt-1">
            Sélectionnez visuellement ce que vous avez disponible puis ajoutez une ou plusieurs possibilités d’échange indépendantes (OU).
          </p>
        </div>
      </div>

      {submittedOffer && (
        <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-display text-base font-bold text-white">
                Votre offre a été publiée sur CORIS REACTOR.
              </div>
              <div className="text-xs sm:text-sm text-emerald-100/90 mt-0.5">
                Disponible : {formatNumber(submittedOffer.available.amount)}{' '}
                {submittedOffer.available.displayLabel} · Recherché :{' '}
                {formatWantedOptionsSummary(submittedOffer.wantedOptions)}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button variant="primary" size="sm" onClick={onGoToMarketplace}>
              Voir dans le marché P2P
            </Button>
            <Button variant="secondary" size="sm" onClick={onGoToMyOffers}>
              Modifier / Gérer mes offres
            </Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Column */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-5">
          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/40 text-xs text-red-200"
            >
              {errorMsg}
            </div>
          )}

          {/* ZONE A — CE QUE J'AI DISPONIBLE */}
          <Card>
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#2DD4BF]/20 border border-[#2DD4BF]/50 text-[#2DD4BF] text-xs font-bold flex items-center justify-center">
                    A
                  </span>
                  <h2 className="font-display text-sm sm:text-base font-bold tracking-wide text-white uppercase">
                    Ce que j’ai disponible
                  </h2>
                </div>
                <span className="text-xs font-semibold text-[#5EEAD4] tabular-nums">
                  {formatNumber(resolvedAvailable.amount)} {resolvedAvailable.displayLabel}
                </span>
              </div>

              {/* Sélecteur visuel avec les 8 logos partenaires + crypto/devises */}
              <AssetVisualSelector
                idPrefix="available"
                label="Choisir l’actif disponible (1 seul actif)"
                value={{
                  category: availableLeg.category,
                  partnerId: availableLeg.partnerId,
                  network: availableLeg.network,
                  fiatCurrency: availableLeg.fiatCurrency,
                }}
                isOpen={availablePickerOpen}
                onToggleOpen={() => setAvailablePickerOpen((o) => !o)}
                onSelect={(patch) => handleSelectAvailableAsset(patch)}
                accentTone="turquoise"
              />

              {/* Quantité et précision réseau / devise */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="available-amount"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Quantité disponible
                  </label>
                  <input
                    id="available-amount"
                    type="number"
                    min="0"
                    step="any"
                    value={availableLeg.amount}
                    onChange={(e) =>
                      setAvailableLeg((prev) => ({ ...prev, amount: e.target.value }))
                    }
                    placeholder="Ex. 10, 100, 500..."
                    className={`${inputCls} tabular-nums`}
                  />
                </div>

                <div>
                  <label
                    htmlFor="available-unit"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    {availableLeg.category === 'USDT' || availableLeg.category === 'USDC'
                      ? 'Réseau crypto'
                      : 'Unité ou symbole'}
                  </label>

                  {availableLeg.category === 'USDT' ? (
                    <select
                      id="available-unit"
                      value={availableLeg.network}
                      onChange={(e) =>
                        setAvailableLeg((prev) => ({
                          ...prev,
                          network: e.target.value as CryptoNetwork,
                        }))
                      }
                      className={inputCls}
                    >
                      <option value="TRC20">TRC20</option>
                      <option value="BEP20">BEP20</option>
                    </select>
                  ) : availableLeg.category === 'USDC' ? (
                    <input
                      id="available-unit"
                      type="text"
                      readOnly
                      value="BEP20 uniquement"
                      className={`${inputCls} text-[#5EEAD4] font-medium bg-[#08152B]`}
                    />
                  ) : availableLeg.category === 'Fiat' &&
                    availableLeg.fiatCurrency === 'Autre' ? (
                    <input
                      id="available-unit"
                      type="text"
                      value={availableLeg.customFiat}
                      onChange={(e) =>
                        setAvailableLeg((prev) => ({
                          ...prev,
                          customFiat: e.target.value,
                        }))
                      }
                      placeholder="Code devise (ex. CAD, GBP...)"
                      className={inputCls}
                    />
                  ) : (
                    <input
                      id="available-unit"
                      type="text"
                      readOnly
                      value={
                        resolvedAvailable.confirmedSymbol
                          ? `${resolvedAvailable.confirmedSymbol} (confirmé)`
                          : resolvedAvailable.partnerId
                            ? 'Unités (symbole à confirmer)'
                            : resolvedAvailable.unit
                      }
                      className={`${inputCls} text-[#5EEAD4] font-medium bg-[#08152B]`}
                    />
                  )}
                </div>
              </div>
            </div>
          </Card>

          {/* ZONE B — CE QUE JE RECHERCHE EN ÉCHANGE */}
          <Card>
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/60 text-[#F2D785] text-xs font-bold flex items-center justify-center">
                    B
                  </span>
                  <h2 className="font-display text-sm sm:text-base font-bold tracking-wide text-white uppercase">
                    Ce que je recherche
                  </h2>
                </div>
                <span className="text-xs font-semibold text-[#F2D785] tabular-nums">
                  {wantedForms.length} possibilité{wantedForms.length > 1 ? 's' : ''}
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Chaque possibilité est une alternative indépendante (<strong className="text-[#F2D785]">OU</strong>) pour le même actif disponible. Les doublons sont bloqués automatiquement.
              </p>

              <div className="space-y-3.5">
                {wantedForms.map((opt, idx) => {
                  const previewOpt = resolvedWantedOptions[idx];
                  const otherKeys = new Set(
                    wantedForms
                      .filter((item) => item.id !== opt.id)
                      .map((item) => getSelectionIdentityKey(item))
                  );
                  const isPickerOpen = openWantedPickerId === opt.id;

                  return (
                    <div
                      key={opt.id}
                      data-wanted-option-index={idx}
                      className="p-3.5 sm:p-4 rounded-xl bg-[#071124]/90 border border-white/12 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {idx > 0 && (
                            <span className="px-2 py-0.5 rounded bg-[#D4AF37]/20 text-[10px] font-bold text-[#F2D785] uppercase shrink-0">
                              OU
                            </span>
                          )}
                          <span className="text-xs font-semibold text-white shrink-0">
                            Possibilité {idx + 1}
                          </span>
                          <span className="text-xs font-semibold text-[#F2D785] tabular-nums truncate">
                            · {formatNumber(previewOpt.amount)} {previewOpt.displayLabel}
                          </span>
                        </div>

                        {wantedForms.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveWantedOption(opt.id)}
                            aria-label={`Supprimer la possibilité ${idx + 1}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-red-300 hover:text-red-200 hover:bg-red-500/15 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Supprimer</span>
                          </button>
                        )}
                      </div>

                      {/* Sélecteur visuel avec les 8 logos partenaires + crypto/devises */}
                      <AssetVisualSelector
                        idPrefix={`wanted-${idx}`}
                        label="Actif recherché"
                        value={{
                          category: opt.category,
                          partnerId: opt.partnerId,
                          network: opt.network,
                          fiatCurrency: opt.fiatCurrency,
                        }}
                        isOpen={isPickerOpen}
                        onToggleOpen={() =>
                          setOpenWantedPickerId((curr) =>
                            curr === opt.id ? null : opt.id
                          )
                        }
                        onSelect={(patch) => handleUpdateWantedOption(opt.id, patch)}
                        disabledKeys={otherKeys}
                        accentTone="gold"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor={`wanted-amount-${idx}`}
                            className="block text-xs font-medium text-slate-300 mb-1.5"
                          >
                            Quantité souhaitée
                          </label>
                          <input
                            id={`wanted-amount-${idx}`}
                            type="number"
                            min="0"
                            step="any"
                            value={opt.amount}
                            onChange={(e) =>
                              handleUpdateWantedOption(opt.id, {
                                amount: e.target.value,
                              })
                            }
                            placeholder="Ex. 10, 15, 6000..."
                            className={`${inputCls} tabular-nums`}
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`wanted-unit-${idx}`}
                            className="block text-xs font-medium text-slate-300 mb-1.5"
                          >
                            {opt.category === 'USDT' || opt.category === 'USDC'
                              ? 'Réseau crypto'
                              : 'Unité ou symbole'}
                          </label>

                          {opt.category === 'USDT' ? (
                            <select
                              id={`wanted-unit-${idx}`}
                              value={opt.network}
                              onChange={(e) =>
                                handleUpdateWantedOption(opt.id, {
                                  network: e.target.value as CryptoNetwork,
                                })
                              }
                              className={inputCls}
                            >
                              <option
                                value="TRC20"
                                disabled={
                                  opt.network !== 'TRC20' &&
                                  otherKeys.has('crypto:USDT:TRC20')
                                }
                              >
                                TRC20
                                {opt.network !== 'TRC20' &&
                                otherKeys.has('crypto:USDT:TRC20')
                                  ? ' (déjà choisi)'
                                  : ''}
                              </option>
                              <option
                                value="BEP20"
                                disabled={
                                  opt.network !== 'BEP20' &&
                                  otherKeys.has('crypto:USDT:BEP20')
                                }
                              >
                                BEP20
                                {opt.network !== 'BEP20' &&
                                otherKeys.has('crypto:USDT:BEP20')
                                  ? ' (déjà choisi)'
                                  : ''}
                              </option>
                            </select>
                          ) : opt.category === 'USDC' ? (
                            <input
                              id={`wanted-unit-${idx}`}
                              type="text"
                              readOnly
                              value="BEP20 uniquement"
                              className={`${inputCls} text-[#F2D785] font-medium bg-[#08152B]`}
                            />
                          ) : opt.category === 'Fiat' && opt.fiatCurrency === 'Autre' ? (
                            <input
                              id={`wanted-unit-${idx}`}
                              type="text"
                              value={opt.customFiat}
                              onChange={(e) =>
                                handleUpdateWantedOption(opt.id, {
                                  customFiat: e.target.value,
                                })
                              }
                              placeholder="Code devise (ex. CAD, GBP...)"
                              className={inputCls}
                            />
                          ) : (
                            <input
                              id={`wanted-unit-${idx}`}
                              type="text"
                              readOnly
                              value={
                                previewOpt.confirmedSymbol
                                  ? `${previewOpt.confirmedSymbol} (confirmé)`
                                  : previewOpt.partnerId
                                    ? 'Unités (symbole à confirmer)'
                                    : previewOpt.unit
                              }
                              className={`${inputCls} text-[#F2D785] font-medium bg-[#08152B]`}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleAddWantedOption}
                className="w-full py-2.5 px-4 rounded-xl border border-dashed border-[#2DD4BF]/55 hover:border-[#2DD4BF] bg-[#2DD4BF]/8 hover:bg-[#2DD4BF]/14 text-xs sm:text-sm font-semibold text-[#5EEAD4] inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <span>+ Ajouter une possibilité</span>
              </button>
            </div>
          </Card>

          {/* BLOC C — AUTRES INFORMATIONS DE L'ANNONCE */}
          <Card title="Autres informations de l’annonce">
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="offer-country"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Pays du membre
                </label>
                <select
                  id="offer-country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className={inputCls}
                >
                  {SUPPORTED_COUNTRIES.filter((c) => c !== 'Tous les pays').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2.5">
                <span className="block text-xs font-medium text-slate-300">
                  Moyen de transfert ou de règlement envisagé
                </span>
                <div className="flex flex-wrap gap-2">
                  {TRANSFER_PRESETS.map((preset) => {
                    const active = selectedChannels.includes(preset);
                    const display =
                      preset === 'Mobile Money' ? getMobileMoneyHint(country) : preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => toggleChannel(preset)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#2DD4BF]/18 border-[#2DD4BF] text-[#5EEAD4]'
                            : 'bg-[#060E1F] border-white/15 text-slate-300 hover:border-white/30'
                        }`}
                      >
                        {display}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={customChannelNote}
                  onChange={(e) => setCustomChannelNote(e.target.value)}
                  placeholder="Préciser un autre moyen (ex. Wave CI, Orange Money, SEPA, transfert BEP20...)"
                  className={inputCls}
                />
              </div>

              <div>
                <label
                  htmlFor="offer-additional-info"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Informations complémentaires
                </label>
                <textarea
                  id="offer-additional-info"
                  rows={3}
                  value={additionalInfo}
                  onChange={(e) => setAdditionalInfo(e.target.value)}
                  placeholder="Disponibilités horaires, modalités de coordination..."
                  className="w-full p-3 text-sm bg-[#060E1F] text-white placeholder:text-slate-500 border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]"
                />
              </div>

              <div className="p-3.5 rounded-xl bg-[#0B1830] border border-[#2DD4BF]/30 space-y-2">
                <label className="flex items-start gap-2.5 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={whatsappContactEnabled}
                    onChange={(e) => setWhatsappContactEnabled(e.target.checked)}
                    className="mt-0.5 rounded accent-[#2DD4BF]"
                  />
                  <span>
                    <span className="font-semibold text-[#5EEAD4]">Autoriser le contact WhatsApp pour cette annonce</span>
                    <span className="block text-slate-300 mt-1 leading-relaxed">
                      Si vous cochez cette case, les membres pourront ouvrir une conversation WhatsApp avec vous depuis cette annonce. Votre numéro ne sera pas affiché dans le marché public. Vous pouvez laisser cette option désactivée.
                    </span>
                  </span>
                </label>
              </div>

              {/* Coordonnées de contact selon confidentialité du compte */}
              <div className="p-3.5 rounded-xl bg-[#060E1F]/90 border border-white/10 flex items-start gap-3">
                <Lock className="w-4 h-4 text-[#E6C776] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs space-y-1">
                  <div className="font-semibold text-white">
                    Canal de contact sur l’annonce
                  </div>
                  <div className="text-[#5EEAD4] font-medium">{contactDisplay}</div>
                  <p className="text-slate-400 leading-relaxed">
                    Vos numéros et coordonnées privées ne sont jamais affichés publiquement. Paramètres gérés dans votre espace « Mon compte ».
                  </p>
                </div>
              </div>

              {/* Règles spécifiques au séquestre facultatif */}
              {selectedMode === 'escrow_optional' && (
                <div className="p-4 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/45 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F2D785]">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Cadre du séquestre facultatif</span>
                  </div>
                  <ul className="text-xs text-slate-200 space-y-1.5 list-disc pl-4 leading-relaxed">
                    <li>Le consentement explicite et distinct des deux participants (Propriétaire de l’annonce et Demandeur) est obligatoire.</li>
                    <li>Un intermédiaire doit être légalement habilité dans le pays concerné.</li>
                    <li>Tant que ces conditions ne sont pas réunies, le séquestre reste en attente et n’est pas activé.</li>
                    <li>CORIS REACTOR ne reçoit, ne conserve et ne transfère jamais les fonds.</li>
                  </ul>
                  <label className="flex items-start gap-2.5 pt-2 border-t border-[#D4AF37]/25 text-xs text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={escrowMutualConsent}
                      onChange={(e) => setEscrowMutualConsent(e.target.checked)}
                      className="mt-0.5 rounded accent-[#D4AF37]"
                    />
                    <span>
                      Je confirme proposer ce mode à titre facultatif et je comprends que le séquestre restera en attente tant que les deux parties n’auront pas consenti et qu’un intermédiaire légalement habilité dans le pays ne sera pas confirmé.
                    </span>
                  </label>
                </div>
              )}
            </div>
          </Card>

          <div className="lg:hidden">
            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'ENREGISTREMENT…' : 'PUBLIER MON ANNONCE'}
            </Button>
          </div>
        </form>

        {/* Preview Column — MON ANNONCE (avec logos visuels) */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
          <div className="rounded-2xl border border-[#D4AF37]/50 bg-gradient-to-b from-[#102447] via-[#0B1934] to-[#071124] p-5 shadow-xl shadow-black/35 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#F2D785]" aria-hidden="true" />
                <h2 className="font-display text-base font-bold tracking-wide text-[#F2D785]">
                  MON ANNONCE
                </h2>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  selectedMode === 'escrow_optional'
                    ? 'bg-[#D4AF37]/20 text-[#F2D785]'
                    : 'bg-[#2DD4BF]/20 text-[#5EEAD4]'
                }`}
              >
                {selectedMode === 'escrow_optional' ? 'Séquestre facultatif' : 'P2P direct'}
              </span>
            </div>

            <div className="space-y-3">
              {/* Aperçu Disponible */}
              <div className="p-3.5 rounded-xl bg-[#060E1F]/90 border border-[#2DD4BF]/30 space-y-2">
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  DISPONIBLE
                </div>
                <div className="flex items-center gap-3">
                  <AssetVisualBadge
                    partnerId={resolvedAvailable.partnerId}
                    externalCode={availableExternalCode}
                    size="thumb"
                  />
                  <div className="min-w-0">
                    <div className="font-display text-base sm:text-lg font-bold text-[#2DD4BF] tabular-nums truncate">
                      {formatNumber(resolvedAvailable.amount)} {resolvedAvailable.displayLabel}
                    </div>
                    {resolvedAvailable.partnerId && !resolvedAvailable.confirmedSymbol && (
                      <div className="text-[11px] text-slate-400">
                        {formatNumber(resolvedAvailable.amount)} unités · symbole à confirmer
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Aperçu Je recherche */}
              <div className="p-3.5 rounded-xl bg-[#060E1F]/90 border border-[#D4AF37]/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    JE RECHERCHE
                  </span>
                  <span className="text-[11px] font-semibold text-[#F2D785] tabular-nums">
                    {resolvedWantedOptions.length} possibilité{resolvedWantedOptions.length > 1 ? 's' : ''}
                  </span>
                </div>

                <ul className="space-y-2">
                  {resolvedWantedOptions.map((opt, idx) => {
                    const extCode = getExternalCodeForState(wantedForms[idx]);
                    return (
                      <li
                        key={opt.id}
                        className="flex items-center gap-2.5 p-2 rounded-lg bg-[#09162E] border border-white/10"
                      >
                        <AssetVisualBadge
                          partnerId={opt.partnerId}
                          externalCode={extCode}
                          size="thumb"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[10.5px] font-medium text-slate-400">
                            {idx > 0 ? 'OU · ' : ''}Possibilité {idx + 1}
                          </div>
                          <div className="text-xs sm:text-sm font-semibold text-[#F2D785] tabular-nums truncate">
                            {formatNumber(opt.amount)} {opt.displayLabel}
                            {opt.partnerId && !opt.confirmedSymbol ? ' · unités' : ''}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>

            <dl className="space-y-2.5 text-xs pt-1">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-400 flex items-center gap-1 shrink-0">
                  <MapPin className="w-3.5 h-3.5 text-[#2DD4BF]" />
                  Pays :
                </dt>
                <dd className="font-semibold text-white text-right">{country}</dd>
              </div>

              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-400 shrink-0">Mode de transaction :</dt>
                <dd className="font-semibold text-[#F2D785] text-right">
                  {selectedMode === 'escrow_optional' ? 'Séquestre facultatif' : 'P2P direct'}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-400 shrink-0">Moyen de transfert :</dt>
                <dd className="font-medium text-slate-200 text-right">
                  {resolvedTransferMethods.length > 0
                    ? resolvedTransferMethods.join(' · ')
                    : 'À préciser'}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-3">
                <dt className="text-slate-400 shrink-0">Contact :</dt>
                <dd className="font-medium text-[#5EEAD4] text-right">{contactDisplay}</dd>
              </div>

              <div className="pt-2 border-t border-white/10">
                <dt className="text-slate-400 mb-1">Informations complémentaires :</dt>
                <dd className="text-slate-200 leading-relaxed">
                  {additionalInfo.trim() || 'Aucune précision complémentaire.'}
                </dd>
              </div>
            </dl>

            <div className="pt-2">
              <Button
                type="button"
                variant="primary"
                size="lg"
                className="w-full"
                onClick={(e) => handleSubmit(e as unknown as React.FormEvent)}
              >
                PUBLIER MON ANNONCE
              </Button>
            </div>
          </div>

          <Card>
            <div className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
              <Info className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
              <p>
                CORIS REACTOR met en relation les membres sans détenir ni transférer automatiquement les fonds. Les échanges s’organisent directement entre membres.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
