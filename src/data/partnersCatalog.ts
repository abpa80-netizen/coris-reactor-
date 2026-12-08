import type {
  CryptoNetwork,
  PartnerCatalogEntry,
  PartnerValidationStatus,
} from '../types/coris';

/**
 * Catalogue centralisé des partenaires et start-up officiels de CORIS REACTOR.
 *
 * Règles métier strictes :
 * - Chaque logo conserve son fichier image d'origine sans modification ni altération des proportions.
 * - L'identité visuelle d'un partenaire / start-up est toujours distinguée de son éventuel actif échangeable.
 * - Aucun symbole de token n'est supposé ni généré : si aucun actif échangeable n'a été fourni,
 *   son statut reste explicitement « pending » (en attente).
 * - Pour renseigner ultérieurement le symbole exact d'un actif partenaire, il suffit de mettre à jour
 *   `exchangeableAsset: { status: 'configured', symbol: '...', displayLabel: '...' }` ici.
 */
export const PARTNERS_CATALOG: readonly PartnerCatalogEntry[] = [
  {
    id: 'partner-mlc',
    slug: 'mlc',
    officialName: 'MLC',
    originalFilename: 'IMG_39ec1c9a-9484-4bc2-a55c-bb72a5cd27cc_93cb511b.png',
    logoPath: '/assets/aistudio/IMG_39ec1c9a-9484-4bc2-a55c-bb72a5cd27cc_93cb511b.png',
    presentation: {
      surfaceTone: 'light',
      surfaceClass: 'bg-white',
      paddingClass: 'p-2 sm:p-2.5',
      hasTransparency: true,
    },
    description:
      'Partenaire officiel du réseau CORIS REACTOR. Logo institutionnel distinct de l’unité échangeable MLC.',
    validationStatus: 'validated',
    exchangeableAsset: {
      status: 'configured',
      symbol: 'MLC',
      displayLabel: 'MLC',
    },
    readyForForms: true,
  },
  {
    id: 'partner-micron-global',
    slug: 'micron-global',
    officialName: 'MICRON GLOBAL',
    originalFilename: 'IMG_2782d8f7-edb1-4fc7-812e-d11173e8ace3_96603cf0.jpg',
    logoPath: '/assets/aistudio/IMG_2782d8f7-edb1-4fc7-812e-d11173e8ace3_96603cf0.jpg',
    presentation: {
      surfaceTone: 'ice',
      surfaceClass: 'bg-[#F3FAFA]',
      paddingClass: 'p-1.5',
      hasTransparency: false,
    },
    description:
      'Partenaire et start-up officiel référencé dans l’écosystème CORIS REACTOR.',
    validationStatus: 'validated',
    exchangeableAsset: {
      status: 'pending',
      symbol: null,
      displayLabel: 'Symbole à confirmer',
    },
    readyForForms: true,
  },
  {
    id: 'partner-unicorn-brothers',
    slug: 'unicorn-brothers',
    officialName: 'UNICORN BROTHERS',
    originalFilename: 'IMG_9ec9762f-379e-40e0-ad76-f62197097868_3ec31f4c.jpg',
    logoPath: '/assets/aistudio/IMG_9ec9762f-379e-40e0-ad76-f62197097868_3ec31f4c.jpg',
    presentation: {
      surfaceTone: 'light',
      surfaceClass: 'bg-white',
      paddingClass: 'p-1.5',
      hasTransparency: false,
    },
    description:
      'Partenaire et start-up officiel référencé dans l’écosystème CORIS REACTOR.',
    validationStatus: 'validated',
    exchangeableAsset: {
      status: 'pending',
      symbol: null,
      displayLabel: 'Symbole à confirmer',
    },
    readyForForms: true,
  },
  {
    id: 'partner-science-citizen-glamp',
    slug: 'science-citizen-glamp',
    officialName: 'SCIENCE CITIZEN GLAMP',
    originalFilename: 'IMG_aaea8a7a-75ae-4172-9c97-679f3e6e2144_ada0f95e.png',
    logoPath: '/assets/aistudio/IMG_aaea8a7a-75ae-4172-9c97-679f3e6e2144_ada0f95e.png',
    presentation: {
      surfaceTone: 'light',
      surfaceClass: 'bg-white',
      paddingClass: 'p-2',
      hasTransparency: true,
    },
    description:
      'Partenaire et start-up officiel référencé dans l’écosystème CORIS REACTOR.',
    validationStatus: 'validated',
    exchangeableAsset: {
      status: 'pending',
      symbol: null,
      displayLabel: 'Symbole à confirmer',
    },
    readyForForms: true,
  },
  {
    id: 'partner-rina-ai',
    slug: 'rina-ai',
    officialName: 'RINA AI',
    originalFilename: 'IMG_a4ae6247-b839-4105-bfbc-34c159c6555a_44511d22.jpg',
    logoPath: '/assets/aistudio/IMG_a4ae6247-b839-4105-bfbc-34c159c6555a_44511d22.jpg',
    presentation: {
      surfaceTone: 'dark',
      surfaceClass: 'bg-[#040B0F]',
      paddingClass: 'p-1.5',
      hasTransparency: false,
    },
    description:
      'Partenaire technologique référencé dans le répertoire officiel CORIS REACTOR.',
    validationStatus: 'validated',
    exchangeableAsset: {
      status: 'pending',
      symbol: null,
      displayLabel: 'Symbole à confirmer',
    },
    readyForForms: true,
  },
  {
    id: 'partner-reactor',
    slug: 'reactor',
    officialName: 'REACTOR',
    originalFilename: '1796685035975_c89842da.jpg',
    logoPath: '/assets/aistudio/1796685035975_c89842da.jpg',
    presentation: {
      surfaceTone: 'dark',
      surfaceClass: 'bg-[#030509]',
      paddingClass: 'p-1.5',
      hasTransparency: false,
    },
    description:
      'Partenaire principal de l’écosystème. Identité start-up distincte de l’unité échangeable Reactor (RCT).',
    validationStatus: 'validated',
    exchangeableAsset: {
      status: 'configured',
      symbol: 'RCT',
      displayLabel: 'RCT',
    },
    readyForForms: true,
  },
  {
    id: 'partner-solargroup',
    slug: 'solargroup',
    officialName: 'SOLARGROUP',
    originalFilename: 'IMG_5b9f0477-d272-4e4d-bc9d-d115b75ee924_26dfe956.jpg',
    logoPath: '/assets/aistudio/IMG_5b9f0477-d272-4e4d-bc9d-d115b75ee924_26dfe956.jpg',
    presentation: {
      surfaceTone: 'brand-blue',
      surfaceClass: 'bg-[#1877F2]',
      paddingClass: 'p-1.5',
      hasTransparency: false,
    },
    description:
      'Partenaire et start-up officiel référencé dans l’écosystème CORIS REACTOR.',
    validationStatus: 'validated',
    exchangeableAsset: {
      status: 'pending',
      symbol: null,
      displayLabel: 'Symbole à confirmer',
    },
    readyForForms: true,
  },
  {
    id: 'partner-dilan-im-mirror',
    slug: 'dilan-im-mirror',
    officialName: 'DILAN IM MIRROR',
    originalFilename: 'IMG_6c2542ba-b543-422c-91ba-cdd9c6c4b3fd_dcd4ae51.jpg',
    logoPath: '/assets/aistudio/IMG_6c2542ba-b543-422c-91ba-cdd9c6c4b3fd_dcd4ae51.jpg',
    presentation: {
      surfaceTone: 'dark',
      surfaceClass: 'bg-[#02050D]',
      paddingClass: 'p-1.5',
      hasTransparency: false,
    },
    description:
      'Partenaire et start-up officiel référencé dans l’écosystème CORIS REACTOR.',
    validationStatus: 'validated',
    exchangeableAsset: {
      status: 'pending',
      symbol: null,
      displayLabel: 'Symbole à confirmer',
    },
    readyForForms: true,
  },
];

