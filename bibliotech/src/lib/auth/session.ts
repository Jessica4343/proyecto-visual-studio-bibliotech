import { cookies } from 'next/headers';
import type { RoleCode, SessionUser } from '@/types/models';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { signSessionToken, verifySessionToken } from '@/lib/auth/crypto';
import { getRepository } from '@/repositories';

export const LOCAL_SESSION_COOKIE = 'bibliotech_session';

export async function getServerSession(): Promise<SessionUser | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, full_name, email, phone, is_active, roles(code)')
      .eq('id', data.user.id)
      .maybeSingle();

    if (!profile || !profile.is_active) return null;
    const roleCode = ((profile.roles as { code?: RoleCode } | null)?.code ?? 'LECTOR') as RoleCode;

    const { data: reader } = await supabase
      .from('readers')
      .select('id')
      .eq('profile_id', profile.id)
      .maybeSingle();

    return {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      role: roleCode,
      readerId: reader?.id ?? null,
      phone: profile.phone,
      isActive: profile.is_active,
    };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const repo = getRepository();
  if (!repo.getUserById) return null;
  const user = await repo.getUserById(payload.uid);
  if (!user || !user.isActive) return null;
  return user;
}

export async function setLocalSessionCookie(userId: string): Promise<void> {
  const cookieStore = await cookies();
  const token = signSessionToken(userId);
  cookieStore.set(LOCAL_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://'),
    path: '/',
    maxAge: 60 * 60 * 12,
  });
}

export async function clearLocalSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(LOCAL_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}
