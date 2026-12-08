import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { DomainRuleError } from '@/domain/rules';

export function handleApiError(error: unknown) {
  if (error instanceof DomainRuleError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode }
    );
  }
  if (error instanceof ZodError) {
    const first = error.issues[0];
    return NextResponse.json(
      {
        error: first?.message ?? 'Datos de entrada inválidos.',
        code: 'VALIDATION_ERROR',
        details: error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      { status: 400 }
    );
  }
  console.error('[BiblioTech API Error]', error);
  return NextResponse.json(
    { error: 'Ocurrió un error interno procesando la solicitud.', code: 'INTERNAL_ERROR' },
    { status: 500 }
  );
}
