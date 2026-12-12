import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  User,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { SUPPORTED_COUNTRIES } from '../data/demoData';
import { supabase } from '../lib/supabase';
import { PushNotificationSettings } from '../components/pwa/PushNotificationSettings';
import type { UsePushNotificationsResult } from '../hooks/usePushNotifications';
import {
  formatCompletedExchangesLabel,
  getConfirmedCompletedExchangesCount,
} from '../utils/marketplaceQuery';
import type { ContactPrivacy, Transaction, UserProfile } from '../types/coris';

interface AccountPageProps {
  currentUser: UserProfile | null;
  transactions: Transaction[];
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onLogout: () => void;
  onActivateDemoSession?: () => void;
  onTestEmail: () => Promise<{ ok: boolean; message: string }>;
  pushState?: UsePushNotificationsResult;
}

const inputCls =
  'w-full h-11 sm:h-10 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]';

const AVATAR_TONES: {
  id: NonNullable<UserProfile['avatarTone']>;
  label: string;
  classes: string;
}[] = [
  {
    id: 'gold',
    label: 'Or CORIS',
    classes: 'from-[#162F5E] to-[#0A1833] border-[#D4AF37]/80 text-white',
  },
  {
    id: 'teal',
    label: 'Turquoise',
    classes: 'from-[#0D3B49] to-[#071A26] border-[#2DD4BF] text-[#5EEAD4]',
  },
  {
    id: 'indigo',
    label: 'Bleu nuit',
    classes: 'from-[#1E2952] to-[#0B1228] border-[#60A5FA]/80 text-white',
  },
  {
    id: 'emerald',
    label: 'Émeraude',
    classes: 'from-[#0E3A2F] to-[#071C17] border-emerald-400/80 text-emerald-200',
  },
];

export function getAvatarToneClasses(tone?: UserProfile['avatarTone']): string {
  return (
    AVATAR_TONES.find((t) => t.id === tone)?.classes || AVATAR_TONES[0].classes
  );
}

