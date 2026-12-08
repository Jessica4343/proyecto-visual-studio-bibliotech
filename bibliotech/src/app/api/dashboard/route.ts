import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertPermission } from '@/lib/rbac/permissions';
import { handleApiError } from '@/lib/http/api';

export async function GET() {
  try {
    const user = await getServerSession();
    assertPermission(user, 'reports:view');
    const metrics = await getRepository().getDashboardMetrics();
    return NextResponse.json(metrics);
  } catch (error) {
    return handleApiError(error);
  }
}
