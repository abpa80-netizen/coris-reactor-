import React, { useState } from 'react';
import {
  PauseCircle,
  PlayCircle,
  Trash2,
  Edit3,
  PlusCircle,
  Plus,
  Check,
  X,
  ArrowRight,
  Lock,
  Loader2,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import {
  formatNumber,
  formatWantedOptionsSummary,
} from '../data/demoData';
import {
  getExchangeRequestStatusMeta,
  getOfferStatusMeta,
  getTransactionModeLabel,
} from '../utils/statusHelpers';
import {
  canDeleteOffer,
  canReactivateOffer,
  canUpdateOffer,
  isOfferExpired,
  isOfferOwnedByUser,
} from '../utils/transactionRules';
import type {
  CryptoNetwork,
  ExchangeAssetCategory,
  ExchangeRequest,
  Offer,
  Transaction,
  WantedOption,
} from '../types/coris';

interface MyOffersPageProps {
  offers: Offer[];
  exchangeRequests?: ExchangeRequest[];
  transactions?: Transaction[];
  currentUserId: string;
  onToggleOfferStatus: (offerId: string) => Promise<void> | void;
  onUpdateOffer: (offerId: string, patch: Partial<Offer>) => void;
  onDeleteOffer: (offerId: string) => void;
  onAcceptRequest?: (
    requestId: string
  ) => Promise<{ ok: boolean; reason?: string; transactionId?: string }>;
  onRejectRequest?: (requestId: string, reason?: string) => void;
  onOpenTransaction?: (txId: string) => void;
  onNavigatePublish: () => void;
  onActivateDemoSession?: () => void;
}

interface EditOptionRow {
  id: string;
  category: ExchangeAssetCategory;
  amount: string;
  network: CryptoNetwork;
  fiatUnit: string;
}

function formatOfferCreatedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function buildEditedWantedOption(row: EditOptionRow): WantedOption {
  const amt = Number(row.amount) || 0;
  if (row.category === 'Reactor') {
    return {
      id: row.id,
      category: 'Reactor',
      assetType: 'Reactor',
      amount: amt,
      unit: 'RCT',
      displayLabel: 'Reactor (RCT)',
    };
  }
  if (row.category === 'MLC') {
    return {
      id: row.id,
      category: 'MLC',
      assetType: 'MLC',
      amount: amt,
      unit: 'MLC',
      displayLabel: 'MLC',
    };
  }
  if (row.category === 'USDT') {
    return {
      id: row.id,
      category: 'USDT',
      assetType: 'Devise externe',
      amount: amt,
      unit: 'USDT',
      network: row.network,
      displayLabel: `USDT (${row.network})`,
    };
  }
  if (row.category === 'USDC') {
    return {
      id: row.id,
      category: 'USDC',
      assetType: 'Devise externe',
      amount: amt,
      unit: 'USDC',
      network: 'BEP20',
      displayLabel: 'USDC (BEP20)',
    };
  }
  const code = row.fiatUnit.trim().toUpperCase() || 'XOF';
  return {
    id: row.id,
    category: 'Fiat',
    assetType: 'Devise externe',
    amount: amt,
    unit: code,
    displayLabel: code,
  };
}

export const MyOffersPage: React.FC<MyOffersPageProps> = ({
  offers,
  exchangeRequests = [],
  transactions = [],
  currentUserId,
  onToggleOfferStatus,
  onUpdateOffer,
  onDeleteOffer,
  onAcceptRequest,
  onRejectRequest,
  onOpenTransaction,
  onNavigatePublish,
  onActivateDemoSession,
}) => {
  const normalizedUserId = currentUserId.trim();
  const myOffers = normalizedUserId
    ? offers.filter((o) => isOfferOwnedByUser(o, normalizedUserId))
    : [];
  const receivedRequests = normalizedUserId
    ? exchangeRequests.filter((req) => req.offerOwnerId === normalizedUserId)
    : [];
  const pendingReceivedRequests = receivedRequests.filter(
    (req) => req.status === 'pending'
  );

  const [togglingOfferId, setTogglingOfferId] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'active' | 'paused' | 'closed' | 'expired'>('active');
  const nowMs = Date.now();
  const offersByHistory = {
    active: myOffers.filter((offer) => offer.status === 'active' && !isOfferExpired(offer, nowMs)),
    paused: myOffers.filter((offer) => offer.status === 'paused' && !isOfferExpired(offer, nowMs)),
    closed: myOffers.filter((offer) => offer.status === 'closed'),
    expired: myOffers.filter((offer) => offer.status !== 'closed' && isOfferExpired(offer, nowMs)),
  };
  const visibleOffers = offersByHistory[historyFilter];

  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);
  const [editAvailableAmount, setEditAvailableAmount] = useState('');
  const [editOptions, setEditOptions] = useState<EditOptionRow[]>([]);
  const [editPaymentMethods, setEditPaymentMethods] = useState('');
  const [editTerms, setEditTerms] = useState('');
  const [actionMessage, setActionMessage] = useState<{
    type: 'success' | 'error';
    text: string;
    txId?: string;
  } | null>(null);

  const handleToggleStatus = async (offerId: string) => {
    if (togglingOfferId) return;
    setTogglingOfferId(offerId);
    setActionMessage(null);
    try {
      await onToggleOfferStatus(offerId);
      setActionMessage({ type: 'success', text: 'Statut de l’annonce mis à jour.' });
    } catch (error) {
      setActionMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'La modification du statut a échoué.',
      });
    } finally {
      setTogglingOfferId(null);
    }
  };

  const openEdit = (offer: Offer) => {
    const updateCheck = canUpdateOffer(offer, transactions, normalizedUserId);
    if (!updateCheck.allowed) {
      setActionMessage({
        type: 'error',
        text: updateCheck.reason || 'Modification impossible sur cette annonce.',
      });
      return;
    }
    setEditingOffer(offer);
    setEditAvailableAmount(String(offer.available.amount));
    setEditOptions(
      offer.wantedOptions.map((opt) => ({
        id: opt.id,
        category: opt.category,
        amount: String(opt.amount),
        network: opt.network || (opt.category === 'USDC' ? 'BEP20' : 'TRC20'),
        fiatUnit: opt.category === 'Fiat' ? opt.unit : 'XOF',
      }))
    );
    setEditPaymentMethods(offer.paymentMethods.join(', '));
    setEditTerms(offer.terms);
  };

  const handleUpdateEditOption = (id: string, patch: Partial<EditOptionRow>) => {
    setEditOptions((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const nextCat = patch.category ?? row.category;
        return {
          ...row,
          ...patch,
          network: nextCat === 'USDC' ? 'BEP20' : patch.network ?? row.network,
        };
      })
    );
  };

  const handleAddEditOption = () => {
    setEditOptions((prev) => [
      ...prev,
      {
        id: `opt-edit-${Date.now()}-${prev.length + 1}`,
        category: 'USDT',
        amount: '15',
        network: 'TRC20',
        fiatUnit: 'XOF',
      },
    ]);
  };

  const handleRemoveEditOption = (id: string) => {
    if (editOptions.length <= 1) return;
    setEditOptions((prev) => prev.filter((r) => r.id !== id));
  };

  const saveEdit = () => {
    if (!editingOffer) return;
    const updateCheck = canUpdateOffer(
      editingOffer,
      transactions,
      normalizedUserId
    );
    if (!updateCheck.allowed) {
      setActionMessage({
        type: 'error',
        text: updateCheck.reason || 'Modification impossible sur cette annonce.',
      });
      setEditingOffer(null);
      return;
    }
    const nextAvailAmt = Number(editAvailableAmount);
    const updatedAvailAmt =
      nextAvailAmt > 0 ? nextAvailAmt : editingOffer.available.amount;
    const methods = editPaymentMethods
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const rebuiltOptions = editOptions
      .map(buildEditedWantedOption)
      .filter((o) => o.amount > 0);

    onUpdateOffer(editingOffer.id, {
      assetLabel: `${formatNumber(updatedAvailAmt)} ${editingOffer.available.displayLabel}`,
      available: {
        ...editingOffer.available,
        amount: updatedAvailAmt,
      },
      wantedOptions:
        rebuiltOptions.length > 0 ? rebuiltOptions : editingOffer.wantedOptions,
      paymentMethods: methods.length > 0 ? methods : editingOffer.paymentMethods,
      terms: editTerms,
    });
    setEditingOffer(null);
  };

  const handleAcceptIncoming = async (requestId: string) => {
    if (!onAcceptRequest) return;
    const res = await onAcceptRequest(requestId);
    if (res.ok) {
      setActionMessage({
        type: 'success',
        text: 'Demande acceptée et transaction officielle enregistrée. L’annonce est suspendue.',
      });
    } else {
      setActionMessage({
        type: 'error',
        text: res.reason || 'Impossible d’accepter cette demande.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Mes offres et annonces</h1>
          <p className="text-sm text-slate-300 mt-1">
            Consultez et gérez vos annonces ainsi que leur historique.
          </p>
        </div>
        <Button
          variant="primary"
          icon={<PlusCircle className="w-4 h-4" />}
          onClick={onNavigatePublish}
        >
          Nouvelle annonce
        </Button>
      </div>

      {actionMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-3 ${
            actionMessage.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
              : 'bg-red-500/15 border-red-400/35 text-red-200'
          }`}
        >
          <span>{actionMessage.text}</span>
          {actionMessage.txId && onOpenTransaction && (
            <Button
              variant="primary"
              size="sm"
              icon={<ArrowRight className="w-3.5 h-3.5" />}
              onClick={() => onOpenTransaction(actionMessage.txId!)}
            >
              Ouvrir la transaction
            </Button>
          )}
        </div>
      )}

      {!normalizedUserId && (
        <EmptyState
          title="Session membre requise pour gérer vos offres"
          description="Connectez-vous à votre espace membre pour consulter vos offres, gérer leur disponibilité et traiter les demandes reçues."
          action={
            onActivateDemoSession ? (
              <Button variant="primary" onClick={onActivateDemoSession}>
                Se connecter
              </Button>
            ) : undefined
          }
        />
      )}

      {/* Demandes reçues */}
      {normalizedUserId && receivedRequests.length > 0 && (
        <Card
          title={`Demandes d’échange reçues (${pendingReceivedRequests.length} en attente)`}
          subtitle="Seul le propriétaire de l’annonce peut accepter ou refuser une demande."
        >
          <div className="space-y-3" data-testid="received-requests-list">
            {receivedRequests.map((req) => {
              const reqMeta = getExchangeRequestStatusMeta(req.status);
              const linkedOffer = myOffers.find((o) => o.id === req.offerId);
              const isOwner = req.offerOwnerId === normalizedUserId;
              const linkedOfferAvailable = Boolean(
                linkedOffer &&
                  linkedOffer.status === 'active' &&
                  !isOfferExpired(linkedOffer)
              );
              const canAccept =
                isOwner &&
                req.status === 'pending' &&
                linkedOfferAvailable;

              return (
                <div
                  key={req.id}
                  data-testid={`received-request-${req.id}`}
                  className="p-3.5 rounded-xl bg-[#060E1F] border border-white/12 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-[#5EEAD4]">
                        {req.offerId.toUpperCase()}
                      </span>
                      <StatusBadge tone={reqMeta.tone} label={reqMeta.label} />
                      <span className="text-slate-400 tabular-nums">{req.createdAt}</span>
                    </div>

                    <div className="text-sm font-semibold text-white">
                      {req.requesterName}{' '}
                      <span className="text-xs font-normal text-slate-300">
                        ({req.requesterCountry}) propose{' '}
                        <strong className="text-[#F2D785]">
                          {req.selectedOptionLabel}
                        </strong>{' '}
                        via {req.proposedPaymentMethod}
                      </span>
                    </div>

                    {req.message && (
                      <p className="text-slate-300 leading-relaxed">« {req.message} »</p>
                    )}

                    {req.decisionReason && (
                      <p className="text-slate-400 italic">{req.decisionReason}</p>
                    )}

                    {req.status === 'pending' && isOwner && !linkedOfferAvailable && (
                      <p className="text-[11px] text-amber-200">
                        Acceptation indisponible : l’annonce associée n’est actuellement pas active ou est expirée.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {req.status === 'pending' && isOwner && (
                      <>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={!canAccept}
                          icon={<Check className="w-3.5 h-3.5" />}
                          onClick={() => handleAcceptIncoming(req.id)}
                        >
                          Accepter
                        </Button>
                        {onRejectRequest && (
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<X className="w-3.5 h-3.5 text-red-300" />}
                            onClick={() => onRejectRequest(req.id)}
                            className="text-red-300 hover:bg-red-500/15 hover:text-red-200"
                          >
                            Refuser
                          </Button>
                        )}
                      </>
                    )}

                    {req.status === 'accepted' &&
                      req.transactionId &&
                      onOpenTransaction && (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<ArrowRight className="w-3.5 h-3.5" />}
                          onClick={() => onOpenTransaction(req.transactionId!)}
                        >
                          Suivre la transaction
                        </Button>
                      )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {normalizedUserId && myOffers.length === 0 ? (
        <EmptyState
          title="Vous n’avez encore aucune annonce"
          description="Vos annonces actives, suspendues, retirées ou expirées apparaîtront ici."
          action={
            <Button variant="primary" onClick={onNavigatePublish}>
              Publier une annonce
            </Button>
          }
        />
      ) : normalizedUserId ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="tablist" aria-label="Historique des annonces">
            {([
              ['active', 'Actives'],
              ['paused', 'Suspendues'],
              ['closed', 'Retirées'],
              ['expired', 'Expirées'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={historyFilter === key}
                onClick={() => setHistoryFilter(key)}
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${historyFilter === key ? 'bg-[#123047] border-[#5EEAD4]/60 text-[#5EEAD4]' : 'bg-[#060E1F] border-white/10 text-slate-300 hover:border-white/25'}`}
              >
                {label} <span className="ml-1 tabular-nums">({offersByHistory[key].length})</span>
              </button>
            ))}
          </div>
          {visibleOffers.length === 0 ? (
            <EmptyState
              title={`Aucune annonce ${historyFilter === 'active' ? 'active' : historyFilter === 'paused' ? 'suspendue' : historyFilter === 'closed' ? 'retirée' : 'expirée'}`}
              description="Les annonces correspondant à cette catégorie apparaîtront ici."
              action={historyFilter === 'active' ? (
                <Button variant="primary" onClick={onNavigatePublish}>Publier une annonce</Button>
              ) : undefined}
            />
          ) : (
          <div className="space-y-4">
          {visibleOffers.map((offer) => {
            const isExpired = isOfferExpired(offer, nowMs);
            const statusMeta = isExpired
              ? { label: 'Expirée', tone: 'neutral' as const }
              : offer.status === 'closed'
                ? { label: 'Retirée', tone: 'neutral' as const }
                : getOfferStatusMeta(offer.status);
            const offerRequests = receivedRequests.filter(
              (r) => r.offerId === offer.id
            );
            const pendingCount = offerRequests.filter(
              (r) => r.status === 'pending'
            ).length;
            const updateCheck = canUpdateOffer(
              offer,
              transactions,
              normalizedUserId
            );
            const reactivateCheck = canReactivateOffer(
              offer,
              transactions,
              normalizedUserId
            );
            const deleteCheck = canDeleteOffer(
              offer,
              transactions,
              normalizedUserId
            );
            const hasCancelledTx = transactions.some(
              (tx) => tx.offerId === offer.id && tx.status === 'cancelled'
            );

            return (
              <Card key={offer.id}>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                      <span className="font-medium text-[#5EEAD4]">
                        {getTransactionModeLabel(offer.transactionMode)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{offer.country}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-400">
                        Réf. {offer.id.toUpperCase()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-slate-400">{formatOfferCreatedAt(offer.createdAt)}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-display text-lg font-bold text-white">
                        {formatNumber(offer.available.amount)} {offer.available.displayLabel}
                      </h2>
                      <StatusBadge tone={statusMeta.tone} label={statusMeta.label} />
                      <span className="text-xs font-semibold text-[#F2D785]">
                        {offer.wantedOptions.length} possibilité
                        {offer.wantedOptions.length > 1 ? 's' : ''}
                      </span>
                    </div>

                    <div className="text-sm text-slate-200 tabular-nums space-y-1">
                      <div>
                        DISPONIBLE :{' '}
                        <strong className="text-[#2DD4BF]">
                          {formatNumber(offer.available.amount)} {offer.available.displayLabel}
                        </strong>
                      </div>
                      <div>
                        RECHERCHÉ :{' '}
                        <strong className="text-[#F2D785]">
                          {formatWantedOptionsSummary(offer.wantedOptions)}
                        </strong>
                      </div>
                    </div>

                    <div className="text-xs text-slate-300">
                      {offer.paymentMethods.length > 0 && (
                        <span>Moyens de transfert : {offer.paymentMethods.join(' · ')} · </span>
                      )}
                      Demandes en attente :{' '}
                      <strong className="text-white">{pendingCount}</strong>
                      {offerRequests.length > 0 && (
                        <span className="text-slate-400">
                          {' '}
                          ({offerRequests.length} au total)
                        </span>
                      )}
                    </div>

                    {offer.status !== 'active' && !reactivateCheck.allowed && (
                      <div className="inline-flex items-center gap-1.5 text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/25 px-2.5 py-1 rounded-lg">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>{reactivateCheck.reason}</span>
                      </div>
                    )}

                    {offer.status === 'paused' &&
                      reactivateCheck.allowed &&
                      hasCancelledTx && (
                        <div className="text-[11px] text-[#5EEAD4]">
                          La transaction précédente a été annulée : vous pouvez réactiver cette annonce si elle est toujours valide.
                        </div>
                      )}

                    <p className="text-xs text-slate-400 max-w-2xl">{offer.terms}</p>
                    {offer.status === 'paused' && !reactivateCheck.allowed && (
                      <p className="text-[11px] text-amber-200" role="status">
                        {reactivateCheck.reason || 'Réactivation temporairement indisponible.'}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!isExpired && offer.status !== 'closed' && <Button
                      variant="secondary"
                      size="sm"
                      disabled={!updateCheck.allowed}
                      title={!updateCheck.allowed ? updateCheck.reason : undefined}
                      icon={<Edit3 className="w-3.5 h-3.5" />}
                      onClick={() => openEdit(offer)}
                    >
                      Modifier
                    </Button>}
                    {!isExpired && offer.status !== 'closed' && <Button
                      variant="secondary"
                      size="sm"
                      disabled={
                        (offer.status !== 'active' && !reactivateCheck.allowed) ||
                        togglingOfferId !== null
                      }
                      icon={
                        togglingOfferId === offer.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : offer.status === 'active' ? (
                          <PauseCircle className="w-3.5 h-3.5" />
                        ) : (
                          <PlayCircle className="w-3.5 h-3.5" />
                        )
                      }
                      onClick={() => handleToggleStatus(offer.id)}
                    >
                      {togglingOfferId === offer.id
                        ? 'Traitement…'
                        : offer.status === 'active' ? 'Suspendre' : 'Réactiver'}
                    </Button>}
                    {offer.status !== 'closed' && <Button
                      variant="ghost"
                      size="sm"
                      disabled={!deleteCheck.allowed}
                      icon={<Trash2 className="w-3.5 h-3.5 text-red-400" />}
                      onClick={() => onDeleteOffer(offer.id)}
                      className="text-red-300 hover:bg-red-500/15 hover:text-red-200"
                    >
                      Retirer
                    </Button>}
                  </div>
                </div>
              </Card>
            );
          })}
          </div>
          )}
        </div>
      ) : null}

      <Modal
        open={Boolean(editingOffer)}
        onClose={() => setEditingOffer(null)}
        title="Modifier mon annonce"
        subtitle={
          editingOffer
            ? `${formatNumber(editingOffer.available.amount)} ${editingOffer.available.displayLabel}`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditingOffer(null)}>
              Annuler
            </Button>
            <Button variant="primary" onClick={saveEdit}>
              Enregistrer les modifications
            </Button>
          </>
        }
      >
        {editingOffer && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Quantité disponible ({editingOffer.available.displayLabel})
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={editAvailableAmount}
                onChange={(e) => setEditAvailableAmount(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl tabular-nums"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300">
                  Possibilités recherchées en échange ({editOptions.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddEditOption}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#5EEAD4] hover:text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter</span>
                </button>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {editOptions.map((row, idx) => (
                  <div
                    key={row.id}
                    className="p-2.5 rounded-xl bg-[#060E1F] border border-white/12 grid grid-cols-12 gap-2 items-center"
                  >
                    <select
                      aria-label={`Actif option ${idx + 1}`}
                      value={row.category}
                      onChange={(e) =>
                        handleUpdateEditOption(row.id, {
                          category: e.target.value as ExchangeAssetCategory,
                        })
                      }
                      className="col-span-4 h-9 px-2 text-xs bg-[#08152B] text-white border border-white/15 rounded-lg"
                    >
                      <option value="Reactor">Reactor</option>
                      <option value="MLC">MLC</option>
                      <option value="USDT">USDT</option>
                      <option value="USDC">USDC</option>
                      <option value="Fiat">Fiat</option>
                    </select>

                    <input
                      aria-label={`Quantité option ${idx + 1}`}
                      type="number"
                      min="0"
                      step="any"
                      value={row.amount}
                      onChange={(e) =>
                        handleUpdateEditOption(row.id, { amount: e.target.value })
                      }
                      className="col-span-4 h-9 px-2 text-xs bg-[#08152B] text-white border border-white/15 rounded-lg tabular-nums"
                    />

                    {row.category === 'USDT' ? (
                      <select
                        aria-label={`Réseau option ${idx + 1}`}
                        value={row.network}
                        onChange={(e) =>
                          handleUpdateEditOption(row.id, {
                            network: e.target.value as CryptoNetwork,
                          })
                        }
                        className="col-span-3 h-9 px-1.5 text-xs bg-[#08152B] text-white border border-white/15 rounded-lg"
                      >
                        <option value="TRC20">TRC20</option>
                        <option value="BEP20">BEP20</option>
                      </select>
                    ) : row.category === 'USDC' ? (
                      <div className="col-span-3 text-[11px] text-[#F2D785] text-center font-medium">
                        BEP20
                      </div>
                    ) : row.category === 'Fiat' ? (
                      <select
                        aria-label={`Devise option ${idx + 1}`}
                        value={row.fiatUnit}
                        onChange={(e) =>
                          handleUpdateEditOption(row.id, { fiatUnit: e.target.value })
                        }
                        className="col-span-3 h-9 px-1.5 text-xs bg-[#08152B] text-white border border-white/15 rounded-lg"
                      >
                        {['XOF', 'XAF', 'EUR', 'USD', 'MAD', 'CAD'].map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="col-span-3 text-[11px] text-[#F2D785] text-center font-medium">
                        {row.category === 'Reactor' ? 'RCT' : 'MLC'}
                      </div>
                    )}

                    <div className="col-span-1 flex justify-end">
                      {editOptions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveEditOption(row.id)}
                          aria-label={`Supprimer option ${idx + 1}`}
                          className="p-1 text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Moyens de transfert envisagés (séparés par une virgule)
              </label>
              <input
                type="text"
                value={editPaymentMethods}
                onChange={(e) => setEditPaymentMethods(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Informations complémentaires
              </label>
              <textarea
                rows={3}
                value={editTerms}
                onChange={(e) => setEditTerms(e.target.value)}
                className="w-full p-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl"
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
