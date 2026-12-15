import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertPermission } from '@/lib/rbac/permissions';
import { readerSchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';
import { parseSecureJson } from '@/lib/security/guards';
import type { ReaderStatus } from '@/types/models';

export async function GET(request: Request) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'readers:read');
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get('status') as ReaderStatus | null;
    const items = await getRepository().listReaders({
      search: searchParams.get('search') ?? undefined,
      status: statusParam ?? undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'readers:write');
    const body = await parseSecureJson(request);
    const parsed = readerSchema.parse(body);
    const created = await getRepository().createReader(
      {
        documentId: parsed.documentId,
        fullName: parsed.fullName,
        email: parsed.email,
        phone: parsed.phone || null,
        address: parsed.address || null,
        status: parsed.status,
        suspensionReason: parsed.suspensionReason || null,
      },
      user
    );
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
