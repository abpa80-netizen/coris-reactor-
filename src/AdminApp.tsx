import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, ArrowUpRight, FileText, LayoutDashboard, LogOut, RefreshCw, ShieldCheck, Users, Wallet } from 'lucide-react';
import { supabase } from './lib/supabase';
import IntermediariesAdmin from './IntermediariesAdmin';
import PhoneVerificationAdmin from './PhoneVerificationAdmin';

type TabKey = 'dashboard' | 'profiles' | 'offers' | 'requests' | 'transactions' | 'intermediaries' | 'phone-verification';
type DataRow = Record<string, unknown>;
type Stat = { label: string; value: number; icon: typeof Users };

const TABLES: Record<Exclude<TabKey, 'dashboard' | 'intermediaries' | 'phone-verification'>, { title: string; table: string; columns: string; labels: Record<string, string> }> = {
  profiles: {
    title: 'Membres',
    table: 'profiles',
    columns: 'id, display_name, country, role, completed_exchanges, created_at',
    labels: { id: 'Identifiant', display_name: 'Nom', country: 'Pays', role: 'Rôle', completed_exchanges: 'Échanges terminés', created_at: 'Inscription' },
  },
  offers: {
    title: 'Annonces',
    table: 'offers',
    columns: 'id, owner_id, available_amount, country, city, mode, status, created_at',
    labels: { id: 'Identifiant', owner_id: 'Membre', available_amount: 'Quantité', country: 'Pays', city: 'Ville', mode: 'Mode', status: 'Statut', created_at: 'Création' },
  },
  requests: {
    title: "Demandes d'échange",
    table: 'exchange_requests',
    columns: 'id, offer_id, requester_id, status, proposed_payment_method, created_at',
    labels: { id: 'Identifiant', offer_id: 'Annonce', requester_id: 'Demandeur', status: 'Statut', proposed_payment_method: 'Paiement proposé', created_at: 'Création' },
  },
  transactions: {
    title: 'Transactions',
    table: 'transactions',
    columns: 'id, offer_id, request_id, party_a_id, party_b_id, country, mode, status, created_at, completed_at',
    labels: { id: 'Identifiant', offer_id: 'Annonce', request_id: 'Demande', party_a_id: 'Partie A', party_b_id: 'Partie B', country: 'Pays', mode: 'Mode', status: 'Statut', created_at: 'Création', completed_at: 'Clôture' },
  },
};

const NAV: { key: TabKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', label: 'Vue générale', icon: LayoutDashboard },
  { key: 'profiles', label: 'Membres', icon: Users },
  { key: 'offers', label: 'Annonces', icon: FileText },
  { key: 'requests', label: "Demandes d'échange", icon: ArrowUpRight },
  { key: 'transactions', label: 'Transactions', icon: Wallet },
  { key: 'intermediaries', label: 'Modérateurs séquestre', icon: Users },
  { key: 'phone-verification', label: 'Vérification WhatsApp', icon: ShieldCheck },
];

