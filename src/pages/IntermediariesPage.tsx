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
      <div>
        <h1 className="font-display text-2xl font-bold text-white">
          Réseau de coordination et séquestre facultatif
        </h1>
        <p className="text-sm text-slate-300 mt-1">
          Consultez les profils des personnes référentes pour la coordination locale. Leur présence dans cet annuaire ne constitue pas une habilitation à recevoir ou conserver des fonds. CORIS REACTOR n’intervient pas dans la détention ni le transfert des fonds.
        </p>
      </div>

      {/* Mandatory Legal Distinction Notice */}
      <Card>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs leading-relaxed">
          <div className="space-y-1.5">
            <div className="font-semibold text-[#F2D785] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Conditions obligatoires du séquestre facultatif</span>
            </div>
            <p className="text-slate-300">
              Le séquestre facultatif nécessite le consentement explicite et distinct du Propriétaire de l’annonce et du Demandeur ainsi qu’un intermédiaire légalement habilité dans le pays concerné. Un simple profil vérifié, une mention de démonstration ou une action d’administration ne constitue jamais une preuve d’habilitation légale.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="font-semibold text-amber-300 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Représentant de coordination sans habilitation légale</span>
            </div>
            <p className="text-slate-300">
              Tant que l’habilitation légale officielle dans le pays n’est pas attestée et que les deux parties n’ont pas consenti, le séquestre reste bloqué en attente. Aucun représentant sans habilitation légale vérifiable ne peut conserver de fonds.
            </p>
          </div>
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
