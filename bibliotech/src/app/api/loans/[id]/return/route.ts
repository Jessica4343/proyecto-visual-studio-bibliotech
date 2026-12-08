import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertPermission } from '@/lib/rbac/permissions';
import { returnLoanSchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'loans:manage');
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = returnLoanSchema.parse(body);
    const result = await getRepository().returnLoan(
      id,
      { conditionOnReturn: parsed.conditionOnReturn, notes: parsed.notes || null },
      user
    );
    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
