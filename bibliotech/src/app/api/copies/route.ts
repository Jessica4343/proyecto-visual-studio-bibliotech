import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertAuthenticated, assertPermission } from '@/lib/rbac/permissions';
import { copySchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';
import { parseSecureJson } from '@/lib/security/guards';
import type { CopyStatus } from '@/types/models';

export async function GET(request: Request) {
  try {
    const user = await getServerSession();
    assertAuthenticated(user);
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status') as CopyStatus | null;
    const items = await getRepository().listCopies({
      bookId: searchParams.get('bookId') ?? undefined,
      status: statusParam ?? undefined,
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
    assertPermission(user, 'catalog:write');
    const body = await parseSecureJson(request);
    const parsed = copySchema.parse(body);
    const created = await getRepository().createCopy(
      {
        bookId: parsed.bookId,
        code: parsed.code,
        status: parsed.status,
        location: parsed.location,
        acquisitionDate: parsed.acquisitionDate,
        notes: parsed.notes || null,
      },
      user
    );
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
