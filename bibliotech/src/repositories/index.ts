import { isSupabaseConfigured } from '@/lib/env';
import type { IBiblioRepository } from '@/repositories/types';
import { LocalRepository } from '@/repositories/local/localRepository';
import { SupabaseRepository } from '@/repositories/supabase/supabaseRepository';

const localInstance = new LocalRepository();
const supabaseInstance = new SupabaseRepository();

export function getRepository(): IBiblioRepository {
  return isSupabaseConfigured() ? supabaseInstance : localInstance;
}
