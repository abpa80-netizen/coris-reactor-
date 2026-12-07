import React, { useState } from 'react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { CorisLogo } from '../components/brand/CorisLogo';
import { formatNumber } from '../data/demoData';
import {
  getDisputeStatusMeta,
  getOfferStatusMeta,
  getTransactionModeLabel,
  getTransactionStatusMeta,
  getVerificationMeta,
} from '../utils/statusHelpers';
import type {
  AuditLogEntry,
  Dispute,
  Intermediary,
  Offer,
  PlatformSettings,
  Transaction,
  UserProfile,
} from '../types/coris';

interface AdminPageProps {
  members: UserProfile[];
  offers: Offer[];
  transactions: Transaction[];
  intermediaries: Intermediary[];
  disputes: Dispute[];
  auditLogs: AuditLogEntry[];
  settings: PlatformSettings;
  onVerifyMember: (memberId: string) => void;
  onToggleCustodyAuth: (intermediaryId: string) => void;
  onUpdateSettings: (patch: Partial<PlatformSettings>) => void;
}

type AdminTab =
  | 'members'
  | 'offers'
  | 'transactions'
  | 'intermediaries'
  | 'kyc'
  | 'disputes'
  | 'audit'
  | 'settings'
  | 'brand';

export const AdminPage: React.FC<AdminPageProps> = ({
  members,
  offers,
  transactions,
  intermediaries,
  disputes,
  auditLogs,
  settings,
  onVerifyMember,
  onToggleCustodyAuth,
  onUpdateSettings,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('members');

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'members', label: 'Membres' },
    { id: 'offers', label: 'Offres' },
    { id: 'transactions', label: 'Transactions' },
    { id: 'intermediaries', label: 'Intermédiaires' },
    { id: 'kyc', label: 'Vérification KYC' },
    { id: 'disputes', label: 'Litiges' },
    { id: 'audit', label: 'Journal d’audit' },
    { id: 'settings', label: 'Paramètres' },
    { id: 'brand', label: 'Charte & Logo' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Administration</h1>
        <p className="text-sm text-slate-300 mt-1">
          Gouvernance de la plateforme CORIS REACTOR. Les contrôles d’accès serveur et RLS seront connectés lors de l’intégration Supabase.
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex items-center gap-1.5 p-1.5 bg-[#0B1830] rounded-xl border border-white/10 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#2DD4BF] text-[#061022] font-semibold'
                : 'text-slate-300 hover:text-white hover:bg-white/6'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'members' && (
        <Card title="Gestion des membres" noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-[#060E1F]/60 text-xs font-medium text-slate-400">
                  <th className="py-3 px-4">Membre</th>
                  <th className="py-3 px-4">Pays</th>
                  <th className="py-3 px-4">Rôle</th>
                  <th className="py-3 px-4">Vérification</th>
                  <th className="py-3 px-4 text-right">Échanges</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {members.map((m) => {
                  const meta = getVerificationMeta(m.verificationStatus);
                  return (
                    <tr key={m.id}>
                      <td className="py-3 px-4">
                        <div className="font-medium text-white">{m.fullName}</div>
                        <div className="text-xs text-slate-400 font-mono">{m.handle}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300">{m.country}</td>
                      <td className="py-3 px-4 text-xs font-medium text-[#E6C776]">
                        {m.role === 'admin'
                          ? 'Administrateur'
                          : m.role === 'intermediary'
                          ? 'Intermédiaire'
                          : 'Membre'}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge tone={meta.tone} label={meta.label} />
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium text-white">
                        {m.completedExchanges}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activeTab === 'offers' && (
        <Card title="Supervision des offres P2P" noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-[#060E1F]/60 text-xs font-medium text-slate-400">
                  <th className="py-3 px-4">Auteur</th>
                  <th className="py-3 px-4">Actif & Sens</th>
                  <th className="py-3 px-4 text-right">Volume</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {offers.map((offer) => {
                  const meta = getOfferStatusMeta(offer.status);
                  return (
                    <tr key={offer.id}>
                      <td className="py-3 px-4">
                        <div className="font-medium text-white">{offer.authorName}</div>
                        <div className="text-xs text-slate-400">{offer.country}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className="font-semibold text-white">
                          {offer.side === 'sell' ? 'Vente' : 'Achat'} · {offer.assetLabel}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-xs text-slate-200">
                        {formatNumber(offer.amount)} ({formatNumber(offer.unitPrice)}{' '}
                        {offer.settlementCurrency})
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300">
                        {getTransactionModeLabel(offer.transactionMode)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge tone={meta.tone} label={meta.label} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activeTab === 'transactions' && (
        <Card title="Suivi administratif des transactions" noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-[#060E1F]/60 text-xs font-medium text-slate-400">
                  <th className="py-3 px-4">Référence</th>
                  <th className="py-3 px-4">Parties</th>
                  <th className="py-3 px-4 text-right">Montant</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {transactions.map((tx) => {
                  const meta = getTransactionStatusMeta(tx.status);
                  return (
                    <tr key={tx.id}>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#5EEAD4]">
                        {tx.reference}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-200">
                        {tx.buyerName} ↔ {tx.sellerName}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-xs text-slate-200">
                        {tx.assetLabel} ({formatNumber(tx.counterValue)} {tx.counterCurrency})
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-300">
                        {getTransactionModeLabel(tx.mode)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge tone={meta.tone} label={meta.label} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activeTab === 'intermediaries' && (
        <Card
          title="Gestion des intermédiaires et habilitations légales"
          subtitle="Seuls les intermédiaires disposant d’une autorisation légale vérifiée peuvent être habilités à la garde de fonds."
          noPadding
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-[#060E1F]/60 text-xs font-medium text-slate-400">
                  <th className="py-3 px-4">Intermédiaire</th>
                  <th className="py-3 px-4">Pays</th>
                  <th className="py-3 px-4">Habilitation légale</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {intermediaries.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 px-4">
                      <div className="font-medium text-white">{item.fullName}</div>
                      <div className="text-xs text-slate-400">{item.organization}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-300">
                      {item.coveredCountries.join(', ')}
                    </td>
                    <td className="py-3 px-4">
                      {item.legalCustodyAuthorized ? (
                        <StatusBadge tone="gold" label="Habilité légalement (vérifié)" />
                      ) : (
                        <StatusBadge tone="warning" label="Coordination uniquement" />
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onToggleCustodyAuth(item.id)}
                      >
                        {item.legalCustodyAuthorized
                          ? 'Retirer habilitation'
                          : 'Marquer habilité'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {activeTab === 'kyc' && (
        <Card title="Vérification des profils KYC">
          <div className="space-y-3">
            {members.map((m) => {
              const meta = getVerificationMeta(m.verificationStatus);
              return (
                <div
                  key={m.id}
                  className="p-4 rounded-xl bg-[#060E1F]/60 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-sm text-white">{m.fullName}</div>
                    <div className="text-xs text-slate-400">
                      {m.country} · {m.kycLevel}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge tone={meta.tone} label={meta.label} />
                    {m.verificationStatus !== 'verified' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onVerifyMember(m.id)}
                      >
                        Valider le profil (démo)
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {activeTab === 'disputes' && (
        <Card title="Gestion des litiges">
          <div className="space-y-3">
            {disputes.map((d) => {
              const meta = getDisputeStatusMeta(d.status);
              return (
                <div
                  key={d.id}
                  className="p-4 rounded-xl bg-[#060E1F]/60 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-mono text-xs font-semibold text-[#5EEAD4]">
                      {d.reference} · Transaction {d.transactionReference}
                    </div>
                    <div className="text-sm font-medium text-white mt-1">{d.reason}</div>
                  </div>
                  <StatusBadge tone={meta.tone} label={meta.label} />
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {activeTab === 'audit' && (
        <Card title="Journal des actions administratives" noPadding>
          <div className="divide-y divide-white/10">
            {auditLogs.map((log) => (
              <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs text-slate-400">
                    <span className="font-semibold text-[#5EEAD4]">{log.category}</span> ·{' '}
                    <span>{log.actor}</span>
                  </div>
                  <div className="text-sm font-semibold text-white">
                    {log.action} — <span className="font-normal text-slate-300">{log.target}</span>
                  </div>
                  <p className="text-xs text-slate-400">{log.detail}</p>
                </div>
                <span className="text-xs text-slate-400 tabular-nums shrink-0">
                  {log.timestamp}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {activeTab === 'settings' && (
        <Card title="Paramètres de la plateforme">
          <div className="space-y-4 text-sm max-w-2xl">
            <label className="flex items-start justify-between gap-4 p-4 rounded-xl bg-[#060E1F]/60 border border-white/10 cursor-pointer">
              <div>
                <div className="font-semibold text-white">
                  Consentement vendeur explicite requis pour le séquestre facultatif
                </div>
                <div className="text-xs text-slate-300 mt-0.5">
                  Règle métier obligatoire : le séquestre ne peut jamais être activé sans l’accord explicite du vendeur.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.escrowRequiresExplicitSellerConsent}
                onChange={(e) =>
                  onUpdateSettings({ escrowRequiresExplicitSellerConsent: e.target.checked })
                }
                className="mt-1 accent-[#2DD4BF]"
              />
            </label>

            <div className="p-4 rounded-xl bg-[#060E1F]/60 border border-white/10 space-y-1.5">
              <div className="font-semibold text-white">
                Réseaux cryptomonnaies pris en charge (déclaratif uniquement)
              </div>
              <div className="text-xs text-slate-300">
                {settings.supportedCryptoNetworks.join(' · ')} — Aucune connexion blockchain ni vérification automatique on-chain.
              </div>
            </div>
          </div>
        </Card>
      )}

      {activeTab === 'brand' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card title="Variantes du logo CORIS REACTOR">
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[#060E1F] border border-[#D4AF37]/30 space-y-2">
                <div className="text-xs text-slate-400">Version horizontale complète</div>
                <CorisLogo variant="horizontal" size="lg" showTagline />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#060E1F] border border-white/15 space-y-2">
                  <div className="text-xs text-slate-400">Version compacte</div>
                  <CorisLogo variant="compact" size="md" />
                </div>
                <div className="p-4 rounded-xl bg-[#060E1F] border border-white/15 space-y-2">
                  <div className="text-xs text-slate-400">Icône / Favicon</div>
                  <CorisLogo variant="icon" size="lg" />
                </div>
              </div>
            </div>
          </Card>

          <Card title="Palette officielle & typographie">
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-[#060E1F] border border-white/15">
                  <div className="h-10 rounded bg-[#060E1F] border border-white/20 mb-2" />
                  <div className="font-semibold text-white">Bleu nuit profond</div>
                  <div className="font-mono text-slate-400">#060E1F</div>
                </div>
                <div className="p-3 rounded-xl bg-[#060E1F] border border-white/15">
                  <div className="h-10 rounded bg-[#122B56] mb-2" />
                  <div className="font-semibold text-white">Bleu royal</div>
                  <div className="font-mono text-slate-400">#122B56</div>
                </div>
                <div className="p-3 rounded-xl bg-[#060E1F] border border-white/15">
                  <div className="h-10 rounded bg-[#2DD4BF] mb-2" />
                  <div className="font-semibold text-white">Turquoise lumineux</div>
                  <div className="font-mono text-slate-400">#2DD4BF</div>
                </div>
                <div className="p-3 rounded-xl bg-[#060E1F] border border-white/15">
                  <div className="h-10 rounded bg-[#D4AF37] mb-2" />
                  <div className="font-semibold text-white">Or élégant</div>
                  <div className="font-mono text-slate-400">#D4AF37</div>
                </div>
                <div className="p-3 rounded-xl bg-[#060E1F] border border-white/15">
                  <div className="h-10 rounded bg-white mb-2" />
                  <div className="font-semibold text-white">Blanc pur</div>
                  <div className="font-mono text-slate-400">#FFFFFF</div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
