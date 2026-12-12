import React, { useState } from 'react';
import { LockKeyhole, Phone, UserRound } from 'lucide-react';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface AuthPageProps {
  onAuthenticated: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthenticated }) => {
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState('Maroc');
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inputClass = 'w-full h-11 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]';

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!isSupabaseConfigured || !supabase) {
      setError('Le service est momentanément indisponible. Réessayez plus tard.');
      return;
    }
    if (!username.trim()) {
      setError('Choisissez un nom d’utilisateur.');
      return;
    }
    const normalizedPhone = phone.replace(/[\s().-]/g, '');
    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      setError('Saisissez votre numéro WhatsApp au format international, avec + et l’indicatif du pays.');
      return;
    }
    if (!whatsappConsent) {
      setError('Veuillez accepter le contact WhatsApp pour créer votre compte.');
      return;
    }

    setLoading(true);
    try {
      const { data, error: authError } = await supabase.auth.signInAnonymously({
        options: { data: { display_name: username.trim(), country } },
      });
      if (authError) throw authError;
      if (!data.user) throw new Error('La création du compte n’a pas abouti. Réessayez.');

      const { error: profileError } = await supabase
        .from('profiles')
        .update({ display_name: username.trim(), country })
        .eq('id', data.user.id);
      if (profileError) throw profileError;

      const { error: contactError } = await supabase
        .from('private_contacts')
        .upsert({
          user_id: data.user.id,
          phone: normalizedPhone,
          whatsapp_contact_consent: true,
          whatsapp_consent_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });
      if (contactError) throw contactError;

      onAuthenticated();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Une erreur est survenue. Réessayez.';
      if (/anonymous.*disabled|anonymous sign.?ins.*disabled|anonymous provider.*disabled/i.test(message)) {
        setError('Le service de création de comptes sans e-mail doit être activé dans Supabase.');
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto py-5 sm:py-10" data-testid="supabase-auth-page">
      <div className="mb-5 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#10264A] border border-[#D4AF37]/50 mb-3">
          <LockKeyhole className="w-6 h-6 text-[#E6C776]" />
        </div>
        <h1 className="font-display text-2xl font-bold text-white">Rejoindre CORIS REACTOR</h1>
        <p className="text-sm text-slate-300 mt-2">Créez votre espace membre en quelques instants.</p>
      </div>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div role="alert" className="p-3 rounded-xl border border-red-400/30 bg-red-500/10 text-sm text-red-200">{error}</div>}

          <div>
            <label htmlFor="auth-username" className="block text-xs font-medium text-slate-300 mb-1.5">Nom d’utilisateur</label>
            <div className="relative">
              <UserRound className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
              <input id="auth-username" autoComplete="nickname" required maxLength={40} value={username} onChange={e => setUsername(e.target.value)} className={inputClass + ' pl-10'} placeholder="Votre nom d’utilisateur" />
            </div>
          </div>

          <div>
            <label htmlFor="auth-country" className="block text-xs font-medium text-slate-300 mb-1.5">Pays</label>
            <select id="auth-country" value={country} onChange={e => setCountry(e.target.value)} className={inputClass}>
              {['Maroc','Côte d’Ivoire','Sénégal','Cameroun','Bénin','Togo','Burkina Faso','Mali','Guinée','Niger','Gabon','Congo','France','Canada','Autre'].map(value => <option key={value} value={value}>{value}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="auth-phone" className="block text-xs font-medium text-slate-300 mb-1.5">Numéro WhatsApp</label>
            <div className="relative">
              <Phone className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
              <input id="auth-phone" type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={e => setPhone(e.target.value)} className={inputClass + ' pl-10'} placeholder="+212 6 00 00 00 00" />
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Votre numéro reste privé et n’apparaît pas dans le marché public.</p>
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#08152A] p-3 cursor-pointer">
            <input type="checkbox" checked={whatsappConsent} onChange={e => setWhatsappConsent(e.target.checked)} className="mt-0.5 accent-teal-400" />
            <span className="text-xs leading-relaxed text-slate-300">J’accepte d’être contacté sur WhatsApp au sujet des échanges liés à mes annonces et aux demandes que j’initie.</span>
          </label>

          <Button type="submit" variant="primary" disabled={loading || !isSupabaseConfigured}>
            {loading ? 'Création du compte…' : 'Créer mon compte'}
          </Button>
        </form>

        <p className="text-[11px] text-slate-400 mt-4 text-center">Votre session reste sur cet appareil. En cas de perte de session ou de changement de téléphone, contactez l’administration pour demander une récupération. Aucun mot de passe ni code OTP n’est utilisé.</p>
      </Card>
    </div>
  );
};
