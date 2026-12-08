import { NextResponse } from 'next/server';
import { getRepository } from '@/repositories';
import { getServerSession } from '@/lib/auth/session';
import { assertPermission } from '@/lib/rbac/permissions';
import { categorySchema } from '@/validators/schemas';
import { handleApiError } from '@/lib/http/api';

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getServerSession();
    assertPermission(user, 'catalog:write');
    const { id } = await context.params;
    const body = await request.json();
    const parsed = categorySchema.parse(body);
    const updated = await getRepository().updateCategory(
      id,
      { name: parsed.name, description: parsed.description || null },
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
    await getRepository().deleteCategory(id, user);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