export interface ExternalAssetOptionMeta {
  code: 'USDT' | 'USDC' | 'XOF' | 'XAF' | 'EUR' | 'USD' | 'MAD';
  kind: 'crypto' | 'fiat';
  name: string;
  subtitle: string;
  supportedNetworks?: readonly CryptoNetwork[];
  glyph: string;
  accentBgClass: string;
  accentTextClass: string;
  accentBorderClass: string;
}

export const EXTERNAL_ASSETS_CATALOG: readonly ExternalAssetOptionMeta[] = [
  {
    code: 'USDT',
    kind: 'crypto',
    name: 'USDT',
    subtitle: 'TRC20 · BEP20',
    supportedNetworks: ['TRC20', 'BEP20'],
    glyph: '₮',
    accentBgClass: 'bg-[#16A34A]',
    accentTextClass: 'text-white',
    accentBorderClass: 'border-[#4ADE80]/50',
  },
  {
    code: 'USDC',
    kind: 'crypto',
    name: 'USDC',
    subtitle: 'BEP20',
    supportedNetworks: ['BEP20'],
    glyph: '$',
    accentBgClass: 'bg-[#2563EB]',
    accentTextClass: 'text-white',
    accentBorderClass: 'border-[#60A5FA]/50',
  },
  {
    code: 'XOF',
    kind: 'fiat',
    name: 'XOF',
    subtitle: 'Franc CFA (UEMOA)',
    glyph: 'CFA',
    accentBgClass: 'bg-gradient-to-br from-[#0F766E] to-[#065F46]',
    accentTextClass: 'text-[#FDE68A]',
    accentBorderClass: 'border-[#2DD4BF]/45',
  },
  {
    code: 'XAF',
    kind: 'fiat',
    name: 'XAF',
    subtitle: 'Franc CFA (CEMAC)',
    glyph: 'FCFA',
    accentBgClass: 'bg-gradient-to-br from-[#0369A1] to-[#1E3A8A]',
    accentTextClass: 'text-[#FDE68A]',
    accentBorderClass: 'border-[#38BDF8]/45',
  },
  {
    code: 'EUR',
    kind: 'fiat',
    name: 'EUR',
    subtitle: 'Euro',
    glyph: '€',
    accentBgClass: 'bg-gradient-to-br from-[#1D4ED8] to-[#1E3A8A]',
    accentTextClass: 'text-[#FCD34D]',
    accentBorderClass: 'border-[#60A5FA]/45',
  },
  {
    code: 'USD',
    kind: 'fiat',
    name: 'USD',
    subtitle: 'Dollar US',
    glyph: '$',
    accentBgClass: 'bg-gradient-to-br from-[#15803D] to-[#14532D]',
    accentTextClass: 'text-[#ECFDF5]',
    accentBorderClass: 'border-[#4ADE80]/45',
  },
  {
    code: 'MAD',
    kind: 'fiat',
    name: 'MAD',
    subtitle: 'Dirham marocain',
    glyph: 'DH',
    accentBgClass: 'bg-gradient-to-br from-[#B91C1C] to-[#7F1D1D]',
    accentTextClass: 'text-[#FDE68A]',
    accentBorderClass: 'border-[#F87171]/45',
  },
];

