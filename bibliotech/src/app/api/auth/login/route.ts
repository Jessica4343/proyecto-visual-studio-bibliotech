import { NextResponse } from 'next/server';
import { loginSchema } from '@/validators/schemas';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getRepository } from '@/repositories';
import { setLocalSessionCookie } from '@/lib/auth/session';
import { handleApiError } from '@/lib/http/api';
import { parseSecureJson } from '@/lib/security/guards';
import { checkRateLimit, getClientIp, resetRateLimitKey } from '@/lib/security/rateLimit';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const body = await parseSecureJson(request);
    const parsed = loginSchema.parse(body);

    const rateKey = `login:${ip}:${parsed.email}`;
    const limit = checkRateLimit(rateKey, 8, 5 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Demasiados intentos de inicio de sesión. Intente nuevamente en ${limit.retryAfterSeconds} segundos.`,
          code: 'RATE_LIMITED',
        },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: parsed.email,
        password: parsed.password,
      });
      if (error || !data.user) {
        return NextResponse.json({ error: 'Credenciales inválidas o correo sin verificar.' }, { status: 401 });
      }
      resetRateLimitKey(rateKey);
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

    resetRateLimitKey(rateKey);
    await setLocalSessionCookie(user.id);
    return NextResponse.json({ ok: true, user });
  } catch (error) {
    return handleApiError(error);
  }
}
