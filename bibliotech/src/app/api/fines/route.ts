import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertAuthenticated, isStaffRole } from '@/lib/rbac/permissions';
import { handleApiError } from '@/lib/http/api';

export async function GET(request: Request) {
  try {
    const user = await getServerSession();
    assertAuthenticated(user);
    const { searchParams } = new URL(request.url);
    const readerId = isStaffRole(user.role)
      ? searchParams.get('readerId') ?? undefined
      : user.readerId ?? '__none__';

    const items = await getRepository().listFines({
      readerId,
      status: searchParams.get('status') ?? undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
