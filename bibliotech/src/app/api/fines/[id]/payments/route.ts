import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertPermission } from '@/lib/rbac/permissions';
import { recordPaymentSchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';
import { parseSecureJson } from '@/lib/security/guards';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getServerSession();
    // Solo personal bibliotecario o administrador autorizado puede confirmar un pago administrativo
    assertPermission(user, 'fines:collect');
    const { id } = await context.params;
    const body = await parseSecureJson(request);
    const parsed = recordPaymentSchema.parse(body);
    const result = await getRepository().recordFinePayment(
      id,
      {
        amount: parsed.amount,
        paymentMethod: parsed.paymentMethod,
        referenceNote: parsed.referenceNote || null,
      },
      user
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
