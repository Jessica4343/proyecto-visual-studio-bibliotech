import { createClient, SupabaseClient } from '@supabase/supabase-js';

type EnvRecord = Record<string, string | undefined>;

const runtimeEnv: EnvRecord =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env as unknown as EnvRecord)
    : typeof process !== 'undefined' && process.env
    ? process.env
    : {};

export const supabaseUrl = (runtimeEnv.VITE_SUPABASE_URL || '').trim();
export const supabaseAnonKey = (runtimeEnv.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('https://') &&
    !supabaseUrl.includes('tu-proyecto') &&
    !supabaseAnonKey.includes('tu-clave-publica')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Devuelve el cliente de Supabase o lanza un error claro en español
 * si la instancia aún no ha sido configurada en .env.
 */
export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en tu archivo .env.'
    );
  }
  return supabase;
}

export const emailIntegrationStatus = {
  configured: runtimeEnv.VITE_EMAIL_PROVIDER_CONFIGURED === 'true',
  providerName: runtimeEnv.VITE_EMAIL_PROVIDER_NAME || '',
};
