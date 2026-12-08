import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertAuthenticated } from '@/lib/rbac/permissions';
import { handleApiError } from '@/lib/http/api';

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getServerSession();
    assertAuthenticated(user);
    const { id } = await context.params;
    if (user.readerId) {
      await getRepository().markNotificationRead(id, user.readerId);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
