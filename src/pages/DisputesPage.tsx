import React, { useState } from 'react';
import { PlusCircle, FileText, CheckCircle2 } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { Modal } from '../components/ui/Modal';
import { getDisputeStatusMeta } from '../utils/statusHelpers';
import type { Dispute, Transaction } from '../types/coris';

interface DisputesPageProps {
  disputes: Dispute[];
  transactions: Transaction[];
  preselectedTxRef?: string | null;
  onClearPreselectedTxRef?: () => void;
  onCreateDispute: (newDispute: Dispute) => void;
}

export const DisputesPage: React.FC<DisputesPageProps> = ({
  disputes,
  transactions,
  preselectedTxRef,
  onClearPreselectedTxRef,
  onCreateDispute,
}) => {
  const [modalOpen, setModalOpen] = useState(Boolean(preselectedTxRef));
  const [txRef, setTxRef] = useState(
    preselectedTxRef || transactions[0]?.reference || ''
  );
  const [reason, setReason] = useState('Preuve de transfert non reçue ou contestée');
  const [description, setDescription] = useState('');
  const [evidenceInput, setEvidenceInput] = useState('');

  const handleOpen = () => {
    setTxRef(preselectedTxRef || transactions[0]?.reference || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!txRef || !reason.trim() || !description.trim()) return;

    const evidenceItems = evidenceInput
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const created: Dispute = {
      id: `dsp-${Date.now()}`,
      reference: `LIT-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      transactionReference: txRef,
      openedBy: 'Amadou Kouyaté',
      reason: reason.trim(),
      description: description.trim(),
      evidenceItems:
        evidenceItems.length > 0
          ? evidenceItems
          : ['Déclaration initiale soumise par le membre'],
      status: 'open',
      openedAt: 'À l’instant (session démo)',
      updatedAt: 'À l’instant',
      isDemo: true,
    };

    onCreateDispute(created);
    setDescription('');
    setEvidenceInput('');
    setModalOpen(false);
    onClearPreselectedTxRef?.();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Litiges et assistance
          </h1>
          <p className="text-sm text-slate-300 mt-1">
            Ouvrez un dossier de médiation, joignez des éléments justificatifs déclaratifs et consultez les décisions.
          </p>
        </div>
        <Button
          variant="primary"
          icon={<PlusCircle className="w-4 h-4" />}
          onClick={handleOpen}
        >
          Ouvrir un litige
        </Button>
      </div>

      <div className="space-y-4">
        {disputes.map((dispute) => {
          const meta = getDisputeStatusMeta(dispute.status);
          return (
            <Card
              key={dispute.id}
              title={`${dispute.reference} — Transaction ${dispute.transactionReference}`}
              subtitle={`Ouvert par ${dispute.openedBy} · Le ${dispute.openedAt} · Mis à jour : ${dispute.updatedAt}`}
              action={<StatusBadge tone={meta.tone} label={meta.label} />}
            >
              <div className="space-y-4 text-sm">
                <div>
                  <div className="text-xs font-medium text-slate-400">Motif du litige</div>
                  <div className="font-semibold text-white mt-0.5">{dispute.reason}</div>
                </div>

                <p className="text-slate-300 leading-relaxed text-xs sm:text-sm">
                  {dispute.description}
                </p>

                <div>
                  <div className="text-xs font-medium text-slate-400 mb-2">
                    Éléments justificatifs joints (déclaratifs)
                  </div>
                  <ul className="space-y-1.5">
                    {dispute.evidenceItems.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-center gap-2 text-xs text-slate-200 bg-[#060E1F] border border-white/10 rounded-xl px-3 py-2"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#E6C776] shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {dispute.decisionSummary && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200 space-y-1">
                    <div className="font-semibold text-white flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                      <span>Décision de médiation</span>
                    </div>
                    <p className="leading-relaxed text-emerald-100">
                      {dispute.decisionSummary}
                    </p>
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          onClearPreselectedTxRef?.();
        }}
        title="Ouvrir un dossier de litige"
        subtitle="Médiation documentaire entre membres CORIS REACTOR"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setModalOpen(false);
                onClearPreselectedTxRef?.();
              }}
            >
              Annuler
            </Button>
            <Button type="submit" form="dispute-form" variant="danger">
              Soumettre le litige (session démo)
            </Button>
          </>
        }
      >
        <form id="dispute-form" onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Transaction concernée
            </label>
            <select
              value={txRef}
              onChange={(e) => setTxRef(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl font-mono"
            >
              {transactions.map((tx) => (
                <option key={tx.id} value={tx.reference}>
                  {tx.reference} — {tx.assetLabel}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Motif principal
            </label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Exposé factuel de la situation
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Décrivez précisément les faits, montants convenus et échanges effectués..."
              className="w-full p-3 text-sm bg-[#060E1F] text-white placeholder:text-slate-500 border border-white/15 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Pièces ou références justificatives (une par ligne)
            </label>
            <textarea
              rows={2}
              value={evidenceInput}
              onChange={(e) => setEvidenceInput(e.target.value)}
              placeholder="Ex. Référence Wave WV-9948102&#10;Capture écran confirmation envoi"
              className="w-full p-3 text-sm bg-[#060E1F] text-white placeholder:text-slate-500 border border-white/15 rounded-xl"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
