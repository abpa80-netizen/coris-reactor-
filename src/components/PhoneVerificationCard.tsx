import React, { useState } from 'react';
import { CheckCircle2, Clock3, MessageCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { supabase } from '../lib/supabase';
import type { UserProfile } from '../types/coris';

interface Props {
  currentUser: UserProfile;
  onStatusRefresh?: () => void | Promise<void>;
}

export function PhoneVerificationCard({ currentUser, onStatusRefresh }: Props) {
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [code, setCode] = useState('');
  const [whatsappUrl, setWhatsappUrl] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const verified = currentUser.verificationStatus === 'verified' || currentUser.verificationStatus === 'grandfathered';

  const generateCode = async () => {
    if (!supabase) { setError('Service CORIS indisponible.'); return; }
    setLoading(true); setError(''); setMessage(''); setCode(''); setWhatsappUrl('');
    const { data, error: invokeError } = await supabase.functions.invoke('request-phone-otp', { method: 'POST', body: {} });
    setLoading(false);
    if (invokeError || data?.error) { setError(data?.error || 'Génération du code impossible.'); return; }
    if (data?.alreadyVerified) {
      setMessage(data?.exempt ? 'Votre compte existait avant l’activation de l’OTP. Aucun code supplémentaire n’est requis.' : 'Votre numéro WhatsApp est déjà vérifié.');
      await onStatusRefresh?.();
      return;
    }
    setCode(String(data.code || ''));
    setWhatsappUrl(String(data.whatsappUrl || ''));
    setExpiresAt(String(data.expiresAt || ''));
    setMessage(String(data.message || 'Envoyez manuellement ce code au support CORIS.'));
  };

  const refreshStatus = async () => {
    setRefreshing(true);
    try { await onStatusRefresh?.(); } finally { setRefreshing(false); }
  };

  return (
    <Card title="Validation du numéro WhatsApp">
      {verified ? (
        <div className="flex items-center gap-2 text-sm text-emerald-200"><ShieldCheck className="h-5 w-5" /> Accès membre autorisé.</div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-300">Pour activer votre compte, générez un code puis envoyez-le vous-même au support CORIS sur WhatsApp. L’accès aux fonctions membres sera ouvert après validation par l’administration.</p>
          <div className="flex items-center gap-2 text-xs text-amber-200"><Clock3 className="h-4 w-4" /> Code valable 10 minutes · 3 demandes maximum par heure.</div>
          <Button variant="primary" onClick={() => void generateCode()} disabled={loading}>{loading ? 'Génération…' : 'Générer mon code OTP'}</Button>
          {code && (
            <div className="space-y-3 rounded-xl border border-[#2DD4BF]/30 bg-[#06172B] p-4">
              <p className="text-xs text-slate-400">Code à transmettre au support</p>
              <p className="font-mono text-3xl font-bold tracking-[0.25em] text-[#F2D785]">{code}</p>
              {expiresAt && <p className="text-xs text-slate-400">Expiration : {new Date(expiresAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>}
              {whatsappUrl && <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2 text-sm font-semibold text-[#062014]"><MessageCircle className="h-4 w-4" /> Envoyer le code sur WhatsApp</a>}
              <p className="text-xs text-slate-300">L’équipe CORIS vérifiera le code reçu et activera votre compte.</p>
            </div>
          )}
          <Button variant="secondary" onClick={() => void refreshStatus()} disabled={refreshing}><RefreshCw className="mr-2 h-4 w-4" />{refreshing ? 'Actualisation…' : 'Actualiser mon statut'}</Button>
        </div>
      )}
      {message && <p role="status" className="text-xs text-emerald-200">{message}</p>}
      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
    </Card>
  );
}
