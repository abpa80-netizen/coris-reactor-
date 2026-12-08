import React from 'react';
import { Check, ChevronDown, ChevronUp, Lock } from 'lucide-react';
import {
  EXTERNAL_ASSETS_CATALOG,
  PARTNERS_CATALOG,
  getConfirmedPartnerSymbol,
  getExternalAssetMeta,
  getPartnerById,
} from '../../data/partnersCatalog';
import type { CryptoNetwork, ExchangeAssetCategory } from '../../types/coris';
import { AssetVisualBadge } from './AssetVisualBadge';

export interface AssetSelectionValue {
  category: ExchangeAssetCategory;
  partnerId?: string;
  network: CryptoNetwork;
  fiatCurrency: string;
}

interface AssetVisualSelectorProps {
  idPrefix: string;
  label: string;
  value: AssetSelectionValue;
  isOpen: boolean;
  onToggleOpen: () => void;
  onSelect: (next: Partial<AssetSelectionValue>) => void;
  disabledKeys?: Set<string>;
  accentTone?: 'turquoise' | 'gold';
}

export function getSelectionIdentityKey(val: {
  category: ExchangeAssetCategory;
  partnerId?: string;
  network: CryptoNetwork;
  fiatCurrency: string;
  customFiat?: string;
}): string {
  if (val.partnerId) {
    return `partner:${val.partnerId}`;
  }
  if (val.category === 'Reactor') return 'partner:partner-reactor';
  if (val.category === 'MLC') return 'partner:partner-mlc';
  if (val.category === 'USDT') return `crypto:USDT:${val.network}`;
  if (val.category === 'USDC') return 'crypto:USDC:BEP20';
  const code =
    val.fiatCurrency === 'Autre'
      ? (val.customFiat || '').trim().toUpperCase() || 'AUTRE'
      : val.fiatCurrency;
  return `fiat:${code}`;
}

