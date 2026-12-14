import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  MapPin,
  CheckCircle2,
  PauseCircle,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { StatusBadge } from '../components/ui/StatusBadge';
import { SUPPORTED_COUNTRIES } from '../data/demoData';
import { evaluateIntermediaryForEscrow } from '../utils/transactionRules';
import type { Intermediary } from '../types/coris';

interface IntermediariesPageProps {
  intermediaries: Intermediary[];
  loading?: boolean;
  error?: string;
}

export const IntermediariesPage: React.FC<IntermediariesPageProps> = ({
  intermediaries,
  loading = false,
  error = '',
}) => {
  const [countryFilter, setCountryFilter] = useState('Tous les pays');
  const [custodyOnly, setCustodyOnly] = useState(false);

  const filtered = useMemo(() => {
    return intermediaries.filter((item) => {
      if (
        countryFilter !== 'Tous les pays' &&
        item.country !== countryFilter &&
        !item.coveredCountries.includes(countryFilter)
      ) {
        return false;
      }
      if (
        custodyOnly &&
        !evaluateIntermediaryForEscrow(item, item.country).eligible
      ) {
        return false;
      }
      return true;
    });
  }, [intermediaries, countryFilter, custodyOnly]);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-bold text-white">
          Représentants nationaux REACTOR
        </h1>
        <p className="text-sm text-slate-300 leading-relaxed">
          Retrouvez les représentants nationaux désignés par le projet REACTOR pour faciliter l’information et la coordination des échanges au sein de la communauté P2P. Consultez leur pays, leur statut et leur périmètre d’intervention avant tout accord.
        </p>
      </div>

      <Card>
        <div className="space-y-3 text-xs sm:text-sm leading-relaxed">
          <div className="flex items-center gap-2 text-[#F2D785] font-semibold">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Règles de la communauté P2P REACTOR</span>
          </div>
          <ol className="list-decimal pl-5 space-y-2 text-slate-200">
            <li>Pour les opérations encadrées par la communauté, référez-vous exclusivement aux représentants nationaux désignés par le projet REACTOR. Vérifiez leur identité et leur statut dans cet annuaire avant tout engagement.</li>
            <li>Les administrateurs de la communauté ne sont pas responsables des opérations réalisées avec des personnes qui ne sont pas reconnues par le projet.</li>
            <li>Vérifiez soigneusement l’adresse du portefeuille ou le numéro du bénéficiaire avant de confirmer un transfert.</li>
            <li>Chaque participant doit conserver les preuves de paiement et les échanges relatifs à la transaction.</li>
            <li>Tout faux justificatif de paiement est strictement interdit.</li>
            <li>Lorsque le mécanisme de séquestre est convenu, les fonds sont confiés directement à l’intermédiaire choisi, selon les modalités acceptées par les participants. Leur libération intervient conformément à leur accord. CORIS REACTOR ne reçoit, ne conserve ni ne transfère les fonds.</li>
            <li>Pour un échange REACTOR contre monnaie fiduciaire, le vendeur, l’acheteur et le représentant chargé de l’opération doivent être établis dans le même pays.</li>
            <li>Le montant maximal prévu par le règlement communautaire est de 1 000 USD par transaction.</li>
            <li>Pour toute transaction supérieure à 100 USD, le vendeur et l’acheteur doivent convenir au préalable des conditions de l’opération avant de solliciter le représentant.</li>
            <li>REACTOR est un projet de start-up en phase de capital-risque. Les participants doivent évaluer les risques et restent responsables de leurs décisions et transactions.</li>
          </ol>
          <p className="border-t border-white/10 pt-3 text-slate-400">
            La désignation d’un représentant par le projet REACTOR atteste de son rôle au sein de la communauté ; elle ne remplace pas les autorisations éventuellement exigées par la législation locale. Les participants doivent vérifier le cadre applicable dans leur pays et formaliser clairement leurs accords.
          </p>
        </div>
      </Card>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filtrer par pays couvert"
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="h-11 sm:h-10 px-3 text-sm bg-[#0B1830] text-white border border-white/15 rounded-xl"
          >
            {SUPPORTED_COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-white bg-[#0B1830] border border-white/15 rounded-xl px-3.5 h-11 sm:h-10 cursor-pointer">
            <input
              type="checkbox"
              checked={custodyOnly}
              onChange={(e) => setCustodyOnly(e.target.checked)}
              className="accent-[#2DD4BF]"
            />
            <span>Habilitation légale officielle vérifiée uniquement</span>
          </label>
        </div>

        <span className="text-xs text-[#5EEAD4] tabular-nums">
          {filtered.length} profil(s) affiché(s)
        </span>
      </div>

      {error && <Card><p role="alert" className="text-xs text-rose-300 text-center py-3">{error}</p></Card>}
      {loading ? (
        <Card><p className="text-xs text-slate-300 text-center py-4">Chargement des modérateurs…</p></Card>
      ) : filtered.length === 0 ? (
        <Card>
          <p className="text-xs text-slate-300 text-center py-4">
            Aucun profil de coordination n’est actuellement publié. Les profils suspendus ne sont pas affichés. Le service de séquestre reste indisponible tant qu’un prestataire disposant des autorisations légales requises n’a pas été vérifié.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const eligibility = evaluateIntermediaryForEscrow(
              item,
              item.country
            );
            const isLegallyAuthorized =
              eligibility.declaredAuthorized && eligibility.sourceVerified;

            return (
              <Card key={item.id}>
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-bold text-white">
                        {item.fullName}
                      </h2>
                      <div className="text-xs text-slate-300 mt-0.5 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#2DD4BF]" />
                        <span>
                          {[item.city, item.country].filter(Boolean).join(', ')}
                        </span>
                        {item.organization && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.organization}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {item.active ? (
                      <StatusBadge tone="success" label="Actif" />
                    ) : (
                      <StatusBadge tone="neutral" label="En attente" />
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {isLegallyAuthorized ? (
                      <StatusBadge
                        tone="gold"
                        label="Habilité légalement (justificatif officiel vérifié)"
                      />
                    ) : (
                      <StatusBadge
                        tone="warning"
                        label="Coordination uniquement — Habilitation légale non vérifiée"
                      />
                    )}
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {item.roleScopeDescription || 'Modérateur de coordination CORIS REACTOR.'}
                  </p>

                  {isLegallyAuthorized && item.legalAuthReference && (
                    <div className="p-2.5 rounded-xl bg-[#060E1F] border border-[#D4AF37]/30 text-xs font-mono text-[#F2D785]">
                      Réf. habilitation : {item.legalAuthReference}
                    </div>
                  )}

                  <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <div>
                      Pays couverts :{' '}
                      <span className="font-medium text-white">
                        {item.coveredCountries.join(', ')}
                      </span>
                    </div>
                    <div className="tabular-nums flex items-center gap-1 text-slate-300">
                      {item.active ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <PauseCircle className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      <span>{item.completedCoordinations} coordinations</span>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
