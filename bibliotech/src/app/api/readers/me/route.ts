import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertAuthenticated } from '@/lib/rbac/permissions';
import { handleApiError } from '@/lib/http/api';

export async function GET() {
  try {
    const user = await getServerSession();
    assertAuthenticated(user);
    if (!user.readerId) {
      return NextResponse.json({
        reader: null,
        loans: [],
        reservations: [],
        fines: [],
        payments: [],
        notifications: [],
      });
    }
    const history = await getRepository().getReaderHistory(user.readerId);
    return NextResponse.json(history);
  } catch (error) {
    return handleApiError(error);
  }
}
