import React, { useState } from 'react';
import { CheckCircle2, Globe, ShieldCheck } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { SUPPORTED_COUNTRIES } from '../data/demoData';
import { getVerificationMeta } from '../utils/statusHelpers';
import type { ContactPrivacy, LanguageCode, UserProfile } from '../types/coris';

interface ProfileVerificationPageProps {
  profile: UserProfile;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
}

const inputCls =
  'w-full h-11 sm:h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]';

export const ProfileVerificationPage: React.FC<ProfileVerificationPageProps> = ({
  profile,
  onUpdateProfile,
}) => {
  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [country, setCountry] = useState(profile.country);
  const [city, setCity] = useState(profile.city);
  const [bio, setBio] = useState(profile.bio);
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(
    profile.preferredLanguage
  );
  const [contactPrivacy, setContactPrivacy] = useState<ContactPrivacy>(
    profile.contactPrivacy
  );
  const [savedToast, setSavedToast] = useState(false);

  const verificationMeta = getVerificationMeta(profile.verificationStatus);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      fullName: fullName.trim() || profile.fullName,
      phone: phone.trim() || profile.phone,
      country,
      city: city.trim() || profile.city,
      bio,
      preferredLanguage,
      contactPrivacy,
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">
          Profil et vérification
        </h1>
        <p className="text-sm text-slate-300 mt-1">
          Informations personnelles, pays d’opération, statut KYC et paramètres de votre compte membre.
        </p>
      </div>

      {savedToast && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
          <span>Informations mises à jour dans votre session de démonstration.</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2" title="Informations du membre">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Nom complet
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Identifiant membre
                </label>
                <input
                  type="text"
                  disabled
                  value={profile.handle}
                  className="w-full h-11 sm:h-10 px-3 text-sm border border-white/10 bg-[#060E1F]/60 text-slate-400 rounded-xl font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Adresse courriel
                </label>
                <input
                  type="email"
                  disabled
                  value={profile.email}
                  className="w-full h-11 sm:h-10 px-3 text-sm border border-white/10 bg-[#060E1F]/60 text-slate-400 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Téléphone / Mobile Money
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Pays de résidence / d’échange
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
                  Ville
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Confidentialité des coordonnées sur les annonces publiées
              </label>
              <select
                value={contactPrivacy}
                onChange={(e) => setContactPrivacy(e.target.value as ContactPrivacy)}
                className={inputCls}
              >
                <option value="internal_only">Messagerie interne CORIS uniquement</option>
                <option value="verified_members">
                  Messagerie interne · Téléphone visible aux membres vérifiés
                </option>
                <option value="phone_visible">
                  Messagerie interne et numéro de téléphone visibles sur l’annonce
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Présentation publique sur le marché P2P
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full p-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="submit" variant="primary">
                Enregistrer les modifications
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-5">
          <Card title="Statut de vérification KYC">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400">Niveau actuel</span>
                <StatusBadge tone={verificationMeta.tone} label={verificationMeta.label} />
              </div>

              <div className="p-3.5 rounded-xl bg-[#060E1F] border border-white/10 space-y-2 text-xs">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>{profile.kycLevel}</span>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Pièce d’identité et justificatif de domicile validés (jeu de démonstration). La soumission documentaire réelle sera activée lors de l’intégration Supabase.
                </p>
              </div>

              <div className="text-xs text-slate-400 space-y-1 tabular-nums">
                <div>Membre depuis le : {profile.joinedAt}</div>
                <div>Échanges complétés : {profile.completedExchanges}</div>
              </div>
            </div>
          </Card>

          <Card title="Langue de l’interface">
            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                <Globe className="w-4 h-4 text-[#2DD4BF]" />
                <span>Architecture prête pour l’ajout de langues supplémentaires.</span>
              </div>
              <select
                aria-label="Langue préférée"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
                className={inputCls}
              >
                <option value="fr">Français (Langue initiale active)</option>
                <option value="en" disabled>
                  English (Prévu ultérieurement)
                </option>
              </select>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
