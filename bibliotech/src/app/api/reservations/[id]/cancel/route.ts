import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertAuthenticated, isStaffRole } from '@/lib/rbac/permissions';
import { handleApiError } from '@/lib/http/api';
import { DomainRuleError } from '@/domain/rules';

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getServerSession();
    assertAuthenticated(user);
    const { id } = await context.params;
    const repo = getRepository();

    if (!isStaffRole(user.role)) {
      const own = await repo.listReservations({ readerId: user.readerId ?? '__none__' });
      if (!own.some((r) => r.id === id)) {
        throw new DomainRuleError('FORBIDDEN', 'Solo puede cancelar sus propias reservas.', 403);
      }
    }

    const cancelled = await repo.cancelReservation(id, user);
    return NextResponse.json(cancelled);
  } catch (error) {
    return handleApiError(error);
  }
}
