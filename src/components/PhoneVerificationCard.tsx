import React, { useState } from 'react';
import { CheckCircle2, Clock3, MessageCircle, ShieldCheck } from 'lucide-react';
import { Card } from './ui/Card';
import { Button } from './ui/Button';
import { supabase } from '../lib/supabase';
import type { UserProfile } from '../types/coris';

interface PhoneVerificationCardProps {
  currentUser: UserProfile;
}

export function PhoneVerificationCard({ currentUser }: PhoneVerificationCardProps) {
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState('');
  const [whatsappUrl, setWhatsappUrl] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const verified = currentUser.verificationStatus === 'verified';

  const generateCode = async () => {
    if (!supabase) {
      setError('Service CORIS indisponible. Réessayez plus tard.');
      return;
    }
    setLoading(true);
    setError('');
    setMessage('');
    setCode('');
    setWhatsappUrl('');
    const { data, error: invokeError } = await supabase.functions.invoke('request-phone-otp', {
      method: 'POST',
      body: {},
    });
    setLoading(false);
    if (invokeError || data?.error) {
      setError(data?.error || 'Impossible de générer le code OTP.');
      return;
    }
    if (data?.alreadyVerified) {
      setMessage('Votre numéro WhatsApp est déjà vérifié.');
      return;
    }
    setCode(String(data.code || ''));
    setWhatsappUrl(String(data.whatsappUrl || ''));
    setExpiresAt(String(data.expiresAt || ''));
    setMessage(String(data.message || 'Code généré. Envoyez-le manuellement à CORIS sur WhatsApp.'));
  };

  return (
    <Card title="Vérification de mon numéro WhatsApp">
      <div className="space-y-3">
        {verified ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
            <ShieldCheck className="h-5 w-5 shrink-0" />
            <span>Numéro WhatsApp vérifié par l’équipe CORIS.</span>
          </div>
        ) : (
          <>
            <p className="text-sm text-slate-300">
              Générez un code à usage unique, puis envoyez-le vous-même au support CORIS par WhatsApp. Aucun SMS ni message automatique ne sera envoyé.
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-200">
              <Clock3 className="h-4 w-4" />
              <span>Le code expire après 10 minutes. Trois codes maximum par heure.</span>
            </div>
            <Button variant="primary" onClick={() => void generateCode()} disabled={loading}>
              {loading ? 'Génération…' : 'Générer mon code OTP'}
            </Button>
            {code && (
              <div className="rounded-xl border border-[#2DD4BF]/30 bg-[#06172B] p-4 space-y-3">
                <div>
                  <p className="text-xs text-slate-400">Votre code à transmettre</p>
                  <p className="mt-1 font-mono text-3xl font-bold tracking-[0.25em] text-[#F2D785]">{code}</p>
                </div>
                {expiresAt && <p className="text-xs text-slate-400">Expiration : {new Date(expiresAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>}
                {whatsappUrl && (
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2 text-sm font-semibold text-[#062014]">
                    <MessageCircle className="h-4 w-4" /> Envoyer le code sur WhatsApp
                  </a>
                )}
                <p className="text-xs text-slate-300">Après l’envoi, l’équipe CORIS contrôlera le code dans l’administration. Le statut sera actualisé après validation.</p>
              </div>
            )}
          </>
        )}
        {message && <p role="status" className="text-xs text-emerald-200">{message}</p>}
        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
      </div>
    </Card>
  );
}
