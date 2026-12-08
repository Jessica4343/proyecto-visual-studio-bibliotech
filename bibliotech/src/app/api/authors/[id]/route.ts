import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertPermission } from '@/lib/rbac/permissions';
import { authorSchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'catalog:write');
    const { id } = await context.params;
    const body = await request.json();
    const parsed = authorSchema.parse(body);
    const updated = await getRepository().updateAuthor(
      id,
      {
        fullName: parsed.fullName,
        nationality: parsed.nationality || null,
        birthYear: parsed.birthYear ?? null,
        biography: parsed.biography || null,
      },
      user
    );
    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'catalog:write');
    const { id } = await context.params;
    await getRepository().deleteAuthor(id, user);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
