import React, { useState } from 'react';
import { CheckCircle2, Info } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { SUPPORTED_COUNTRIES, formatNumber } from '../data/demoData';
import type {
  AssetType,
  ExternalCurrency,
  Offer,
  OfferSide,
  TransactionMode,
  UserProfile,
} from '../types/coris';

interface PublishOfferPageProps {
  currentUser: UserProfile;
  onCreateOffer: (newOffer: Offer) => void;
  onGoToMyOffers: () => void;
}

const EXTERNAL_LABELS = ['USDT (TRC20)', 'USDT (BEP20)', 'USDC (BEP20)', 'EUR', 'USD', 'CAD', 'XOF', 'XAF'];

const inputCls =
  'w-full h-11 sm:h-10 px-3 text-sm bg-[#060E1F] text-white placeholder:text-slate-500 border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]';

export const PublishOfferPage: React.FC<PublishOfferPageProps> = ({
  currentUser,
  onCreateOffer,
  onGoToMyOffers,
}) => {
  const [side, setSide] = useState<OfferSide>('sell');
  const [assetType, setAssetType] = useState<AssetType>('Reactor');
  const [externalAssetChoice, setExternalAssetChoice] = useState('USDT (TRC20)');
  const [amount, setAmount] = useState('1000');
  const [unitPrice, setUnitPrice] = useState('618');
  const [settlementCurrency, setSettlementCurrency] = useState<ExternalCurrency>('XOF');
  const [minAmount, setMinAmount] = useState('200');
  const [maxAmount, setMaxAmount] = useState('1000');
  const [country, setCountry] = useState(currentUser.country);
  const [paymentMethodInput, setPaymentMethodInput] = useState('Wave CI, Orange Money CI');
  const [transactionMode, setTransactionMode] = useState<TransactionMode>('p2p_direct');
  const [sellerEscrowReady, setSellerEscrowReady] = useState(false);
  const [terms, setTerms] = useState(
    'Échange rapide entre membres vérifiés. Preuve déclarative requise dès réception.'
  );
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const resolvedAssetLabel =
    assetType === 'Reactor'
      ? 'Unités Reactor (RCT)'
      : assetType === 'MLC'
      ? 'Unités MLC'
      : externalAssetChoice;

  const numericAmount = Number(amount) || 0;
  const numericUnitPrice = Number(unitPrice) || 0;
  const estimatedTotal = numericAmount * numericUnitPrice;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (numericAmount <= 0 || numericUnitPrice <= 0) {
      setErrorMsg('Veuillez saisir un montant et un tarif unitaire valides supérieurs à zéro.');
      return;
    }

    if (transactionMode === 'escrow_optional' && side === 'sell' && !sellerEscrowReady) {
      setErrorMsg(
        'En tant que vendeur, vous devez confirmer explicitement votre accord de principe pour le séquestre facultatif.'
      );
      return;
    }

    const methods = paymentMethodInput
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);

    if (methods.length === 0) {
      setErrorMsg('Indiquez au moins un mode de paiement externe.');
      return;
    }

    const created: Offer = {
      id: `off-demo-${Date.now()}`,
      authorId: currentUser.id,
      authorName: currentUser.fullName,
      authorCountry: currentUser.country,
      authorVerified: currentUser.verificationStatus === 'verified',
      authorCompletedCount: currentUser.completedExchanges,
      side,
      assetType,
      assetLabel: resolvedAssetLabel,
      amount: numericAmount,
      unitPrice: numericUnitPrice,
      settlementCurrency,
      minAmount: Number(minAmount) || Math.min(100, numericAmount),
      maxAmount: Number(maxAmount) || numericAmount,
      country,
      paymentMethods: methods,
      transactionMode,
      escrowOptionalNote:
        transactionMode === 'escrow_optional'
          ? 'Séquestre facultatif ouvert sous réserve d’un intermédiaire légalement habilité dans le pays.'
          : undefined,
      terms,
      status: 'active',
      createdAt: 'À l’instant (session démo)',
      requestsCount: 0,
      isDemo: true,
    };

    onCreateOffer(created);
    setSubmittedNotice(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Publier une offre P2P</h1>
        <p className="text-sm text-slate-300 mt-1">
          Configurez une proposition d’achat ou de vente. L’enregistrement en session locale est immédiatement visible sur le marché.
        </p>
      </div>

      {submittedNotice && (
        <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-emerald-200">
            <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-white">Offre ajoutée à la session de démonstration</div>
              <div className="text-xs text-emerald-200/90 mt-0.5">
                Elle est désormais visible dans « Marché P2P » et « Mes offres » pour cette session.
              </div>
            </div>
          </div>
          <Button variant="primary" size="sm" onClick={onGoToMyOffers}>
            Voir mes offres
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2" title="Paramètres de l’offre">
          <form onSubmit={handleSubmit} className="space-y-5">
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-400/40 text-xs text-red-200">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-2">
                Sens de l’opération
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#060E1F] border border-white/10 rounded-xl max-w-sm">
                <button
                  type="button"
                  onClick={() => setSide('sell')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    side === 'sell'
                      ? 'bg-[#2DD4BF] text-[#061022]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Je vends
                </button>
                <button
                  type="button"
                  onClick={() => setSide('buy')}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    side === 'buy'
                      ? 'bg-[#2DD4BF] text-[#061022]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  J’achète
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Type d’actif
                </label>
                <select
                  value={assetType}
                  onChange={(e) => setAssetType(e.target.value as AssetType)}
                  className={inputCls}
                >
                  <option value="Reactor">Reactor (RCT)</option>
                  <option value="MLC">MLC</option>
                  <option value="Devise externe">Devise externe</option>
                </select>
              </div>

              {assetType === 'Devise externe' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Actif externe (réseau autorisé)
                  </label>
                  <select
                    value={externalAssetChoice}
                    onChange={(e) => setExternalAssetChoice(e.target.value)}
                    className={inputCls}
                  >
                    {EXTERNAL_LABELS.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Devise de règlement
                  </label>
                  <select
                    value={settlementCurrency}
                    onChange={(e) => setSettlementCurrency(e.target.value as ExternalCurrency)}
                    className={inputCls}
                  >
                    <option value="XOF">XOF (Franc CFA UEMOA)</option>
                    <option value="XAF">XAF (Franc CFA CEMAC)</option>
                    <option value="EUR">EUR (Euro)</option>
                    <option value="USD">USD (Dollar US)</option>
                    <option value="CAD">CAD (Dollar canadien)</option>
                    <option value="USDT (TRC20)">USDT (TRC20)</option>
                    <option value="USDT (BEP20)">USDT (BEP20)</option>
                    <option value="USDC (BEP20)">USDC (BEP20)</option>
                  </select>
                </div>
              )}
            </div>

            {assetType === 'Devise externe' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Devise de règlement en contrepartie
                  </label>
                  <select
                    value={settlementCurrency}
                    onChange={(e) => setSettlementCurrency(e.target.value as ExternalCurrency)}
                    className={inputCls}
                  >
                    <option value="XOF">XOF</option>
                    <option value="XAF">XAF</option>
                    <option value="EUR">EUR</option>
                    <option value="USD">USD</option>
                    <option value="CAD">CAD</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Réseaux crypto pris en charge à titre déclaratif : USDT (TRC20 / BEP20) et USDC (BEP20).
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Quantité totale
                </label>
                <input
                  type="number"
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Tarif unitaire ({settlementCurrency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0.01}
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Minimum
                </label>
                <input
                  type="number"
                  min={1}
                  value={minAmount}
                  onChange={(e) => setMinAmount(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Maximum
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Pays concerné
                </label>
                <select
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
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Modes de paiement (séparés par une virgule)
                </label>
                <input
                  type="text"
                  value={paymentMethodInput}
                  onChange={(e) => setPaymentMethodInput(e.target.value)}
                  placeholder="Ex. Wave CI, Orange Money CI, Virement"
                  className={inputCls}
                />
              </div>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-medium text-slate-300">
                Mode de transaction
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTransactionMode('p2p_direct')}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    transactionMode === 'p2p_direct'
                      ? 'border-[#2DD4BF] bg-[#2DD4BF]/10'
                      : 'border-white/15 bg-[#060E1F]/60 hover:border-white/30'
                  }`}
                >
                  <div className="text-sm font-semibold text-white">A. P2P direct</div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Les deux membres réalisent directement leur échange hors plateforme et confirment chaque étape dans CORIS REACTOR.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setTransactionMode('escrow_optional')}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    transactionMode === 'escrow_optional'
                      ? 'border-[#D4AF37] bg-[#D4AF37]/12'
                      : 'border-white/15 bg-[#060E1F]/60 hover:border-white/30'
                  }`}
                >
                  <div className="text-sm font-semibold text-[#F2D785]">
                    B. Séquestre facultatif
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Option recommandée pour les montants importants, soumise à l’accord explicite du vendeur et via intermédiaire légalement habilité.
                  </p>
                </button>
              </div>

              {transactionMode === 'escrow_optional' && side === 'sell' && (
                <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#D4AF37]/12 border border-[#D4AF37]/40 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sellerEscrowReady}
                    onChange={(e) => setSellerEscrowReady(e.target.checked)}
                    className="mt-0.5 rounded accent-[#2DD4BF]"
                  />
                  <span>
                    En tant que vendeur, j’accepte explicitement le recours au séquestre facultatif via un intermédiaire légalement habilité et vérifié dans le pays concerné.
                  </span>
                </label>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Conditions particulières de l’offre
              </label>
              <textarea
                rows={3}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                className="w-full p-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button type="submit" variant="primary" size="lg">
                Publier l’offre (session démo)
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-5">
          <Card title="Aperçu de l’annonce">
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>{country}</span>
                <span className="text-[#2DD4BF] font-medium">
                  {side === 'sell' ? 'Vente' : 'Achat'}
                </span>
              </div>
              <div className="font-display text-lg font-bold text-white">
                {resolvedAssetLabel}
              </div>
              <div className="p-3.5 rounded-xl bg-[#060E1F] border border-white/10 space-y-1.5 tabular-nums text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Quantité :</span>
                  <span className="font-semibold text-white">{formatNumber(numericAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Tarif unitaire :</span>
                  <span className="font-semibold text-white">
                    {formatNumber(numericUnitPrice)} {settlementCurrency}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-white/10">
                  <span className="text-slate-400">Contre-valeur totale :</span>
                  <span className="font-bold text-[#2DD4BF]">
                    {formatNumber(estimatedTotal)} {settlementCurrency}
                  </span>
                </div>
              </div>
              <div className="text-xs text-slate-300">
                <span className="text-slate-400">Mode : </span>
                <strong className="text-[#F2D785]">
                  {transactionMode === 'escrow_optional' ? 'Séquestre facultatif' : 'P2P direct'}
                </strong>
              </div>
            </div>
          </Card>

          <Card title="Règles de publication">
            <div className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
              <Info className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p>
                  CORIS REACTOR ne conserve ni ne transfère automatiquement les fonds externes.
                </p>
                <p>
                  Lors de la connexion Supabase, chaque publication sera validée côté serveur et persistée.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
