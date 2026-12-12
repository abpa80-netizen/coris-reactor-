import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Save, ShieldAlert, UserRoundCheck, X, Trash2 } from 'lucide-react';
import { supabase } from './lib/supabase';

type ModeratorStatus = 'pending' | 'active' | 'suspended';
type Moderator = {
  id: string;
  display_name: string;
  country: string;
  description: string | null;
  created_at: string;
  city: string | null;
  whatsapp_phone: string | null;
  contact_email: string | null;
  organization_name: string | null;
  covered_countries: string[] | null;
  languages: string[] | null;
  internal_notes: string | null;
  moderator_status: ModeratorStatus;
};
type FormState = {
  display_name: string; country: string; city: string; whatsapp_phone: string;
  contact_email: string; organization_name: string; covered_countries: string;
  languages: string; description: string; internal_notes: string;
  moderator_status: ModeratorStatus;
};
const EMPTY: FormState = {
  display_name: '', country: '', city: '', whatsapp_phone: '', contact_email: '',
  organization_name: '', covered_countries: '', languages: '', description: '',
  internal_notes: '', moderator_status: 'pending',
};
const INPUT = 'mt-1.5 h-11 w-full rounded-xl border border-white/15 bg-[#060E1F] px-3 text-sm text-white outline-none focus:border-[#2DD4BF]';
const LABEL = 'block text-sm text-slate-300';

