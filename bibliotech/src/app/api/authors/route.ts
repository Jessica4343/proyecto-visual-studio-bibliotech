import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertAuthenticated, assertPermission } from '@/lib/rbac/permissions';
import { authorSchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';
import { parseSecureJson } from '@/lib/security/guards';

export async function GET(request: Request) {
  try {
    const user = await getServerSession();
    assertAuthenticated(user);
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') ?? undefined;
    const items = await getRepository().listAuthors(search);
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
    const parsed = authorSchema.parse(body);
    const created = await getRepository().createAuthor(
      {
        fullName: parsed.fullName,
        nationality: parsed.nationality || null,
        birthYear: parsed.birthYear ?? null,
        biography: parsed.biography || null,
      },
      user
    );
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