export const AssetVisualSelector: React.FC<AssetVisualSelectorProps> = ({
  idPrefix,
  label,
  value,
  isOpen,
  onToggleOpen,
  onSelect,
  disabledKeys,
  accentTone = 'turquoise',
}) => {
  const activePartner = getPartnerById(
    value.partnerId ||
      (value.category === 'Reactor'
        ? 'partner-reactor'
        : value.category === 'MLC'
          ? 'partner-mlc'
          : undefined)
  );

  const externalCode =
    value.category === 'USDT'
      ? 'USDT'
      : value.category === 'USDC'
        ? 'USDC'
        : value.category === 'Fiat'
          ? value.fiatCurrency
          : undefined;

  const activeExternal = getExternalAssetMeta(externalCode);
  const confirmedPartnerSymbol = activePartner
    ? getConfirmedPartnerSymbol(activePartner)
    : null;

  const selectedName = activePartner
    ? activePartner.officialName
    : activeExternal
      ? activeExternal.name
      : value.fiatCurrency === 'Autre'
        ? 'Autre devise'
        : value.fiatCurrency;

  const selectedSub = activePartner
    ? confirmedPartnerSymbol
      ? `Symbole confirmé : ${confirmedPartnerSymbol}`
      : 'Partenaire officiel · Symbole à confirmer'
    : value.category === 'USDT' || value.category === 'USDC'
      ? `Réseau ${value.network}`
      : activeExternal?.subtitle || 'Devise externe';

  const borderFocusCls =
    accentTone === 'gold'
      ? 'border-[#D4AF37]/45 hover:border-[#F2D785]'
      : 'border-[#2DD4BF]/45 hover:border-[#2DD4BF]';

  const isKeyDisabled = (key: string) => Boolean(disabledKeys?.has(key));

  return (
    <div className="space-y-2.5" data-asset-selector={idPrefix}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-300">{label}</span>
      </div>

      {/* Bouton résumé de l'actif actuellement sélectionné */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        aria-controls={`${idPrefix}-visual-grid`}
        className={`w-full p-2.5 sm:p-3 rounded-xl bg-[#060E1F] border ${borderFocusCls} flex items-center justify-between gap-3 text-left transition-colors cursor-pointer`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <AssetVisualBadge
            partnerId={activePartner?.id}
            externalCode={externalCode}
            size="thumb"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-sm font-bold text-white truncate">
                {selectedName}
              </span>
              {confirmedPartnerSymbol && (
                <span className="font-mono text-[11px] font-semibold text-[#5EEAD4]">
                  {confirmedPartnerSymbol}
                </span>
              )}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {selectedSub}
            </div>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5EEAD4] shrink-0">
          <span className="hidden sm:inline">
            {isOpen ? 'Masquer' : 'Changer d’actif'}
          </span>
          <span className="sm:hidden">{isOpen ? 'Fermer' : 'Choisir'}</span>
          {isOpen ? (
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {/* Grille visuelle de sélection (8 partenaires + crypto/devises) */}
      {isOpen && (
        <div
          id={`${idPrefix}-visual-grid`}
          className="p-3 sm:p-3.5 rounded-xl bg-[#050C1B] border border-white/15 space-y-3.5"
        >
          {/* Groupe 1 : Les 8 partenaires officiels */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#F2D785]">
              <span>Partenaires &amp; actifs écosystème (8)</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PARTNERS_CATALOG.map((partner) => {
                const key = `partner:${partner.id}`;
                const isSelected = activePartner?.id === partner.id;
                const disabled = !isSelected && isKeyDisabled(key);
                const symbol = getConfirmedPartnerSymbol(partner);

                return (
                  <button
                    key={partner.id}
                    type="button"
                    disabled={disabled}
                    aria-label={`Sélectionner ${partner.officialName}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      const nextCategory: ExchangeAssetCategory =
                        partner.id === 'partner-reactor'
                          ? 'Reactor'
                          : partner.id === 'partner-mlc'
                            ? 'MLC'
                            : 'Partner';
                      onSelect({
                        category: nextCategory,
                        partnerId: partner.id,
                      });
                    }}
                    className={`relative p-2 rounded-xl border text-left transition-all flex flex-col justify-between gap-1.5 ${
                      isSelected
                        ? 'bg-[#102952] border-[#2DD4BF] ring-2 ring-[#2DD4BF]/30 cursor-pointer'
                        : disabled
                          ? 'bg-[#071124]/60 border-white/8 opacity-45 cursor-not-allowed'
                          : 'bg-[#09162E] border-white/12 hover:border-[#D4AF37]/60 hover:bg-[#0D1F40] cursor-pointer'
                    }`}
                  >
                    <AssetVisualBadge partnerId={partner.id} size="tile" />

                    <div className="min-w-0 space-y-0.5">
                      <div className="text-[10.5px] sm:text-[11px] font-bold text-white leading-tight line-clamp-2">
                        {partner.officialName}
                      </div>
                      <div className="text-[10px] leading-tight truncate">
                        {disabled ? (
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                            Déjà choisi
                          </span>
                        ) : symbol ? (
                          <span className="font-mono font-semibold text-[#5EEAD4]">
                            {symbol}
                          </span>
                        ) : (
                          <span className="text-slate-400">À confirmer</span>
                        )}
                      </div>
                    </div>

                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#2DD4BF] text-[#051021] flex items-center justify-center shadow"
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Groupe 2 : Cryptomonnaies & Devises externes */}
          <div className="space-y-2 pt-2.5 border-t border-white/10">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5EEAD4]">
              Cryptomonnaies &amp; Devises externes
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {EXTERNAL_ASSETS_CATALOG.map((item) => {
                const isCrypto = item.kind === 'crypto';
                const isSelected =
                  (item.code === 'USDT' && value.category === 'USDT') ||
                  (item.code === 'USDC' && value.category === 'USDC') ||
                  (item.kind === 'fiat' &&
                    value.category === 'Fiat' &&
                    value.fiatCurrency === item.code);

                let disabled = false;
                let chosenNetwork: CryptoNetwork = value.network;

                if (!isSelected) {
                  if (item.code === 'USDT') {
                    const trcUsed = isKeyDisabled('crypto:USDT:TRC20');
                    const bepUsed = isKeyDisabled('crypto:USDT:BEP20');
                    disabled = trcUsed && bepUsed;
                    if (trcUsed && !bepUsed) chosenNetwork = 'BEP20';
                    else if (!trcUsed) chosenNetwork = 'TRC20';
                  } else if (item.code === 'USDC') {
                    disabled = isKeyDisabled('crypto:USDC:BEP20');
                    chosenNetwork = 'BEP20';
                  } else {
                    disabled = isKeyDisabled(`fiat:${item.code}`);
                  }
                }

                return (
                  <button
                    key={item.code}
                    type="button"
                    disabled={disabled}
                    aria-label={`Sélectionner ${item.name}`}
                    aria-pressed={isSelected}
                    onClick={() => {
                      if (item.code === 'USDT') {
                        onSelect({
                          category: 'USDT',
                          partnerId: undefined,
                          network: chosenNetwork,
                        });
                      } else if (item.code === 'USDC') {
                        onSelect({
                          category: 'USDC',
                          partnerId: undefined,
                          network: 'BEP20',
                        });
                      } else {
                        onSelect({
                          category: 'Fiat',
                          partnerId: undefined,
                          fiatCurrency: item.code,
                        });
                      }
                    }}
                    className={`relative p-2 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                      isSelected
                        ? 'bg-[#102952] border-[#2DD4BF] ring-2 ring-[#2DD4BF]/30 cursor-pointer'
                        : disabled
                          ? 'bg-[#071124]/60 border-white/8 opacity-45 cursor-not-allowed'
                          : 'bg-[#09162E] border-white/12 hover:border-[#2DD4BF]/55 hover:bg-[#0D1F40] cursor-pointer'
                    }`}
                  >
                    <AssetVisualBadge externalCode={item.code} size="thumb" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white leading-tight truncate">
                        {item.name}
                      </div>
                      <div className="text-[10px] text-slate-400 leading-tight truncate">
                        {disabled
                          ? 'Déjà choisi'
                          : isCrypto
                            ? item.subtitle
                            : item.subtitle}
                      </div>
                    </div>

                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="w-4 h-4 rounded-full bg-[#2DD4BF] text-[#051021] flex items-center justify-center shrink-0"
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}

              {/* Option Autre devise personnalisée */}
              <button
                type="button"
                aria-label="Sélectionner Autre devise"
                aria-pressed={
                  value.category === 'Fiat' && value.fiatCurrency === 'Autre'
                }
                onClick={() =>
                  onSelect({
                    category: 'Fiat',
                    partnerId: undefined,
                    fiatCurrency: 'Autre',
                  })
                }
                className={`relative p-2 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                  value.category === 'Fiat' && value.fiatCurrency === 'Autre'
                    ? 'bg-[#102952] border-[#2DD4BF] ring-2 ring-[#2DD4BF]/30'
                    : 'bg-[#09162E] border-white/12 hover:border-[#2DD4BF]/55 hover:bg-[#0D1F40]'
                }`}
              >
                <AssetVisualBadge externalCode="AUTRE" size="thumb" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white leading-tight truncate">
                    Autre
                  </div>
                  <div className="text-[10px] text-slate-400 leading-tight truncate">
                    CAD, GBP, CHF...
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
