import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertAuthenticated, assertPermission, isStaffRole } from '@/lib/rbac/permissions';
import { createLoanSchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';
import { parseSecureJson } from '@/lib/security/guards';

export async function GET(request: Request) {
  try {
    const user = await getServerSession();
    assertAuthenticated(user);
    const { searchParams } = new URL(request.url);

    const readerId = isStaffRole(user.role)
      ? searchParams.get('readerId') ?? undefined
      : user.readerId ?? '__none__';

    const items = await getRepository().listLoans({
      readerId,
      status: searchParams.get('status') ?? undefined,
      search: searchParams.get('search') ?? undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'loans:manage');
    const body = await parseSecureJson(request);
    const parsed = createLoanSchema.parse(body);
    const loan = await getRepository().createLoan(
      {
        readerId: parsed.readerId,
        copyId: parsed.copyId,
        conditionOnLoan: parsed.conditionOnLoan,
        notes: parsed.notes || null,
      },
      user
    );
    return NextResponse.json(loan, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
