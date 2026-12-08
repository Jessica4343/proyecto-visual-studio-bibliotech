import { NextResponse } from 'next/server';
import { loginSchema } from '@/validators/schemas';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getRepository } from '@/repositories';
import { setLocalSessionCookie } from '@/lib/auth/session';
import { handleApiError } from '@/lib/http/api';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.parse(body);

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: parsed.email,
        password: parsed.password,
      });
      if (error || !data.user) {
        return NextResponse.json({ error: 'Credenciales inválidas o correo sin verificar.' }, { status: 401 });
      }
      return NextResponse.json({ ok: true });
    }

    const repo = getRepository();
    if (!repo.authenticateLocal) {
      return NextResponse.json({ error: 'Autenticación local no disponible.' }, { status: 500 });
    }

    const user = await repo.authenticateLocal(parsed.email, parsed.password);
    if (!user) {
      return NextResponse.json({ error: 'Correo o contraseña incorrectos.' }, { status: 401 });
    }

    await setLocalSessionCookie(user.id);
    return NextResponse.json({ ok: true, user });
  } catch (error) {
    return handleApiError(error);
  }
}
