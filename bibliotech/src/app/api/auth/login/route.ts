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

    const ipLimit = checkRateLimit(`login-ip:${ip}`, 20, 5 * 60 * 1000);
    const rateKey = `login:${ip}:${parsed.email}`;
    const limit = checkRateLimit(rateKey, 6, 5 * 60 * 1000);
    const accountKey = `login-acct:${parsed.email}`;
    const accountLimit = checkRateLimit(accountKey, 10, 15 * 60 * 1000);

    if (!ipLimit.allowed || !limit.allowed || !accountLimit.allowed) {
      const retry = Math.max(ipLimit.retryAfterSeconds, limit.retryAfterSeconds, accountLimit.retryAfterSeconds);
      return NextResponse.json(
        {
          error: `Demasiados intentos fallidos. Acceso bloqueado temporalmente por ${retry} segundos.`,
          code: 'RATE_LIMITED',
        },
        { status: 429, headers: { 'Retry-After': String(retry) } }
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
    resetRateLimitKey(accountKey);
    await setLocalSessionCookie(user.id);
    return NextResponse.json({ ok: true, user });
  } catch (error) {
    return handleApiError(error);
  }
}
