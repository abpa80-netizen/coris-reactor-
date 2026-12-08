import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  FileText,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { formatNumber } from '../data/demoData';
import {
  getTransactionModeLabel,
  getTransactionStatusMeta,
} from '../utils/statusHelpers';
import type { Transaction, TransactionStatus, TransferProof } from '../types/coris';

interface TransactionsPageProps {
  transactions: Transaction[];
  selectedTxId?: string | null;
  onAddProof: (txId: string, proof: TransferProof) => void;
  onConfirmReceipt: (txId: string) => void;
  onGrantEscrowConsent: (txId: string) => void;
}

export const TransactionsPage: React.FC<TransactionsPageProps> = ({
  transactions,
  selectedTxId,
  onAddProof,
  onConfirmReceipt,
  onGrantEscrowConsent,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | TransactionStatus>('all');
  const [activeTxId, setActiveTxId] = useState<string>(
    selectedTxId || transactions[0]?.id || ''
  );
  const [proofModalOpen, setProofModalOpen] = useState(false);

  const [networkOrChannel, setNetworkOrChannel] = useState('USDT (TRC20)');
  const [amountLabel, setAmountLabel] = useState('');
  const [recipientLabel, setRecipientLabel] = useState('');
  const [txid, setTxid] = useState('');
  const [proofNote, setProofNote] = useState('');

  useEffect(() => {
    if (selectedTxId) {
      setActiveTxId(selectedTxId);
    }
  }, [selectedTxId]);

  const filtered = transactions.filter((tx) =>
    statusFilter === 'all' ? true : tx.status === statusFilter
  );

  const activeTx =
    transactions.find((t) => t.id === activeTxId) || filtered[0] || transactions[0];

  const handleOpenProofModal = () => {
    if (!activeTx) return;
    setNetworkOrChannel(activeTx.paymentMethod);
    setAmountLabel(`${formatNumber(activeTx.counterValue)} ${activeTx.counterCurrency}`);
    setRecipientLabel(activeTx.currentUserSide === 'buy' ? activeTx.sellerName : activeTx.buyerName);
    setTxid('');
    setProofNote('');
    setProofModalOpen(true);
  };

  const handleProofSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTx || !networkOrChannel.trim() || !amountLabel.trim() || !recipientLabel.trim()) {
      return;
    }
    const newProof: TransferProof = {
      id: `prf-${Date.now()}`,
      declaredBy: 'Amadou Kouyaté',
      networkOrChannel: networkOrChannel.trim(),
      amountLabel: amountLabel.trim(),
      recipientLabel: recipientLabel.trim(),
      txid: txid.trim() || undefined,
      note: proofNote.trim() || undefined,
      declaredAt: 'À l’instant (session démo)',
      isDeclarativeOnly: true,
    };
    onAddProof(activeTx.id, newProof);
    setProofModalOpen(false);
  };

  const firstPendingIndex = activeTx
    ? activeTx.steps.findIndex((s) => !s.completed)
    : -1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Mes échanges et suivi de coordination
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Suivi déclaratif de vos échanges P2P convenus entre membres hors plateforme, étapes de coordination et confirmations mutuelles.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0B1830] border border-white/10 rounded-xl overflow-x-auto max-w-full">
          {[
            { id: 'all', label: 'Tous' },
            { id: 'awaiting_payment', label: 'En attente' },
            { id: 'proof_declared', label: 'Preuve déclarée' },
            { id: 'completed', label: 'Terminés' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as 'all' | TransactionStatus)}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#2DD4BF] text-[#061022] font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-[#0B1830] border border-white/12 tabular-nums">
          <div className="text-[11px] text-slate-400">En cours</div>
          <div className="font-display text-lg sm:text-xl font-bold text-[#2DD4BF] mt-0.5">
            {transactions.filter((t) => t.status !== 'completed' && t.status !== 'cancelled').length}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[#0B1830] border border-white/12 tabular-nums">
          <div className="text-[11px] text-slate-400">Terminées</div>
          <div className="font-display text-lg sm:text-xl font-bold text-emerald-300 mt-0.5">
            {transactions.filter((t) => t.status === 'completed').length}
          </div>
        </div>
        <div className="p-3.5 rounded-xl bg-[#0B1830] border border-white/12 tabular-nums">
          <div className="text-[11px] text-slate-400">Total suivi</div>
          <div className="font-display text-lg sm:text-xl font-bold text-white mt-0.5">
            {transactions.length}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left list */}
        <div className="xl:col-span-5 space-y-3">
          {filtered.map((tx) => {
            const meta = getTransactionStatusMeta(tx.status);
            const selected = activeTx?.id === tx.id;
            return (
              <button
                key={tx.id}
                type="button"
                onClick={() => setActiveTxId(tx.id)}
                className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                  selected
                    ? 'bg-[#0F2347] border-[#2DD4BF] ring-1 ring-[#2DD4BF]/50'
                    : 'bg-[#0B1830] border-white/12 hover:border-[#D4AF37]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-mono font-semibold text-[#5EEAD4] tabular-nums">
                    {tx.reference}
                  </span>
                  <span className="tabular-nums">{tx.updatedAt}</span>
                </div>
                <div className="mt-1.5 font-display font-bold text-white tabular-nums">
                  {tx.assetLabel} ⇄ {formatNumber(tx.counterValue)} {tx.counterCurrency}
                </div>
                <div className="mt-1 text-xs text-slate-300">
                  {getTransactionModeLabel(tx.mode)} · {tx.country}
                </div>
                <div className="mt-2.5">
                  <StatusBadge tone={meta.tone} label={meta.label} />
                </div>
              </button>
            );
          })}
        </div>

        {/* Right detail with visual timeline */}
        {activeTx && (
          <div className="xl:col-span-7 space-y-5">
            <Card
              title={`Détail de l’opération ${activeTx.reference}`}
              subtitle={`${activeTx.country} · ${getTransactionModeLabel(activeTx.mode)} · Créée le ${activeTx.createdAt}`}
              action={
                <StatusBadge
                  tone={getTransactionStatusMeta(activeTx.status).tone}
                  label={getTransactionStatusMeta(activeTx.status).label}
                />
              }
            >
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-[#060E1F] border border-white/10 text-xs">
                  <div>
                    <span className="text-slate-400">Actif échangé</span>
                    <div className="font-display text-sm font-bold text-white tabular-nums mt-0.5">
                      {activeTx.assetLabel}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Contre-valeur externe</span>
                    <div className="font-display text-sm font-bold text-[#2DD4BF] tabular-nums mt-0.5">
                      {formatNumber(activeTx.counterValue)} {activeTx.counterCurrency}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-400">Canal externe prévu</span>
                    <div className="font-semibold text-white mt-0.5">
                      {activeTx.paymentMethod}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#060E1F]/60 border border-white/10">
                    <div className="text-slate-400">Acheteur</div>
                    <div className="font-semibold text-sm text-white mt-0.5">
                      {activeTx.buyerName}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#060E1F]/60 border border-white/10">
                    <div className="text-slate-400">Vendeur</div>
                    <div className="font-semibold text-sm text-white mt-0.5">
                      {activeTx.sellerName}
                    </div>
                  </div>
                </div>

                {activeTx.mode === 'escrow_optional' && (
                  <div className="p-4 rounded-xl bg-[#D4AF37]/12 border border-[#D4AF37]/40 text-xs text-slate-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#F2D785] flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                        Séquestre facultatif
                      </span>
                      <span className="font-medium text-white">
                        {activeTx.sellerEscrowAccepted
                          ? 'Accord vendeur confirmé'
                          : 'En attente de l’accord explicite du vendeur'}
                      </span>
                    </div>
                    <p className="leading-relaxed">
                      Intermédiaire désigné :{' '}
                      <strong className="text-white">
                        {activeTx.intermediaryName || 'À sélectionner'}
                      </strong>
                      {activeTx.intermediaryHasCustodyAuth
                        ? ' — Habilité légalement à conserver des fonds dans le pays concerné (vérifié par Administration).'
                        : ' — Coordination uniquement (ne conserve pas les fonds).'}
                    </p>
                    {!activeTx.sellerEscrowAccepted && (
                      <Button
                        variant="gold"
                        size="sm"
                        onClick={() => onGrantEscrowConsent(activeTx.id)}
                      >
                        Confirmer l’accord vendeur pour le séquestre
                      </Button>
                    )}
                  </div>
                )}

                {/* Visual Timeline */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h3 className="font-display text-sm font-semibold text-white">
                      Timeline de progression
                    </h3>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {activeTx.steps.filter((s) => s.completed).length} / {activeTx.steps.length} étapes
                    </span>
                  </div>

                  <ol className="relative space-y-0">
                    {activeTx.steps.map((step, idx) => {
                      const isLast = idx === activeTx.steps.length - 1;
                      const isCurrent = !step.completed && idx === firstPendingIndex;

                      return (
                        <li key={idx} className="relative flex gap-3.5 pb-5 last:pb-0">
                          {!isLast && (
                            <span
                              aria-hidden="true"
                              className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${
                                step.completed ? 'bg-emerald-400/50' : 'bg-white/15'
                              }`}
                            />
                          )}

                          <div
                            className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold tabular-nums border ${
                              step.completed
                                ? 'bg-emerald-500 border-emerald-400 text-[#061022]'
                                : isCurrent
                                ? 'bg-[#2DD4BF]/20 border-[#2DD4BF] text-[#5EEAD4]'
                                : 'bg-[#060E1F] border-white/20 text-slate-400'
                            }`}
                          >
                            {step.completed ? (
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : isCurrent ? (
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <span>{idx + 1}</span>
                            )}
                          </div>

                          <div className="flex-1 min-w-0 pt-0.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <div>
                              <div
                                className={`text-sm ${
                                  step.completed
                                    ? 'font-semibold text-white'
                                    : isCurrent
                                    ? 'font-semibold text-[#5EEAD4]'
                                    : 'font-normal text-slate-400'
                                }`}
                              >
                                {step.label}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {step.completed
                                  ? 'Étape validée'
                                  : isCurrent
                                  ? 'Action attendue'
                                  : 'Étape à venir'}
                              </div>
                            </div>
                            {step.timestamp && (
                              <span className="text-xs font-mono text-slate-300 tabular-nums shrink-0">
                                {step.timestamp}
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                {/* Declarative Proofs */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="font-display text-sm font-semibold text-white">
                      Preuves déclaratives de transfert externe
                    </h3>
                    {activeTx.status !== 'completed' && activeTx.status !== 'cancelled' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<FileText className="w-3.5 h-3.5" />}
                        onClick={handleOpenProofModal}
                      >
                        Déclarer un transfert
                      </Button>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200 mb-3 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <span>
                      Les informations ci-dessous sont purement déclaratives. CORIS REACTOR ne réalise aucune vérification automatique on-chain ni bancaire des TXID saisis.
                    </span>
                  </div>

                  {activeTx.proofs.length === 0 ? (
                    <div className="text-xs text-slate-400 p-4 rounded-xl border border-dashed border-white/15 text-center">
                      Aucune preuve déclarative soumise pour le moment.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {activeTx.proofs.map((proof) => (
                        <div
                          key={proof.id}
                          className="p-3.5 rounded-xl bg-[#060E1F] border border-white/12 text-xs space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-white">
                              Déclaré par {proof.declaredBy}
                            </span>
                            <span className="text-[#E6C776] tabular-nums">
                              {proof.declaredAt} · Déclaratif uniquement
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-slate-300">
                            <div>
                              Réseau / Canal :{' '}
                              <strong className="text-white">{proof.networkOrChannel}</strong>
                            </div>
                            <div className="tabular-nums">
                              Montant : <strong className="text-[#2DD4BF]">{proof.amountLabel}</strong>
                            </div>
                            <div>
                              Destinataire :{' '}
                              <strong className="text-white">{proof.recipientLabel}</strong>
                            </div>
                            {proof.txid && (
                              <div className="font-mono break-all">
                                TXID (non vérifié auto.) :{' '}
                                <strong className="text-white">{proof.txid}</strong>
                              </div>
                            )}
                          </div>
                          {proof.note && <p className="text-slate-400 italic">{proof.note}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                {activeTx.status !== 'completed' && (
                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                    <Button
                      variant="primary"
                      size="md"
                      icon={<Check className="w-4 h-4" />}
                      onClick={() => onConfirmReceipt(activeTx.id)}
                    >
                      Confirmer la réception
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Proof Modal */}
      <Modal
        open={proofModalOpen}
        onClose={() => setProofModalOpen(false)}
        title="Soumettre une preuve déclarative de transfert"
        subtitle="Les transferts sont effectués hors plateforme"
        footer={
          <>
            <Button variant="secondary" onClick={() => setProofModalOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" form="proof-form" variant="primary">
              Enregistrer la déclaration
            </Button>
          </>
        }
      >
        <form id="proof-form" onSubmit={handleProofSubmit} className="space-y-4 text-sm">
          <div className="p-3 rounded-xl bg-[#D4AF37]/12 border border-[#D4AF37]/35 text-xs text-slate-200">
            Rappel : pour les cryptomonnaies, seuls les réseaux USDT (TRC20 / BEP20) et USDC (BEP20) sont pris en charge à titre déclaratif. Aucun TXID n’est vérifié automatiquement sur la blockchain.
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Réseau ou canal utilisé
            </label>
            <input
              type="text"
              required
              value={networkOrChannel}
              onChange={(e) => setNetworkOrChannel(e.target.value)}
              placeholder="Ex. Wave Sénégal, Virement SEPA, USDT (TRC20), USDC (BEP20)"
              className="w-full h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Montant transféré
              </label>
              <input
                type="text"
                required
                value={amountLabel}
                onChange={(e) => setAmountLabel(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Destinataire déclaré
              </label>
              <input
                type="text"
                required
                value={recipientLabel}
                onChange={(e) => setRecipientLabel(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Référence ou TXID éventuel (déclaratif uniquement)
            </label>
            <input
              type="text"
              value={txid}
              onChange={(e) => setTxid(e.target.value)}
              placeholder="Optionnel — ex. référence mobile money ou hash TRC20/BEP20"
              className="w-full h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Précision complémentaire
            </label>
            <textarea
              rows={2}
              value={proofNote}
              onChange={(e) => setProofNote(e.target.value)}
              className="w-full p-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
