import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertPermission } from '@/lib/rbac/permissions';
import { handleApiError } from '@/lib/http/api';

const VALID_TYPES = new Set(['inventory', 'loans', 'returns', 'readers', 'fines', 'reservations']);

export async function GET(request: Request) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'reports:view');
    const { searchParams } = new URL(request.url);
    const typeParam = searchParams.get('type') ?? 'inventory';
    if (!VALID_TYPES.has(typeParam)) {
      return NextResponse.json({ error: 'Tipo de reporte no válido.' }, { status: 400 });
    }
    const rows = await getRepository().getReportData(
      typeParam as 'inventory' | 'loans' | 'returns' | 'readers' | 'fines' | 'reservations',
      {
        from: searchParams.get('from') ?? undefined,
        to: searchParams.get('to') ?? undefined,
      }
    );
    return NextResponse.json({ type: typeParam, count: rows.length, rows });
  } catch (error) {
    return handleApiError(error);
  }
}
