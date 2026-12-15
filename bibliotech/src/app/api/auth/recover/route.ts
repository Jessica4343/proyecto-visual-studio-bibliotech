import { NextResponse } from 'next/server';
import { forgotPasswordSchema } from '@/validators/schemas';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getRepository } from '@/repositories';
import { handleApiError } from '@/lib/http/api';
import { parseSecureJson } from '@/lib/security/guards';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`recover:${ip}`, 5, 10 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Demasiadas solicitudes de recuperación. Intente más tarde.', code: 'RATE_LIMITED' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }

    const body = await parseSecureJson(request);
    const parsed = forgotPasswordSchema.parse(body);

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const redirectTo = `${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/login`;
      await supabase.auth.resetPasswordForEmail(parsed.email, { redirectTo });
    } else {
      const repo = getRepository();
      await repo.requestPasswordRecovery?.(parsed.email);
    }

    return NextResponse.json({
      ok: true,
      message:
        'Si el correo corresponde a una cuenta registrada, recibirá instrucciones para restablecer su contraseña.',
    });
  } catch (error) {
    return handleApiError(error);
  }
}
