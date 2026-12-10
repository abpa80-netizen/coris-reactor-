import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl =
  typeof import.meta.env?.VITE_SUPABASE_URL === 'string'
    ? import.meta.env.VITE_SUPABASE_URL.trim()
    : '';

const supabasePublishableKey =
  typeof import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY === 'string'
    ? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY.trim()
    : '';

export const REQUIRED_SUPABASE_ENV_VARS = [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
] as const;

/**
 * Retourne uniquement les noms des variables d'environnement Supabase manquantes
 * sans jamais exposer leurs valeurs.
 */
export function getMissingSupabaseEnvVars(): string[] {
  const missing: string[] = [];
  if (!supabaseUrl) missing.push('VITE_SUPABASE_URL');
  if (!supabasePublishableKey) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY');
  return missing;
}

export function getSupabaseConfigErrorMessage(): string | null {
  const missing = getMissingSupabaseEnvVars();
  if (missing.length === 0) return null;
  return `Configuration Supabase incomplète : variable(s) manquante(s) : ${missing.join(', ')}.`;
}

export const isSupabaseConfigured: boolean =
  getMissingSupabaseEnvVars().length === 0;

if (!isSupabaseConfigured && typeof console !== 'undefined') {
  const msg = getSupabaseConfigErrorMessage();
  if (msg) {
    console.warn(msg);
  }
}

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: typeof window !== 'undefined' ? window.localStorage : undefined,
      },
    })
  : null;

/**
 * Retourne le client Supabase initialisé ou lève une erreur explicite
 * indiquant uniquement les variables manquantes.
 */
export function getSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      getSupabaseConfigErrorMessage() ||
        'Configuration Supabase incomplète : variables requises absentes.'
    );
  }
  return supabase;
}
