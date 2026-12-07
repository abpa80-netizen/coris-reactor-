import React, { useState } from 'react';
import { PauseCircle, PlayCircle, Trash2, Edit3, PlusCircle } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { formatNumber } from '../data/demoData';
import { getOfferStatusMeta, getTransactionModeLabel } from '../utils/statusHelpers';
import type { Offer } from '../types/coris';

interface MyOffersPageProps {
  offers: Offer[];
  currentUserId: string;
  onToggleOfferStatus: (offerId: string) => void;
  onUpdateOffer: (offerId: string, patch: Partial<Offer>) => void;
  onDeleteOffer: (offerId: string) => void;
  onNavigatePublish: () => void;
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
  const [editPrice, setEditPrice] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editTerms, setEditTerms] = useState('');

  const openEdit = (offer: Offer) => {
    setEditingOffer(offer);
    setEditPrice(String(offer.unitPrice));
    setEditAmount(String(offer.amount));
    setEditTerms(offer.terms);
  };

  const saveEdit = () => {
    if (!editingOffer) return;
    onUpdateOffer(editingOffer.id, {
      unitPrice: Number(editPrice) || editingOffer.unitPrice,
      amount: Number(editAmount) || editingOffer.amount,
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
            Gérez vos annonces publiées, suspendez ou ajustez vos conditions et consultez les demandes reçues.
          </p>
        </div>
        <Button
          variant="primary"
          icon={<PlusCircle className="w-4 h-4" />}
          onClick={onNavigatePublish}
        >
          Nouvelle offre
        </Button>
      </div>

      {myOffers.length === 0 ? (
        <EmptyState
          title="Vous n’avez aucune offre publiée"
          description="Publiez votre première proposition d’échange Reactor, MLC ou devise externe sur le marché P2P."
          action={
            <Button variant="primary" onClick={onNavigatePublish}>
              Publier une offre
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
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                      <span className="font-medium text-[#5EEAD4]">
                        {offer.side === 'sell' ? 'Vente' : 'Achat'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{offer.country}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#F2D785]">
                        {getTransactionModeLabel(offer.transactionMode)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-slate-400">{offer.createdAt}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-display text-lg font-bold text-white">
                        {offer.assetLabel}
                      </h2>
                      <StatusBadge tone={statusMeta.tone} label={statusMeta.label} />
                    </div>

                    <div className="text-sm text-slate-200 tabular-nums">
                      Volume : <strong className="text-white">{formatNumber(offer.amount)}</strong>{' '}
                      · Tarif :{' '}
                      <strong className="text-[#2DD4BF]">
                        {formatNumber(offer.unitPrice)} {offer.settlementCurrency}
                      </strong>{' '}
                      · Demandes reçues :{' '}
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
                      Supprimer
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
        title="Modifier l’offre"
        subtitle={editingOffer?.assetLabel}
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
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Quantité disponible
              </label>
              <input
                type="number"
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Tarif unitaire ({editingOffer?.settlementCurrency})
              </label>
              <input
                type="number"
                step="0.01"
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Conditions de l’offre
            </label>
            <textarea
              rows={3}
              value={editTerms}
              onChange={(e) => setEditTerms(e.target.value)}
              className="w-full p-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
