import { NextResponse } from 'next/server';
import { forgotPasswordSchema } from '@/validators/schemas';
import { isSupabaseConfigured } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getRepository } from '@/repositories';
import { handleApiError } from '@/lib/http/api';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.parse(body);

    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const redirectTo = `${process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'}/login`;
      await supabase.auth.resetPasswordForEmail(parsed.email, { redirectTo });
    } else {
      const repo = getRepository();
      await repo.requestPasswordRecovery?.(parsed.email);
    }

    // Respuesta neutra para evitar enumeración de correos registrados
    return NextResponse.json({
      ok: true,
      message:
        'Si el correo corresponde a una cuenta registrada, recibirá instrucciones para restablecer su contraseña.',
    });
  } catch (error) {
    return handleApiError(error);
  }
}
