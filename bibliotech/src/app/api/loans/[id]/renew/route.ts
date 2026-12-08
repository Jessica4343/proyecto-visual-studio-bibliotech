import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertPermission } from '@/lib/rbac/permissions';
import { renewLoanSchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'loans:manage');
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = renewLoanSchema.parse(body);
    const updated = await getRepository().renewLoan(id, parsed.reason, user);
    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
