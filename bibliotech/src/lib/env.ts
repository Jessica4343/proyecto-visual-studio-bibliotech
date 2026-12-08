export type StorageMode = 'supabase' | 'local';

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';

  if (!url || !anonKey) return false;
  if (url.includes('tu-proyecto.supabase.co') || anonKey.includes('tu-clave')) return false;

  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export function getStorageMode(): StorageMode {
  return isSupabaseConfigured() ? 'supabase' : 'local';
}

export function isEmailVerificationEnabled(): boolean {
  return process.env.NEXT_PUBLIC_EMAIL_VERIFICATION_ENABLED === 'true';
}

export function shouldSeedDemoData(): boolean {
  return process.env.BIBLIOTECH_SEED_DEMO_DATA !== 'false';
}

export function getAppName(): string {
  return process.env.NEXT_PUBLIC_APP_NAME || 'BiblioTech';
}