export const AccountPage: React.FC<AccountPageProps> = ({
  currentUser,
  transactions,
  onUpdateProfile,
  onLogout,
  onActivateDemoSession,
  onTestEmail,
  pushState,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState(currentUser?.fullName || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [country, setCountry] = useState(currentUser?.country || 'Côte d’Ivoire');
  const [city, setCity] = useState(currentUser?.city || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [contactPrivacy, setContactPrivacy] = useState<ContactPrivacy>(
    currentUser?.contactPrivacy === 'internal_only'
      ? 'internal_only'
      : 'accepted_transaction_only'
  );
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [emailTestLoading, setEmailTestLoading] = useState(false);
  const [emailTestMessage, setEmailTestMessage] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState('');

  useEffect(() => {
    if (!currentUser) return;
    setFullName(currentUser.fullName);
    setEmail(currentUser.email);
    setPhone(currentUser.phone);
    setCountry(currentUser.country);
    setCity(currentUser.city);
    setBio(currentUser.bio);
    setContactPrivacy(
      currentUser.contactPrivacy === 'internal_only'
        ? 'internal_only'
        : 'accepted_transaction_only'
    );
  }, [currentUser]);

  if (!currentUser) {
    return (
      <div className="space-y-5" data-testid="account-page">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Mon compte</h1>
          <p className="text-sm text-slate-300 mt-1">
            Vous consultez actuellement CORIS REACTOR en mode visiteur.
          </p>
        </div>

        <Card title="Session non connectée">
          <div className="space-y-4 text-sm text-slate-200">
            <p className="leading-relaxed">
              Vous êtes en mode visiteur. Connectez-vous à votre espace membre pour publier et gérer vos offres, échanger avec les autres membres et suivre vos demandes.
            </p>
            {onActivateDemoSession && (
              <div>
                <Button variant="primary" onClick={onActivateDemoSession}>
                  Activer le mode aperçu
                </Button>
              </div>
            )}
          </div>
        </Card>
      </div>
    );
  }

  const initials = currentUser.fullName
    .split(' ')
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const completedCount = getConfirmedCompletedExchangesCount(
    currentUser.id,
    transactions
  );
  const completedLabel = formatCompletedExchangesLabel(completedCount);
  const avatarToneClasses = getAvatarToneClasses(currentUser.avatarTone);

  const triggerToast = (message: string) => {
    setSavedToast(message);
    setTimeout(() => setSavedToast(null), 3200);
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAvatarError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAvatarError('Choisissez une image JPG, PNG ou WebP.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setAvatarError('La photo ne doit pas dépasser 3 Mo.');
      return;
    }
    if (!supabase) {
      setAvatarError('Service de stockage indisponible.');
      return;
    }
    setAvatarUploading(true);
    try {
      const extension = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      const path = currentUser.id + '/avatar.' + extension;
      const { error: uploadError } = await supabase.storage.from('coris-avatars').upload(path, file, {
        upsert: true, contentType: file.type, cacheControl: '3600',
      });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from('coris-avatars').getPublicUrl(path);
      const avatarUrl = data.publicUrl + '?v=' + Date.now();
      const { error: profileError } = await supabase.from('profiles')
        .update({ avatar_url: avatarUrl }).eq('id', currentUser.id);
      if (profileError) throw profileError;
      onUpdateProfile({ avatarUrl });
      triggerToast('Photo de profil enregistrée.');
    } catch (error) {
      console.error('Enregistrement de la photo impossible:', error);
      setAvatarError('La photo n’a pas pu être enregistrée. Réessayez.');
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!supabase) return;
    setAvatarUploading(true);
    setAvatarError('');
    const { error } = await supabase.from('profiles').update({ avatar_url: null }).eq('id', currentUser.id);
    setAvatarUploading(false);
    if (error) {
      setAvatarError('Impossible de retirer la photo. Réessayez.');
      return;
    }
    onUpdateProfile({ avatarUrl: undefined });
    triggerToast('Photo de profil retirée.');
  };

  const handleSavePersonalInfo = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      fullName: fullName.trim() || currentUser.fullName,
      email: email.trim() || currentUser.email,
      phone: phone.trim() || currentUser.phone,
      country,
      city: city.trim() || currentUser.city,
      bio: bio.trim(),
    });
    triggerToast('Informations personnelles enregistrées.');
  };

  const handleSavePrivacy = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({ contactPrivacy });
    triggerToast('Préférences de confidentialité mises à jour.');
  };

  return (
    <div className="space-y-5" data-testid="account-page">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Mon compte</h1>
        <p className="text-sm text-slate-300 mt-1">
          Mon profil, mes informations personnelles, mon avatar, ma confidentialité et ma session.
        </p>
      </div>

      {savedToast && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-300" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* 1. Mon profil + Photo de profil / Avatar */}
      <Card title="Mon profil">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.fullName}
                  className="w-16 h-16 rounded-full object-cover border-2 border-[#D4AF37]/80 shrink-0"
                />
              ) : (
                <div
                  className={`w-16 h-16 rounded-full bg-gradient-to-br border-2 flex items-center justify-center font-display font-bold text-lg shrink-0 ${avatarToneClasses}`}
                >
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-white truncate">
                  {currentUser.fullName}
                </h2>
                <div className="text-xs font-mono text-[#5EEAD4]">
                  {currentUser.handle}
                </div>
                <div className="text-xs text-slate-300 mt-0.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#E6C776] shrink-0" />
                  <span>
                    {currentUser.city}, {currentUser.country}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                  Membre depuis le {currentUser.joinedAt} · {completedLabel}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarFileChange}
                className="sr-only"
                aria-label="Importer une photo de profil"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<Camera className="w-3.5 h-3.5" />}
                onClick={() => fileInputRef.current?.click()}
                disabled={avatarUploading}
              >
                {avatarUploading ? 'Enregistrement…' : currentUser.avatarUrl ? 'Changer la photo' : 'Ajouter une photo'}
              </Button>
              {avatarError && <p role="alert" className="w-full text-xs text-rose-300">{avatarError}</p>}
              {currentUser.avatarUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={() => void handleRemoveAvatar()}
                  disabled={avatarUploading}
                >
                  Initiales
                </Button>
              )}
            </div>
          </div>

          {!currentUser.avatarUrl && (
            <div className="pt-2 border-t border-white/10">
              <div className="text-xs font-medium text-slate-300 mb-2">
                Couleur de mon avatar
              </div>
              <div className="flex flex-wrap gap-2">
                {AVATAR_TONES.map((tone) => {
                  const active = (currentUser.avatarTone || 'gold') === tone.id;
                  return (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => {
                        onUpdateProfile({ avatarTone: tone.id });
                        triggerToast('Style d’avatar mis à jour.');
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F2447] border-[#2DD4BF] text-white'
                          : 'bg-[#060E1F] border-white/15 text-slate-300 hover:text-white'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full bg-gradient-to-br border ${tone.classes}`}
                        aria-hidden="true"
                      />
                      <span>{tone.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* 2. Modifier mon nom, identifiant, pays/ville et coordonnées personnelles */}
      <Card title="Mes informations personnelles et coordonnées">
        <form onSubmit={handleSavePersonalInfo} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="account-full-name"
                className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5"
              >
                <User className="w-3.5 h-3.5 text-[#2DD4BF]" />
                <span>Nom complet</span>
              </label>
              <input
                id="account-full-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label
                htmlFor="account-handle"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Mon identifiant membre
              </label>
              <input
                id="account-handle"
                type="text"
                disabled
                value={currentUser.handle}
                className="w-full h-11 sm:h-10 px-3 text-sm border border-white/10 bg-[#060E1F]/60 text-slate-400 rounded-xl font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="account-country"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Mon pays
              </label>
              <select
                id="account-country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className={inputCls}
              >
                {SUPPORTED_COUNTRIES.filter((c) => c !== 'Tous les pays').map(
                  (c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="account-city"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Ma ville
              </label>
              <input
                id="account-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!currentUser.isAnonymous && <div>
              <label
                htmlFor="account-email"
                className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5"
              >
                <Mail className="w-3.5 h-3.5 text-[#E6C776]" />
                <span>Adresse courriel</span>
              </label>
              <input
                id="account-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputCls}
              />
            </div>}

            <div>
              <label
                htmlFor="account-phone"
                className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1.5"
              >
                <Phone className="w-3.5 h-3.5 text-[#5EEAD4]" />
                <span>{currentUser.isAnonymous ? 'Numéro WhatsApp enregistré' : 'Téléphone / Mobile Money'}</span>
              </label>
              <input
                id="account-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                readOnly={Boolean(currentUser.isAnonymous)}
                className={`${inputCls} tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="account-bio"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Présentation du profil
            </label>
            <textarea
              id="account-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]"
            />
          </div>

          <div className="pt-1 flex justify-end">
            <Button type="submit" variant="primary">
              Enregistrer mes informations
            </Button>
          </div>
        </form>
      </Card>

      {!currentUser.isAnonymous && <Card title="Test des notifications par e-mail">
        <div className="space-y-3">
          <p className="text-sm text-slate-300">
            Vérifiez l’envoi d’un e-mail à l’adresse du compte CORIS REACTOR connecté.
            Pour ce test, l’adresse doit être autorisée dans le compte Resend.
          </p>
          <div className="text-xs text-slate-400">Compte connecté : <span className="text-white">{currentUser.email}</span></div>
          {emailTestMessage && <p role="status" className="text-sm text-slate-200">{emailTestMessage}</p>}
          <div className="flex justify-end">
            <Button type="button" variant="secondary" disabled={emailTestLoading} onClick={async () => {
              setEmailTestLoading(true);
              setEmailTestMessage(null);
              try {
                const result = await onTestEmail();
                setEmailTestMessage(result.message);
              } catch {
                setEmailTestMessage('Le test a échoué. Vérifiez la session et les journaux Supabase.');
              } finally {
                setEmailTestLoading(false);
              }
            }}>
              {emailTestLoading ? 'Envoi en cours…' : 'Envoyer un e-mail de test'}
            </Button>
          </div>
        </div>
      </Card>}

      {pushState && (
        <PushNotificationSettings
          pushState={pushState}
          isAuthenticated={Boolean(currentUser.authUserId)}
          variant="card"
        />
      )}

      {/* 3. Mes préférences de confidentialité */}
      <Card title="Mes préférences de confidentialité">
        <form onSubmit={handleSavePrivacy} className="space-y-4">
          <div>
            <label
              htmlFor="account-privacy"
              className="flex items-center gap-2 text-xs font-medium text-slate-300 mb-1.5"
            >
              <Lock className="w-3.5 h-3.5 text-[#E6C776]" />
              <span>Visibilité de mes coordonnées personnelles</span>
            </label>
            <select
              id="account-privacy"
              value={contactPrivacy}
              onChange={(e) =>
                setContactPrivacy(e.target.value as ContactPrivacy)
              }
              className={inputCls}
            >
              <option value="internal_only">
                Messagerie interne CORIS uniquement (coordonnées jamais partagées)
              </option>
              <option value="accepted_transaction_only">
                Messagerie interne · Coordonnées privées partagées uniquement après transaction acceptée
              </option>
            </select>
            <p className="text-xs text-slate-400 mt-1.5">
              Vos coordonnées privées ne sont jamais affichées publiquement sur le Marché. Elles restent protégées jusqu’à une transaction officiellement acceptée et non annulée.
            </p>
          </div>

          <div className="flex justify-end">
            <Button type="submit" variant="secondary">
              Enregistrer la confidentialité
            </Button>
          </div>
        </form>
      </Card>

      {/* 4. Session et déconnexion */}
      {currentUser.isAnonymous ? (
        <Card title="Protection de votre session">
          <p className="text-sm text-amber-200 leading-relaxed">Ce compte utilise une session liée à cet appareil. Ne vous déconnectez pas et ne supprimez pas les données du navigateur : en cas de perte de session ou de changement d’appareil, contactez l’administration. Un compte sans activité pendant 90 jours est supprimé ; les historiques nécessaires peuvent être conservés sous forme anonymisée.</p>
          <p className="text-xs text-slate-300 mt-3">Votre numéro WhatsApp est enregistré comme coordonnée privée. Sa vérification s’effectue séparément par l’équipe CORIS.</p>
        </Card>
      ) : (
      <>
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white">
              {currentUser.isDemo && !currentUser.authUserId
                ? 'Profil d’aperçu (sans authentification)'
                : 'Session du compte'}
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              {currentUser.isDemo && !currentUser.authUserId
                ? 'Ce profil permet de découvrir l’interface sans ouvrir de session membre. Fermez le mode aperçu pour revenir à la navigation visiteur.'
                : 'Fermer votre session actuelle sur cet appareil.'}
            </div>
          </div>
          <Button
            type="button"
            variant="danger"
            size="sm"
            icon={<LogOut className="w-4 h-4" />}
            onClick={() => setLogoutConfirmOpen(true)}
          >
            Déconnexion
          </Button>
        </div>
      </Card>

      <Modal
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        title="Déconnexion du compte"
        subtitle="CORIS REACTOR"
        maxWidth="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setLogoutConfirmOpen(false)}>
              Annuler
            </Button>
            <Button
              variant="danger"
              icon={<LogOut className="w-4 h-4" />}
              onClick={() => {
                setLogoutConfirmOpen(false);
                onLogout();
              }}
            >
              Confirmer la déconnexion
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-200 leading-relaxed">
          Voulez-vous fermer votre session actuelle et revenir à l’accueil ?
        </p>
      </Modal>
      </>
      )}
    </div>
  );
};