export default function IntermediariesAdmin() {
  const [items, setItems] = useState<Moderator[]>([]);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setError('');
    const { data: baseRows, error: baseError } = await supabase
      .from('intermediaries')
      .select('id, display_name, country, description, created_at')
      .order('created_at', { ascending: false })
      .limit(200);
    if (baseError) {
      setItems([]);
      setError("Impossible de charger les modérateurs. Les autorisations administrateur doivent d'abord être appliquées.");
      setLoading(false);
      return;
    }
    const ids = (baseRows ?? []).map((row) => row.id);
    const { data: details, error: detailsError } = ids.length
      ? await supabase.from('intermediary_admin_details')
          .select('intermediary_id, city, whatsapp_phone, contact_email, organization_name, covered_countries, languages, internal_notes, moderator_status')
          .in('intermediary_id', ids)
      : { data: [], error: null };
    if (detailsError) {
      setItems([]);
      setError("Les fiches privées ne sont pas accessibles. Vérifiez la migration et les règles RLS.");
      setLoading(false);
      return;
    }
    const byId = new Map((details ?? []).map((row) => [row.intermediary_id, row]));
    setItems((baseRows ?? []).map((row) => {
      const detail = byId.get(row.id);
      return {
        ...row,
        city: detail?.city ?? null,
        whatsapp_phone: detail?.whatsapp_phone ?? null,
        contact_email: detail?.contact_email ?? null,
        organization_name: detail?.organization_name ?? null,
        covered_countries: detail?.covered_countries ?? [],
        languages: detail?.languages ?? [],
        internal_notes: detail?.internal_notes ?? null,
        moderator_status: detail?.moderator_status ?? 'pending',
      } as Moderator;
    }));
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const startNew = () => {
    setEditingId(null); setForm(EMPTY); setError(''); setNotice(''); setShowForm(true);
  };
  const startEdit = (item: Moderator) => {
    setEditingId(item.id);
    setForm({
      display_name: item.display_name ?? '', country: item.country ?? '',
      city: item.city ?? '', whatsapp_phone: item.whatsapp_phone ?? '',
      contact_email: item.contact_email ?? '', organization_name: item.organization_name ?? '',
      covered_countries: (item.covered_countries ?? []).join(', '),
      languages: (item.languages ?? []).join(', '), description: item.description ?? '',
      internal_notes: item.internal_notes ?? '', moderator_status: item.moderator_status ?? 'pending',
    });
    setError(''); setNotice(''); setShowForm(true);
  };
  const change = (key: keyof FormState, value: string) => setForm((old) => ({ ...old, [key]: value }));

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    setSaving(true); setError(''); setNotice('');
    const { data: userData } = await supabase.auth.getUser();
    const basePayload = {
      display_name: form.display_name.trim(),
      country: form.country.trim(),
      description: form.description.trim() || null,
      is_active: form.moderator_status === 'active',
      updated_at: new Date().toISOString(),
    };
    const privatePayload = {
      city: form.city.trim() || null,
      whatsapp_phone: form.whatsapp_phone.trim(),
      contact_email: form.contact_email.trim() || null,
      organization_name: form.organization_name.trim() || null,
      covered_countries: form.covered_countries.split(',').map((v) => v.trim()).filter(Boolean),
      languages: form.languages.split(',').map((v) => v.trim()).filter(Boolean),
      internal_notes: form.internal_notes.trim() || null,
      moderator_status: form.moderator_status,
    };

    let intermediaryId = editingId;
    if (editingId) {
      const { error: baseUpdateError } = await supabase.from('intermediaries').update(basePayload).eq('id', editingId);
      if (baseUpdateError) {
        setSaving(false); setError("Modification de la fiche impossible. Vérifiez les droits administrateur."); return;
      }
    } else {
      const { data, error: insertError } = await supabase.from('intermediaries')
        .insert({ ...basePayload, submitted_by: userData.user?.id ?? null })
        .select('id').single();
      if (insertError || !data) {
        setSaving(false); setError("Création impossible. Vérifiez les droits administrateur."); return;
      }
      intermediaryId = data.id;
    }

    const { error: privateError } = await supabase.from('intermediary_admin_details')
      .upsert({ intermediary_id: intermediaryId, ...privatePayload }, { onConflict: 'intermediary_id' });
    setSaving(false);
    if (privateError) {
      setError("La fiche principale a été enregistrée, mais les coordonnées privées n'ont pas pu être sauvegardées. Réessayez la modification de cette fiche.");
      await load();
      return;
    }
    setNotice(editingId ? 'Fiche modifiée.' : 'Modérateur enregistré.');
    setShowForm(false); setEditingId(null); setForm(EMPTY);
    await load();
  };

  const removeIntermediary = async (item: Moderator) => {
    if (!supabase || deletingId) return;
    const confirmed = window.confirm(`Supprimer définitivement le profil de ${item.display_name} ? Cette action ne supprime pas le compte administrateur.`);
    if (!confirmed) return;
    setDeletingId(item.id);
    setError('');
    setNotice('');
    const { error: deleteError } = await supabase.from('intermediaries').delete().eq('id', item.id);
    setDeletingId(null);
    if (deleteError) {
      setError('Suppression impossible : ce profil peut être associé à un dossier de séquestre ou à un historique qui doit être conservé.');
      return;
    }
    setNotice('Profil de l’intermédiaire supprimé.');
    if (editingId === item.id) {
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY);
    }
    await load();
  };

  const statusLabel = (status: ModeratorStatus) => status === 'active' ? 'Actif' : status === 'suspended' ? 'Suspendu' : 'En attente';

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="font-display text-xl font-semibold">Modérateurs séquestre</h3><p className="mt-1 text-sm text-slate-400">Annuaire privé de coordination et de facilitation des échanges.</p></div>
        <div className="flex gap-2">
          <button onClick={() => void load()} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 px-3 text-sm text-slate-200 disabled:opacity-50"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} />Actualiser</button>
          <button onClick={startNew} className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C776] to-[#C89B3C] px-3 text-sm font-semibold text-[#061022]"><Plus size={16} />Ajouter</button>
        </div>
      </div>
      <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3 text-sm text-amber-100">
        <div className="flex items-center gap-2 font-semibold"><ShieldAlert size={17} />Gestion interne uniquement</div>
        <p className="mt-1 text-amber-100/80">Le statut du modérateur ne constitue pas une autorisation légale de détenir ou de conserver des fonds. Les coordonnées et notes restent privées et réservées aux administrateurs.</p>
      </div>
      {error && <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3 text-sm text-emerald-200">{notice}</div>}
      {showForm && (
        <form onSubmit={save} className="space-y-4 rounded-2xl border border-[#2DD4BF]/25 bg-[#0B1830]/95 p-4 sm:p-5">
          <div className="flex items-center justify-between"><h4 className="font-semibold">{editingId ? 'Modifier la fiche' : 'Nouveau modérateur'}</h4><button type="button" onClick={() => setShowForm(false)} className="rounded-lg p-2 text-slate-400 hover:bg-white/5" aria-label="Fermer"><X size={18} /></button></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={LABEL}>Nom et prénom<input className={INPUT} required maxLength={100} value={form.display_name} onChange={(e) => change('display_name', e.target.value)} /></label>
            <label className={LABEL}>Pays principal<input className={INPUT} required maxLength={80} value={form.country} onChange={(e) => change('country', e.target.value)} /></label>
            <label className={LABEL}>Ville<input className={INPUT} maxLength={80} value={form.city} onChange={(e) => change('city', e.target.value)} /></label>
            <label className={LABEL}>Contact WhatsApp<input className={INPUT} required type="tel" maxLength={40} placeholder="+212…" value={form.whatsapp_phone} onChange={(e) => change('whatsapp_phone', e.target.value)} /></label>
            <label className={LABEL}>E-mail (facultatif)<input className={INPUT} type="email" maxLength={254} value={form.contact_email} onChange={(e) => change('contact_email', e.target.value)} /></label>
            <label className={LABEL}>Organisation / structure<input className={INPUT} maxLength={120} value={form.organization_name} onChange={(e) => change('organization_name', e.target.value)} /></label>
            <label className={LABEL}>Pays couverts (séparés par des virgules)<input className={INPUT} placeholder="Maroc, Sénégal, Côte d’Ivoire" value={form.covered_countries} onChange={(e) => change('covered_countries', e.target.value)} /></label>
            <label className={LABEL}>Langues (séparées par des virgules)<input className={INPUT} placeholder="Français, Anglais, Arabe" value={form.languages} onChange={(e) => change('languages', e.target.value)} /></label>
            <label className={LABEL}>Statut du modérateur<select className={INPUT} value={form.moderator_status} onChange={(e) => change('moderator_status', e.target.value)}><option value="pending">En attente</option><option value="active">Actif</option><option value="suspended">Suspendu</option></select></label>
            <label className={LABEL + ' sm:col-span-2'}>Mission / zone d’intervention<textarea className="mt-1.5 min-h-20 w-full rounded-xl border border-white/15 bg-[#060E1F] p-3 text-sm text-white outline-none focus:border-[#2DD4BF]" maxLength={1000} value={form.description} onChange={(e) => change('description', e.target.value)} /></label>
            <label className={LABEL + ' sm:col-span-2'}>Notes internes (non visibles des membres)<textarea className="mt-1.5 min-h-20 w-full rounded-xl border border-white/15 bg-[#060E1F] p-3 text-sm text-white outline-none focus:border-[#2DD4BF]" maxLength={2000} value={form.internal_notes} onChange={(e) => change('internal_notes', e.target.value)} /></label>
          </div>
          <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={() => setShowForm(false)} className="h-10 rounded-xl border border-white/15 px-4 text-sm text-slate-200">Annuler</button><button disabled={saving} className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C776] to-[#C89B3C] px-4 text-sm font-semibold text-[#061022] disabled:opacity-50"><Save size={15} />{saving ? 'Enregistrement…' : 'Enregistrer'}</button></div>
        </form>
      )}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0B1830]/90">
        <div className="border-b border-white/10 px-4 py-4"><p className="text-sm text-slate-300">{items.length} modérateur(s) enregistré(s)</p></div>
        {loading ? <div className="p-8 text-center text-sm text-slate-400">Chargement…</div> : items.length === 0 ? <div className="p-8 text-center text-sm text-slate-400"><UserRoundCheck className="mx-auto mb-2 text-slate-500" size={26} />Aucun modérateur enregistré pour le moment.</div> : (
          <div className="divide-y divide-white/5">{items.map((item) => (
            <article key={item.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><h4 className="font-semibold text-white">{item.display_name}</h4><span className={'rounded-full px-2.5 py-1 text-xs ' + (item.moderator_status === 'active' ? 'bg-emerald-500/15 text-emerald-300' : item.moderator_status === 'suspended' ? 'bg-red-500/15 text-red-300' : 'bg-amber-500/15 text-amber-200')}>{statusLabel(item.moderator_status)}</span></div>
                <p className="mt-1 text-sm text-slate-300">{[item.city, item.country].filter(Boolean).join(', ')} · {item.whatsapp_phone || 'Contact non renseigné'}</p>
                <p className="mt-1 text-xs text-slate-500">{item.organization_name || 'Indépendant'}{item.covered_countries?.length ? ' · Pays couverts : ' + item.covered_countries.join(', ') : ''}</p>
              </div>
              <div className="flex shrink-0 gap-2"><button onClick={() => startEdit(item)} className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-white/15 px-3 text-sm text-slate-200 hover:bg-white/5"><Pencil size={14} />Modifier</button><button onClick={() => void removeIntermediary(item)} disabled={deletingId !== null} className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-red-400/30 px-3 text-sm text-red-200 hover:bg-red-500/10 disabled:opacity-50"><Trash2 size={14} />{deletingId === item.id ? 'Suppression…' : 'Supprimer'}</button></div>
            </article>
          ))}</div>
        )}
      </div>
    </section>
  );
}