export function getPartnerById(id?: string): PartnerCatalogEntry | undefined {
  if (!id) return undefined;
  return PARTNERS_CATALOG.find((partner) => partner.id === id);
}

export function getPartnerBySlug(slug: string): PartnerCatalogEntry | undefined {
  return PARTNERS_CATALOG.find((partner) => partner.slug === slug);
}

export function getExternalAssetMeta(
  code?: string
): ExternalAssetOptionMeta | undefined {
  if (!code) return undefined;
  return EXTERNAL_ASSETS_CATALOG.find((item) => item.code === code);
}

export function getConfirmedPartnerSymbol(
  partner: PartnerCatalogEntry
): string | null {
  return partner.exchangeableAsset.status === 'configured'
    ? partner.exchangeableAsset.symbol
    : null;
}

export function getValidatedPartners(): PartnerCatalogEntry[] {
  return PARTNERS_CATALOG.filter(
    (partner) => partner.validationStatus === 'validated'
  );
}

export function getPartnerValidationLabel(status: PartnerValidationStatus): string {
  switch (status) {
    case 'validated':
      return 'Validé';
    case 'pending_review':
      return 'En attente de validation';
  }
}

export function resolveLegVisual(leg: {
  category: string;
  unit: string;
  partnerId?: string;
}): { partnerId?: string; externalCode?: string } {
  if (leg.partnerId) {
    return { partnerId: leg.partnerId };
  }
  if (leg.category === 'Reactor') {
    return { partnerId: 'partner-reactor' };
  }
  if (leg.category === 'MLC') {
    return { partnerId: 'partner-mlc' };
  }
  if (leg.category === 'USDT') {
    return { externalCode: 'USDT' };
  }
  if (leg.category === 'USDC') {
    return { externalCode: 'USDC' };
  }
  return { externalCode: leg.unit };
}

