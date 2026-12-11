import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { supabase } from './lib/supabase';

interface VerificationRequest {
  id: string;
  user_id: string;
  phone: string;
  created_at: string;
  expires_at: string;
  attempts: number;
  display_name: string;
  country: string;
}

export default function PhoneVerificationAdmin() {
  const [requests, setRequests] = useState<VerificationRequest[]>([]);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError('');
    const { data, error: invokeError } = await supabase.functions.invoke('admin-phone-otp', { method: 'GET' });
    setLoading(false);
    if (invokeError || data?.error) {
      setError(data?.error || 'Chargement des demandes OTP impossible.');
      return;
    }
    setRequests(Array.isArray(data?.requests) ? data.requests : []);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const verify = async (request: VerificationRequest) => {
    if (!supabase) return;
    const code = (codes[request.id] || '').trim();
    if (!/^\d{6}$/.test(code)) {
      setError('Saisissez le code à six chiffres reçu sur WhatsApp.');
      return;
    }
    setBusyId(request.id);
    setError('');
    setNotice('');
    const { data, error: invokeError } = await supabase.functions.invoke('admin-phone-otp', {
      method: 'POST',
      body: { otpId: request.id, code },
    });
    setBusyId('');
    if (invokeError || data?.error) {
      setError(data?.error || 'Vérification impossible.');
      return;
    }
    setNotice('Numéro WhatsApp vérifié pour ' + request.display_name + '.');
    setCodes((previous) => ({ ...previous, [request.id]: '' }));
    await load();
  };

  return (
    <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0B1830]/90 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-semibold">Vérification WhatsApp par OTP</h3>
          <p className="mt-1 text-xs text-slate-400">Le membre envoie lui-même son code au support CORIS. Saisissez le code reçu pour confirmer son numéro.</p>
        </div>
        <button onClick={() => void load()} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 px-3 text-sm text-slate-200 hover:bg-white/5 disabled:opacity-50">
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Actualiser
        </button>
      </div>
      {notice && <p role="status" className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3 text-sm text-emerald-200"><CheckCircle2 className="mr-2 inline h-4 w-4" />{notice}</p>}
      {error && <p role="alert" className="rounded-xl border border-rose-400/25 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p>}
      {loading ? <p className="p-6 text-center text-sm text-slate-400">Chargement…</p> : requests.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-400">Aucune demande OTP en attente.</p>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => (
            <div key={request.id} className="rounded-xl border border-white/10 bg-[#07152B] p-3 sm:p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-white">{request.display_name}</p>
                  <p className="mt-0.5 text-sm text-[#5EEAD4]">{request.phone}</p>
                  <p className="mt-1 text-xs text-slate-400">{request.country || 'Pays non précisé'} · Code demandé le {new Date(request.created_at).toLocaleString('fr-FR')}</p>
                  <p className="mt-1 text-xs text-amber-200">Expire le {new Date(request.expires_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · {request.attempts}/5 tentatives</p>
                </div>
                <ShieldCheck className="h-5 w-5 text-[#E6C776]" />
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input inputMode="numeric" maxLength={6} value={codes[request.id] || ''} onChange={(event) => setCodes((previous) => ({ ...previous, [request.id]: event.target.value.replace(/\D/g, '').slice(0, 6) }))} placeholder="Code reçu sur WhatsApp" className="h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-[#060E1F] px-3 text-sm text-white outline-none focus:border-[#2DD4BF]" />
                <button onClick={() => void verify(request)} disabled={busyId === request.id || (codes[request.id] || '').length !== 6} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#2DD4BF] px-4 text-sm font-semibold text-[#061022] disabled:opacity-50">
                  <CheckCircle2 size={16} /> {busyId === request.id ? 'Vérification…' : 'Valider le numéro'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