function formatCell(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return new Date(value).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  }
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export default function AdminApp() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sessionReady, setSessionReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [stats, setStats] = useState<Stat[]>([]);
  const [rows, setRows] = useState<DataRow[]>([]);
  const [lastUpdated, setLastUpdated] = useState('');

  const verifyAdmin = useCallback(async () => {
    if (!supabase) {
      setError('La configuration Supabase est incomplète.');
      setSessionReady(true);
      return false;
    }
    setCheckingAccess(true);
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session) {
      setAuthenticated(false);
      setAuthorized(false);
      setCheckingAccess(false);
      setSessionReady(true);
      return false;
    }
    setAuthenticated(true);
    const { data, error: accessError } = await supabase.rpc('check_admin_access');
    setCheckingAccess(false);
    setSessionReady(true);
    if (accessError) {
      setError("Impossible de vérifier les droits administrateur. Vérifiez la configuration Supabase.");
      setAuthorized(false);
      return false;
    }
    if (data !== true) {
      setAuthorized(false);
      setError('Accès refusé — Compte administrateur requis.');
      return false;
    }
    setError('');
    setAuthorized(true);
    return true;
  }, []);

  useEffect(() => {
    void verifyAdmin();
    if (!supabase) return;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setAuthenticated(false);
        setAuthorized(false);
        setRows([]);
        setStats([]);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, [verifyAdmin]);

  const loadDashboard = useCallback(async () => {
    if (!supabase || !authorized) return;
    setLoading(true);
    setError('');
    const specs = [
      { label: 'Membres', table: 'profiles', icon: Users },
      { label: 'Annonces', table: 'offers', icon: FileText },
      { label: "Demandes d'échange", table: 'exchange_requests', icon: ArrowUpRight },
      { label: 'Transactions', table: 'transactions', icon: Wallet },
    ];
    const results = await Promise.all(specs.map(async (item) => {
      const { count, error: queryError } = await supabase!.from(item.table).select('*', { count: 'exact', head: true });
      return { ...item, value: queryError ? 0 : count ?? 0, error: queryError };
    }));
    const failed = results.find((item) => item.error);
    if (failed) setError('Certaines statistiques ne sont pas disponibles. Vérifiez les autorisations RLS.');
    setStats(results.map(({ label, value, icon }) => ({ label, value, icon })));
    setLastUpdated(new Date().toLocaleString('fr-FR'));
    setLoading(false);
  }, [authorized]);

  const loadTable = useCallback(async (tab: Exclude<TabKey, 'dashboard' | 'intermediaries' | 'phone-verification'>) => {
    if (!supabase || !authorized) return;
    const config = TABLES[tab];
    setLoading(true);
    setError('');
    const { data, error: queryError } = await supabase
      .from(config.table)
      .select(config.columns)
      .order('created_at', { ascending: false })
      .limit(100);
    if (queryError) {
      setRows([]);
      setError('Chargement impossible. Vérifiez les politiques RLS et les droits administrateur.');
    } else {
      setRows((data ?? []) as DataRow[]);
      setLastUpdated(new Date().toLocaleString('fr-FR'));
    }
    setLoading(false);
  }, [authorized]);

  useEffect(() => {
    if (!authorized) return;
    if (activeTab === 'dashboard') void loadDashboard();
    else if (activeTab !== 'intermediaries' && activeTab !== 'phone-verification') void loadTable(activeTab);
  }, [activeTab, authorized, loadDashboard, loadTable]);

  const columns = useMemo(() => activeTab === 'dashboard' || activeTab === 'intermediaries' || activeTab === 'phone-verification' ? [] : Object.entries(TABLES[activeTab].labels), [activeTab]);

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) {
      setError('La configuration Supabase est incomplète.');
      return;
    }
    setLoading(true);
    setError('');
    const { error: loginError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (loginError) {
      setError('E-mail ou mot de passe incorrect.');
      return;
    }
    setPassword('');
    await verifyAdmin();
  };

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setAuthenticated(false);
    setAuthorized(false);
    setRows([]);
    setStats([]);
    setActiveTab('dashboard');
    setError('');
  };

  const refresh = () => activeTab === 'dashboard' ? void loadDashboard() : activeTab === 'intermediaries' || activeTab === 'phone-verification' ? undefined : void loadTable(activeTab);

  if (!sessionReady || checkingAccess) {
    return <div className="min-h-screen coris-ambient-bg grid place-items-center p-6"><div className="text-center"><div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-[#2DD4BF] border-t-transparent" /><p className="text-sm text-slate-300">Vérification de la session administrateur…</p></div></div>;
  }

  if (!authenticated || !authorized) {
    return (
      <main className="min-h-screen coris-ambient-bg flex items-center justify-center p-5">
        <section className="w-full max-w-md rounded-3xl border border-[#D4AF37]/30 bg-[#0B1830]/95 p-6 shadow-2xl shadow-black/40 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl border border-[#D4AF37]/40 bg-[#122B56] text-[#E6C776]"><ShieldCheck size={25} /></div>
            <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#E6C776]">CORIS REACTOR</p><h1 className="font-display text-xl font-bold text-white">Administration</h1></div>
          </div>
          <p className="mb-6 text-sm leading-6 text-slate-300">Accès réservé aux comptes administrateurs autorisés.</p>
          {error && <div role="alert" className="mb-4 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</div>}
          {!authenticated ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <label className="block text-sm text-slate-300">Adresse e-mail<input className="mt-1.5 h-12 w-full rounded-xl border border-white/15 bg-[#060E1F] px-3 text-white outline-none focus:border-[#2DD4BF]" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
              <label className="block text-sm text-slate-300">Mot de passe<input className="mt-1.5 h-12 w-full rounded-xl border border-white/15 bg-[#060E1F] px-3 text-white outline-none focus:border-[#2DD4BF]" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
              <button disabled={loading} className="h-12 w-full rounded-xl bg-gradient-to-r from-[#E6C776] to-[#C89B3C] font-semibold text-[#061022] disabled:opacity-50">{loading ? 'Connexion…' : 'Se connecter'}</button>
            </form>
          ) : (
            <div className="space-y-4"><p className="text-sm text-slate-300">Cette session ne dispose pas des droits administrateur.</p><button onClick={() => void handleLogout()} className="h-11 rounded-xl border border-white/15 px-4 text-sm text-white hover:bg-white/5">Se déconnecter</button></div>
          )}
          <p className="mt-6 text-center text-xs text-slate-500">Espace administrateur · Accès contrôlé par Supabase</p>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen coris-ambient-bg text-white">
      <header className="border-b border-white/10 bg-[#08152B]/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl border border-[#D4AF37]/40 bg-[#122B56] text-[#E6C776]"><ShieldCheck size={22} /></div><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E6C776]">CORIS REACTOR</p><h1 className="font-display text-lg font-bold">Administration</h1></div></div>
          <button onClick={() => void handleLogout()} className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 px-3 text-sm text-slate-200 hover:bg-white/5"><LogOut size={16} /><span className="hidden sm:inline">Déconnexion</span></button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#2DD4BF]">Espace sécurisé</p><h2 className="mt-1 font-display text-2xl font-bold">Tableau de bord</h2><p className="mt-1 text-sm text-slate-400">Gestion sécurisée des données et validation des numéros WhatsApp</p></div><button onClick={refresh} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 px-3 text-sm text-slate-200 hover:bg-white/5 disabled:opacity-50"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} />Actualiser</button></div>
        <nav className="mb-6 flex gap-2 overflow-x-auto pb-1">{NAV.map(({ key, label, icon: Icon }) => <button key={key} onClick={() => setActiveTab(key)} className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm transition-colors ${activeTab === key ? 'border-[#2DD4BF]/50 bg-[#12334A] text-[#7DEBDD]' : 'border-white/10 bg-[#0B1830]/70 text-slate-300 hover:bg-white/5'}`}><Icon size={16} />{label}</button>)}</nav>
        {error && <div role="alert" className="mb-5 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-100">{error}</div>}
        {activeTab === 'dashboard' ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({ label, value, icon: Icon }) => <section key={label} className="rounded-2xl border border-[#D4AF37]/20 bg-[#0B1830]/90 p-5"><div className="flex items-center justify-between"><p className="text-sm text-slate-300">{label}</p><Icon className="text-[#E6C776]" size={20} /></div><p className="mt-4 font-display text-3xl font-bold tabular-nums">{value.toLocaleString('fr-FR')}</p></section>)}<section className="rounded-2xl border border-white/10 bg-[#0B1830]/70 p-5 sm:col-span-2 xl:col-span-4"><div className="flex items-center gap-2 text-sm text-slate-300"><Activity size={17} className="text-[#2DD4BF]" />État du portail</div><p className="mt-2 text-sm text-slate-400">Accès administrateur confirmé. Les données affichées sont consultées directement depuis Supabase.</p><p className="mt-3 text-xs text-slate-500">Dernière actualisation : {lastUpdated || '—'}</p></section></div>
        ) : activeTab === 'intermediaries' ? (
          <IntermediariesAdmin />
        ) : activeTab === 'phone-verification' ? (
          <PhoneVerificationAdmin />
        ) : (
          <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#0B1830]/90">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-4 sm:px-5"><div><h3 className="font-display font-semibold">{TABLES[activeTab].title}</h3><p className="mt-1 text-xs text-slate-400">Maximum 100 enregistrements · lecture seule</p></div><span className="text-xs text-slate-400">{rows.length} résultat(s)</span></div>
            {loading ? <div className="p-8 text-center text-sm text-slate-400">Chargement…</div> : rows.length === 0 ? <div className="p-8 text-center text-sm text-slate-400">Aucun enregistrement à afficher.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="bg-white/5 text-slate-300"><tr>{columns.map(([key, label]) => <th key={key} className="whitespace-nowrap px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={String(row.id ?? index)} className="border-t border-white/5 text-slate-300 hover:bg-white/[0.025]">{columns.map(([key]) => <td key={key} className="max-w-[240px] truncate px-4 py-3" title={formatCell(row[key])}>{formatCell(row[key])}</td>)}</tr>)}</tbody></table></div>}
            <div className="border-t border-white/5 px-4 py-3 text-xs text-slate-500">Mis à jour : {lastUpdated || '—'}</div>
          </section>
        )}
        <p className="mt-6 text-center text-xs text-slate-500">CORIS REACTOR · Console d'administration en lecture seule</p>
      </main>
    </div>
  );
}
