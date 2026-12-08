import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertPermission } from '@/lib/rbac/permissions';
import { handleApiError } from '@/lib/http/api';

export async function GET(request: Request) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'audit:view');
    const { searchParams } = new URL(request.url);
    const limit = Math.min(300, Math.max(10, Number(searchParams.get('limit') ?? 100)));
    const items = await getRepository().listAuditLogs(limit);
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
