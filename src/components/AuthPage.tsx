import React, { useState } from 'react';
import { Eye, EyeOff, LockKeyhole, Mail, Phone, UserRound } from 'lucide-react';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface AuthPageProps {
  onAuthenticated: () => void;
  recoveryMode?: boolean;
  onPasswordUpdated?: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthenticated, recoveryMode = false, onPasswordUpdated }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [forgotPassword, setForgotPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showRecoveryPassword, setShowRecoveryPassword] = useState(false);
  const [showRecoveryConfirm, setShowRecoveryConfirm] = useState(false);
  const [country, setCountry] = useState('Maroc');
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryConfirm, setRecoveryConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const inputClass = 'w-full h-11 px-3 text-sm bg-[#060E1F] text-white border border-white/15 rounded-xl focus:outline-none focus:border-[#2DD4BF]';

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setForgotPassword(false);
    setError('');
    setNotice('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleForgotPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!supabase || !isSupabaseConfigured) {
      setError('Le service est momentanément indisponible.');
      return;
    }
    if (!email.trim()) {
      setError('Saisissez votre adresse e-mail pour recevoir le lien de réinitialisation.');
      return;
    }
    setLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin,
      });
      if (resetError) throw resetError;
      setNotice('Si un compte correspond à cette adresse, un lien de réinitialisation vient d’être envoyé. Consultez votre boîte de réception.');
      setForgotPassword(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’envoyer le lien. Réessayez.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetNewPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!supabase) return;
    if (recoveryPassword.length < 8) {
      setError('Le nouveau mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (recoveryPassword !== recoveryConfirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: recoveryPassword });
      if (updateError) throw updateError;
      setNotice('Votre mot de passe a été réinitialisé. Vous pouvez maintenant vous connecter.');
      setRecoveryPassword('');
      setRecoveryConfirm('');
      onPasswordUpdated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'La réinitialisation a échoué. Demandez un nouveau lien.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');

    if (!isSupabaseConfigured || !supabase) {
      setError('La connexion au service est indisponible. Vérifiez la configuration Supabase.');
      return;
    }
    if (mode === 'login' && password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (mode === 'signup') {
      if (!fullName.trim()) {
        setError('Veuillez saisir votre nom complet.');
        return;
      }
      const normalizedPhone = phone.replace(/[\\s().-]/g, '');
      if (!/^\\+[1-9]\\d{7,14}$/.test(normalizedPhone)) {
        setError('Saisissez votre numéro WhatsApp au format international, avec + et l’indicatif du pays.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
        onAuthenticated();
      } else {
        const normalizedPhone = phone.replace(/[\\s().-]/g, '');
        const { data, error: authError } = await supabase.auth.signInAnonymously({
          options: {
            data: {
              display_name: fullName.trim(),
              country,
            },
          },
        });
        if (authError) throw authError;
        if (!data.user) throw new Error('La création du compte n’a pas abouti. Réessayez.');

        const { error: profileError } = await supabase
          .from('profiles')
          .update({ display_name: fullName.trim(), country })
          .eq('id', data.user.id);
        if (profileError) throw profileError;

        const { error: contactError } = await supabase
          .from('private_contacts')
          .upsert({ user_id: data.user.id, phone: normalizedPhone }, { onConflict: 'user_id' });
        if (contactError) throw contactError;

        onAuthenticated();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Une erreur est survenue. Réessayez.';
      if (/invalid login credentials/i.test(message)) {
        setError('E-mail ou mot de passe incorrect.');
      } else if (/email not confirmed/i.test(message)) {
        setError('Votre adresse e-mail n’a pas encore été confirmée. Consultez le message de confirmation reçu, puis réessayez.');
      } else if (/anonymous.*disabled|anonymous sign.?ins.*disabled|anonymous provider.*disabled/i.test(message)) {
        setError('L’inscription WhatsApp est prête, mais le service de création de comptes sans e-mail doit d’abord être activé par l’administration.');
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
        <h1 className="font-display text-2xl font-bold text-white">Bienvenue sur CORIS REACTOR</h1>
        <p className="text-sm text-slate-300 mt-2">Connectez-vous à votre espace membre ou inscrivez-vous avec votre numéro WhatsApp pour rejoindre la communauté.</p>
      </div>

      {recoveryMode ? (
        <Card>
          <h2 className="text-lg font-semibold text-white mb-2">Choisir un nouveau mot de passe</h2>
          <p className="text-sm text-slate-300 mb-4">Saisissez votre nouveau mot de passe puis confirmez-le.</p>
          {error && <div role="alert" className="mb-4 p-3 rounded-xl border border-red-400/30 bg-red-500/10 text-sm text-red-200">{error}</div>}
          {notice && <div role="status" className="mb-4 p-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-sm text-emerald-200">{notice}</div>}
          <form onSubmit={handleSetNewPassword} className="space-y-4">
            <div>
              <label htmlFor="recovery-password" className="block text-xs font-medium text-slate-300 mb-1.5">Nouveau mot de passe</label>
              <div className="relative"><input id="recovery-password" type={showRecoveryPassword ? 'text' : 'password'} required minLength={8} value={recoveryPassword} onChange={e => setRecoveryPassword(e.target.value)} className={inputClass + ' pr-11'} placeholder="8 caractères minimum" /><button type="button" onClick={() => setShowRecoveryPassword(v => !v)} aria-label={showRecoveryPassword ? 'Masquer' : 'Afficher'} className="absolute right-3 top-2.5 text-slate-400">{showRecoveryPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button></div>
            </div>
            <div>
              <label htmlFor="recovery-confirm" className="block text-xs font-medium text-slate-300 mb-1.5">Confirmer le nouveau mot de passe</label>
              <div className="relative"><input id="recovery-confirm" type={showRecoveryConfirm ? 'text' : 'password'} required minLength={8} value={recoveryConfirm} onChange={e => setRecoveryConfirm(e.target.value)} className={inputClass + ' pr-11'} placeholder="Saisissez à nouveau le mot de passe" /><button type="button" onClick={() => setShowRecoveryConfirm(v => !v)} aria-label={showRecoveryConfirm ? 'Masquer' : 'Afficher'} className="absolute right-3 top-2.5 text-slate-400">{showRecoveryConfirm ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}</button></div>
            </div>
            <Button type="submit" variant="primary" disabled={loading}>{loading ? 'Mise à jour…' : 'Enregistrer le nouveau mot de passe'}</Button>
          </form>
        </Card>
      ) : (
      <Card>
        <div className="flex gap-2 p-1 rounded-xl bg-[#060E1F] border border-white/10 mb-5">
          <button type="button" onClick={() => switchMode('login')} className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-colors ${mode === 'login' ? 'bg-[#2DD4BF] text-[#061022]' : 'text-slate-300 hover:text-white'}`}>
            Connexion
          </button>
          <button type="button" onClick={() => switchMode('signup')} className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-colors ${mode === 'signup' ? 'bg-[#2DD4BF] text-[#061022]' : 'text-slate-300 hover:text-white'}`}>
            Créer un compte
          </button>
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-4 p-3 rounded-xl border border-amber-400/30 bg-amber-500/10 text-sm text-amber-200">
            La configuration Supabase est incomplète.
          </div>
        )}
        {error && <div role="alert" className="mb-4 p-3 rounded-xl border border-red-400/30 bg-red-500/10 text-sm text-red-200">{error}</div>}
        {notice && <div role="status" className="mb-4 p-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-sm text-emerald-200">{notice}</div>}

        {forgotPassword ? (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <p className="text-sm text-slate-300">Saisissez l’adresse e-mail associée à votre compte. Nous vous enverrons un lien pour choisir un nouveau mot de passe.</p>
            <div><label htmlFor="auth-email" className="block text-xs font-medium text-slate-300 mb-1.5">Adresse e-mail</label><input id="auth-email" type="email" required value={email} onChange={e => setEmail(e.target.value)} className={inputClass} placeholder="nom@exemple.com" /></div>
            <Button type="submit" variant="primary" disabled={loading}>{loading ? 'Envoi…' : 'Envoyer le lien de réinitialisation'}</Button>
            <button type="button" onClick={() => { setForgotPassword(false); setError(''); setNotice(''); }} className="w-full text-sm text-[#2DD4BF]">Retour à la connexion</button>
          </form>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <>
              <div>
                <label htmlFor="auth-full-name" className="block text-xs font-medium text-slate-300 mb-1.5">Nom complet</label>
                <div className="relative"><UserRound className="absolute left-3 top-3 w-4 h-4 text-slate-400" /><input id="auth-full-name" autoComplete="name" required value={fullName} onChange={e => setFullName(e.target.value)} className={`${inputClass} pl-10`} placeholder="Votre nom complet" /></div>
              </div>
              <div>
                <label htmlFor="auth-country" className="block text-xs font-medium text-slate-300 mb-1.5">Pays</label>
                <select id="auth-country" value={country} onChange={e => setCountry(e.target.value)} className={inputClass}>
                  {['Maroc','Côte d’Ivoire','Sénégal','Cameroun','Bénin','Togo','Burkina Faso','Mali','Guinée','Niger','Gabon','Congo','France','Canada','Autre'].map(value => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
            </>
          )}
          {mode === 'login' && <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-300 mb-1.5">Adresse e-mail</label>
            <div className="relative"><Mail className="absolute left-3 top-3 w-4 h-4 text-slate-400" /><input id="auth-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} className={`${inputClass} pl-10`} placeholder="nom@exemple.com" /></div>
          </div>}
          {mode === 'signup' && <div>
            <label htmlFor="auth-phone" className="block text-xs font-medium text-slate-300 mb-1.5">Numéro WhatsApp</label>
            <div className="relative"><Phone className="absolute left-3 top-3 w-4 h-4 text-slate-400" /><input id="auth-phone" type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={e => setPhone(e.target.value)} className={`${inputClass} pl-10`} placeholder="+212 6 00 00 00 00" /></div>
            <p className="text-[11px] text-slate-400 mt-1">Indiquez le numéro complet avec l’indicatif international. Il restera privé.</p>
          </div>}
          {mode === 'login' && <div>
            <label htmlFor="auth-password" className="block text-xs font-medium text-slate-300 mb-1.5">Mot de passe</label>
            <div className="relative">
              <LockKeyhole className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
              <input id="auth-password" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} value={password} onChange={e => setPassword(e.target.value)} className={`${inputClass} pl-10 pr-11`} placeholder="8 caractères minimum" />
              <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} className="absolute right-3 top-2.5 text-slate-400 hover:text-white">
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>}
          {mode === 'login' && <button type="button" onClick={() => { setForgotPassword(true); setError(''); setNotice(''); }} className="block text-sm text-[#2DD4BF] hover:underline">Mot de passe oublié ?</button>}
          <Button type="submit" variant="primary" disabled={loading || !isSupabaseConfigured}>
            {loading ? 'Veuillez patienter…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
          </Button>
        </form>
        )}
        <p className="text-[11px] text-slate-400 mt-4 text-center">{mode === 'signup' ? 'Votre session sera conservée sur cet appareil. Ne vous déconnectez pas et ne supprimez pas les données du navigateur : la récupération sur un autre appareil n’est pas encore disponible.' : 'Vos identifiants sont protégés par le service d’authentification. Ne communiquez jamais votre mot de passe.'}</p>
      </Card>
      )}
    </div>
  );
};
