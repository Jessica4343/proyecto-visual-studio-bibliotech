import { NextResponse } from 'next/server';
import { registerReaderSchema } from '@/validators/schemas';
import { isEmailVerificationEnabled, isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getRepository } from '@/repositories';
import { setLocalSessionCookie } from '@/lib/auth/session';
import { handleApiError } from '@/lib/http/api';
import { parseSecureJson } from '@/lib/security/guards';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`register:${ip}`, 6, 10 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: `Demasiados registros desde esta red. Intente nuevamente en ${limit.retryAfterSeconds} segundos.`,
          code: 'RATE_LIMITED',
        },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }

    const body = await parseSecureJson(request);
    // El esquema Zod descarta cualquier intento de inyectar "role" desde el cliente;
    // el servidor SIEMPRE asigna el rol LECTOR.
    const parsed = registerReaderSchema.parse(body);

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signUp({
        email: parsed.email,
        password: parsed.password,
        options: {
          data: {
            full_name: parsed.fullName,
            phone: parsed.phone || null,
            document_id: parsed.documentId,
          },
        },
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      if (data.user) {
        await supabase.from('readers').insert({
          profile_id: data.user.id,
          document_id: parsed.documentId,
          full_name: parsed.fullName,
          email: parsed.email,
          phone: parsed.phone || null,
          address: parsed.address || null,
          status: 'ACTIVO',
        });
      }
      return NextResponse.json(
        {
          ok: true,
          requiresEmailVerification: isEmailVerificationEnabled(),
        },
        { status: 201 }
      );
    }

    const repo = getRepository();
    if (!repo.registerReaderAccount) {
      return NextResponse.json({ error: 'Registro no disponible.' }, { status: 500 });
    }
    const result = await repo.registerReaderAccount({
      fullName: parsed.fullName,
      documentId: parsed.documentId,
      email: parsed.email,
      phone: parsed.phone || undefined,
      address: parsed.address || undefined,
      password: parsed.password,
    });

    await setLocalSessionCookie(result.user.id);
    return NextResponse.json(
      { ok: true, user: result.user, requiresEmailVerification: false },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
