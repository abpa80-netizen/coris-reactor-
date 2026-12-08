import React, { useState } from 'react';
import {
  PauseCircle,
  PlayCircle,
  Trash2,
  Edit3,
  PlusCircle,
  Plus,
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
import { getOfferStatusMeta, getTransactionModeLabel } from '../utils/statusHelpers';
import type {
  CryptoNetwork,
  ExchangeAssetCategory,
  Offer,
  WantedOption,
} from '../types/coris';

interface MyOffersPageProps {
  offers: Offer[];
  currentUserId: string;
  onToggleOfferStatus: (offerId: string) => void;
  onUpdateOffer: (offerId: string, patch: Partial<Offer>) => void;
  onDeleteOffer: (offerId: string) => void;
  onNavigatePublish: () => void;
}

interface EditOptionRow {
  id: string;
  category: ExchangeAssetCategory;
  amount: string;
  network: CryptoNetwork;
  fiatUnit: string;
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
  currentUserId,
  onToggleOfferStatus,
  onUpdateOffer,
  onDeleteOffer,
  onNavigatePublish,
}) => {
  const myOffers = offers.filter((o) => o.authorId === currentUserId);
  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);
  const [editAvailableAmount, setEditAvailableAmount] = useState('');
  const [editOptions, setEditOptions] = useState<EditOptionRow[]>([]);
  const [editPaymentMethods, setEditPaymentMethods] = useState('');
  const [editTerms, setEditTerms] = useState('');

  const openEdit = (offer: Offer) => {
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Mes offres</h1>
          <p className="text-sm text-slate-300 mt-1">
            Modifiez vos quantités ou possibilités d’échange, suspendez ou retirez vos annonces publiées.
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

      {myOffers.length === 0 ? (
        <EmptyState
          title="Vous n’avez aucune annonce publiée"
          description="Publiez ce que vous avez disponible et les possibilités que vous recherchez en échange sur le marché P2P."
          action={
            <Button variant="primary" onClick={onNavigatePublish}>
              Publier une annonce
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {myOffers.map((offer) => {
            const statusMeta = getOfferStatusMeta(offer.status);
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
                      <span className="tabular-nums text-slate-400">{offer.createdAt}</span>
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
                      Moyen de transfert : {offer.paymentMethods.join(' · ')}
                      {' · '}
                      Demandes reçues :{' '}
                      <strong className="text-white">{offer.requestsCount}</strong>
                    </div>

                    <p className="text-xs text-slate-400 max-w-2xl">{offer.terms}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Edit3 className="w-3.5 h-3.5" />}
                      onClick={() => openEdit(offer)}
                    >
                      Modifier
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={
                        offer.status === 'active' ? (
                          <PauseCircle className="w-3.5 h-3.5" />
                        ) : (
                          <PlayCircle className="w-3.5 h-3.5" />
                        )
                      }
                      onClick={() => onToggleOfferStatus(offer.id)}
                    >
                      {offer.status === 'active' ? 'Suspendre' : 'Réactiver'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 className="w-3.5 h-3.5 text-red-400" />}
                      onClick={() => onDeleteOffer(offer.id)}
                      className="text-red-300 hover:bg-red-500/15 hover:text-red-200"
                    >
                      Retirer
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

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
